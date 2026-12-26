"""
Quality-check generated narration and publish passing clips to the site.

  python publish.py <tts dir> <site dir> [--threads 1]

For every clip in <tts>/out/done.jsonl that passed the generation gate:
  1. Whisper-small transcribes it; the transcript is compared with the source text (cached in out/qa.jsonl).
     English: word similarity >= 0.6. Marathi: character similarity >= 0.45 (Whisper-small spells Marathi loosely,
     so the bar is lower; it still catches babbling, wrong language, skipped sentences).
  2. Passing clips are encoded to 48 kbps mono MP3 under public/audio/narration/<chapter>/<ref>-<kind>.mp3.
  3. content/audio.json is rewritten: human recordings are kept untouched, AI tracks are replaced by the passing set.
Clips that fail are listed in out/failed.txt for regeneration (gen.py --only ... --force --salt N). Never published.
"""
import argparse, difflib, json, os, re, subprocess, sys, warnings
warnings.filterwarnings("ignore")

ap = argparse.ArgumentParser()
ap.add_argument("tts"); ap.add_argument("site"); ap.add_argument("--threads", type=int, default=1)
args = ap.parse_args()
OUT = os.path.join(args.tts, "out")
jobs = {json.loads(l)["id"]: json.loads(l) for l in open(os.path.join(args.tts, "jobs.jsonl"))}
voices = json.load(open(os.path.join(args.tts, "voices.json")))
import hashlib
vhash = lambda job: hashlib.sha256(json.dumps([job["text"], voices[job["lang"]], "v1"]).encode()).hexdigest()[:16]  # as gen.py
done = {}
for l in open(os.path.join(OUT, "done.jsonl")):
    r = json.loads(l)
    if r["id"] in jobs and r["hash"] == vhash(jobs[r["id"]]): done[r["id"]] = r  # current text only; last record wins

qa_path = os.path.join(OUT, "qa.jsonl")
qa = {}
if os.path.exists(qa_path):
    for l in open(qa_path):
        r = json.loads(l); qa[(r["id"], r["hash"], r.get("salt", 0))] = r

norm_words = lambda s: re.sub(r"[^\w\s]", "", s.lower()).split()
norm_chars = lambda s: re.sub(r"\W", "", s)

def passes(job, rec):
    if job["lang"] == "en": return rec["word_sim"] >= 0.6
    return rec["char_sim"] >= 0.45

todo = [d for d in done.values() if d["ok"] and (d["id"], d["hash"], d.get("salt", 0)) not in qa]
if todo:
    import librosa, torch
    from transformers import WhisperForConditionalGeneration, WhisperProcessor
    torch.set_num_threads(args.threads)
    proc = WhisperProcessor.from_pretrained(os.path.join(args.tts, "whisper"))
    asr = WhisperForConditionalGeneration.from_pretrained(os.path.join(args.tts, "whisper")).eval()
    for n, d in enumerate(todo, 1):
        job = jobs[d["id"]]
        y, _ = librosa.load(os.path.join(OUT, f"{d['id']}.wav"), sr=16000)
        hyp = []
        for i in range(0, len(y), 16000 * 28):
            feats = proc(y[i:i + 16000 * 30], sampling_rate=16000, return_tensors="pt").input_features
            with torch.inference_mode():
                ids = asr.generate(feats, language="marathi" if job["lang"] == "mr" else "english", task="transcribe", no_repeat_ngram_size=3)
            hyp.append(proc.batch_decode(ids, skip_special_tokens=True)[0])
        hyp = " ".join(hyp)
        rec = {"id": d["id"], "hash": d["hash"], "salt": d.get("salt", 0), "hyp": hyp,
               "word_sim": round(difflib.SequenceMatcher(None, norm_words(job["text"]), norm_words(hyp)).ratio(), 3),
               "char_sim": round(difflib.SequenceMatcher(None, norm_chars(job["text"]), norm_chars(hyp)).ratio(), 3)}
        rec["pass"] = passes(job, rec)
        qa[(rec["id"], rec["hash"], rec["salt"])] = rec
        with open(qa_path, "a") as f: f.write(json.dumps(rec, ensure_ascii=False) + "\n")
        if n % 20 == 0: print(f"  ASR {n}/{len(todo)}", flush=True)

published, failed = [], []
for d in done.values():
    job = jobs[d["id"]]
    q = qa.get((d["id"], d["hash"], d.get("salt", 0)))
    if not d["ok"] or not q or not q["pass"]:
        failed.append(f"{d['id']}\t{'gate: ' + str(d['notes']) if not d['ok'] else ('asr ' + str(q and (q['word_sim'], q['char_sim'])))}")
        continue
    ch = job["ref"].split(".")[0]
    rel = f"/audio/narration/{ch}/{d['id']}.mp3"
    dst = os.path.join(args.site, "public" + rel)
    src = os.path.join(OUT, f"{d['id']}.wav")
    if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "48k",
                        "-metadata", f"title=Bhagavad Gita {job['ref']} ({job['kind']})", "-metadata", "comment=AI narration (Indic Parler-TTS)", dst], check=True)
    speaker = voices[job["lang"]].split()[0]
    published.append({"kind": job["kind"], "ref": job["ref"], "url": rel,
                      "artist": f"Indic Parler-TTS by AI4Bharat (voice “{speaker}”)",
                      "license": "Machine-generated; model licensed Apache-2.0",
                      "durationSec": round(d["secs"], 1), "origin": "ai"})

manifest_path = os.path.join(args.site, "content", "audio.json")
manifest = json.load(open(manifest_path))
human = [t for t in manifest["tracks"] if t.get("origin") != "ai"]
key = lambda t: (*map(int, t["ref"].split(".")), t["kind"]) if t["ref"][0].isdigit() else (999, 0, t["kind"])
manifest["tracks"] = human + sorted(published, key=key)
with open(manifest_path, "w") as f: json.dump(manifest, f, ensure_ascii=False, indent=1); f.write("\n")
with open(os.path.join(OUT, "failed.txt"), "w") as f: f.write("\n".join(failed) + ("\n" if failed else ""))
print(f"published {len(published)} AI clips ({sum(t['durationSec'] for t in published)/3600:.2f} h); failed/held back {len(failed)}")
