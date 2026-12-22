"""
Generate narration with AI4Bharat Indic Parler-TTS (Apache-2.0) on CPU.

  python gen.py jobs.jsonl out/ [--only ID,ID] [--limit N] [--voices voices.json]

* Each job's text is split into sentences; sentences are synthesised (batched) with one fixed speaker description and
  a fixed seed, then joined with short pauses, so every verse sounds like the same narrator.
* Quality gate per sentence: speaking rate must be plausible (catches truncation, babbling, long silences);
  failing sentences are retried with another seed, up to 4 times. Clips that still fail are reported, not published.
* Resumable: a clip is skipped when its WAV exists with the same text + voice hash (recorded in out/done.jsonl).
"""
import hashlib, json, os, re, sys, time, argparse
import numpy as np
import soundfile as sf
import torch
from transformers import AutoTokenizer
from parler_tts import ParlerTTSForConditionalGeneration

ap = argparse.ArgumentParser()
ap.add_argument("jobs"); ap.add_argument("out")
ap.add_argument("--only", default=""); ap.add_argument("--limit", type=int, default=0)
ap.add_argument("--voices", default=os.path.join(os.path.dirname(__file__), "voices.json"))
ap.add_argument("--batch", type=int, default=8)
ap.add_argument("--quant", action="store_true")
ap.add_argument("--bf16", action="store_true", help="bfloat16 weights (fast on CPUs with AMX)")
ap.add_argument("--force", action="store_true", help="regenerate --only clips even if done")
ap.add_argument("--salt", type=int, default=0, help="change sampling seeds (for regeneration)")
args = ap.parse_args()

torch.set_num_threads(os.cpu_count() or 4)
MODEL = os.path.join(os.path.dirname(__file__), "model")
model = ParlerTTSForConditionalGeneration.from_pretrained(MODEL).eval()
if args.bf16:
    model = model.to(torch.bfloat16)
if args.quant:
    model.decoder = torch.ao.quantization.quantize_dynamic(model.decoder, {torch.nn.Linear}, dtype=torch.qint8)
tok = AutoTokenizer.from_pretrained(MODEL)
desc_tok = AutoTokenizer.from_pretrained("flan-tok")
SR = model.config.sampling_rate
VOICES = json.load(open(args.voices))  # {"mr": "...description...", "en": "..."}
PAUSE = np.zeros(int(SR * 0.45), dtype=np.float32)

def sentences(text, lang):
    parts = [p.strip() for p in re.split(r"(?<=[.?!;:])\s+", text) if p.strip()]
    out, carry = [], ""
    for p in parts:  # merge very short fragments ("Arjuna said:") into a neighbouring sentence
        p = (carry + " " + p).strip() if carry else p; carry = ""
        if len(p) < 25:
            if out: out[-1] += " " + p
            else: carry = p
        else: out.append(p)
    if carry: out.append(carry)
    # split anything still long at commas
    res = []
    for s in out:
        while len(s) > 230:
            cut = s.rfind(",", 0, 200)
            if cut < 60: break
            res.append(s[:cut + 1].strip()); s = s[cut + 1:].strip()
        res.append(s)
    return res

def plausible(audio, text, lang):
    secs = len(audio) / SR
    chars = len(text)
    rate = chars / max(secs, 0.01)  # characters per second
    # trailing/leading silence
    env = np.abs(audio)
    voiced = np.where(env > 0.02 * (env.max() + 1e-9))[0]
    if len(voiced) == 0: return False, "silent"
    tail = (len(audio) - voiced[-1]) / SR
    if rate < (7.5 if lang == "mr" else 8.5): return False, f"too slow {rate:.1f} c/s"
    if rate > 26: return False, f"too fast/truncated {rate:.1f} c/s"
    if tail > 2.5: return False, f"long trailing silence {tail:.1f}s"
    return True, f"{rate:.1f} c/s"

def trim(audio):
    env = np.abs(audio)
    thr = 0.015 * (env.max() + 1e-9)
    idx = np.where(env > thr)[0]
    if len(idx) == 0: return audio
    a, b = max(idx[0] - int(0.05 * SR), 0), min(idx[-1] + int(0.15 * SR), len(audio))
    return audio[a:b]

@torch.inference_mode()
def synth_batch(texts, desc, seed, lang):
    torch.manual_seed(seed)
    d = desc_tok([desc] * len(texts), return_tensors="pt", padding=True)
    p = tok(texts, return_tensors="pt", padding=True)
    gen = model.generate(input_ids=d.input_ids, attention_mask=d.attention_mask,
                         prompt_input_ids=p.input_ids, prompt_attention_mask=p.attention_mask,
                         do_sample=True, temperature=1.0, return_dict_in_generate=True,
                         # cap length: the longest text at the slowest acceptable rate, plus 2 s; ~86 frames/s
                         max_length=min(2610, int(86 * (max(map(len, texts)) / (7.5 if lang == "mr" else 10) + 2)) + 20))
    seqs = gen.sequences.cpu().float().numpy()
    lens = gen.audios_length if hasattr(gen, "audios_length") and gen.audios_length is not None else [seqs.shape[-1]] * len(texts)
    return [seqs[i, : int(lens[i])].astype(np.float32) for i in range(len(texts))]

def vhash(job):
    return hashlib.sha256(json.dumps([job["text"], VOICES[job["lang"]], "v1"]).encode()).hexdigest()[:16]

os.makedirs(args.out, exist_ok=True)
done_path = os.path.join(args.out, "done.jsonl")
done = {}
if os.path.exists(done_path):
    for l in open(done_path):
        r = json.loads(l); done[r["id"]] = r
jobs = [json.loads(l) for l in open(args.jobs)]
if args.only: jobs = [j for j in jobs if j["id"] in set(args.only.split(","))]
if args.limit: jobs = jobs[: args.limit]

t_start = time.time(); made = 0
pending = [j for j in jobs if args.force or not (done.get(j["id"], {}).get("hash") == vhash(j) and os.path.exists(os.path.join(args.out, f"{j['id']}.wav")))]
print(f"{len(pending)} clips to generate ({len(jobs) - len(pending)} already done)", flush=True)
CHUNK = max(args.batch * 2, 8)
for c0 in range(0, len(pending), CHUNK):
    chunk = pending[c0:c0 + CHUNK]
    t0 = time.time()
    items = []  # (job index in chunk, sentence index, lang, text)
    sents_of = []
    for ji, job in enumerate(chunk):
        ss = sentences(job["text"], job["lang"]); sents_of.append(ss)
        items += [(ji, si, job["lang"], t) for si, t in enumerate(ss)]
    result = {}; notes = {}
    todo = list(range(len(items)))
    for attempt in range(4):
        if not todo: break
        # batch by language (one description per batch), longest first so padding is small
        for lang in ("mr", "en"):
            group = sorted([k for k in todo if items[k][2] == lang], key=lambda k: -len(items[k][3]))
            for i in range(0, len(group), args.batch):
                idxs = group[i:i + args.batch]
                tb = time.time()
                outs = synth_batch([items[k][3] for k in idxs], VOICES[lang], 1000 + args.salt * 104729 + c0 * 31 + attempt * 7919 + i, lang)
                bad = 0
                for k, a in zip(idxs, outs):
                    a = trim(a); ok, why = plausible(a, items[k][3], items[k][2]); notes[k] = why
                    bad += not ok
                    if ok or attempt == 3: result[k] = (a, ok)
                print(f"   batch {lang} attempt {attempt} n={len(idxs)} {time.time() - tb:.0f}s failed {bad}", flush=True)
        todo = [k for k in todo if k not in result]
    gen_secs = time.time() - t0
    for ji, job in enumerate(chunk):
        ks = [k for k in range(len(items)) if items[k][0] == ji]
        pieces = [result[k] for k in ks]
        audio = np.concatenate([np.concatenate([p[0], PAUSE]) for p in pieces])[: -len(PAUSE)]
        audio = (audio / (np.abs(audio).max() or 1.0) * 0.9).astype(np.float32)
        sf.write(os.path.join(args.out, f"{job['id']}.wav"), audio, SR)
        rec = {"id": job["id"], "hash": vhash(job), "salt": args.salt, "secs": round(len(audio) / SR, 2), "sentences": len(ks),
               "ok": all(p[1] for p in pieces), "notes": [notes[k] for k in ks]}
        with open(done_path, "a") as f: f.write(json.dumps(rec, ensure_ascii=False) + "\n")
        made += 1
    el = time.time() - t_start
    audio_secs = sum(json.loads(l)["secs"] for l in open(done_path).readlines()[-len(chunk):])
    print(f"[{c0 + len(chunk)}/{len(pending)}] chunk {audio_secs:.0f}s audio in {gen_secs:.0f}s (x{gen_secs/max(audio_secs,1):.2f}) | elapsed {el/60:.0f} min, "
          f"ETA {el/made*(len(pending)-made)/3600:.1f} h | flagged so far {sum(1 for l in open(done_path) if not json.loads(l)['ok'])}", flush=True)
print("DONE", made, "clips in", round(time.time() - t_start), "s")
