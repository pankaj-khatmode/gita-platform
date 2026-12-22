import sys, json, glob, difflib, re, librosa, torch, warnings; warnings.filterwarnings("ignore")
from transformers import WhisperProcessor, WhisperForConditionalGeneration
torch.set_num_threads(4)
proc = WhisperProcessor.from_pretrained("whisper"); m = WhisperForConditionalGeneration.from_pretrained("whisper").eval()
jobs = {json.loads(l)["id"]: json.loads(l) for l in open("jobs.jsonl")}
norm = lambda s: re.sub(r"[^\w\s]", "", s.lower()).split()
for d in sys.argv[1:]:
    for f in sorted(glob.glob(f"{d}/*.wav")):
        jid = f.split("/")[-1][:-4]; j = jobs[jid]
        y, _ = librosa.load(f, sr=16000)
        chunks = [y[i:i + 16000 * 30] for i in range(0, len(y), 16000 * 28)]
        out = []
        for c in chunks:
            feats = proc(c, sampling_rate=16000, return_tensors="pt").input_features
            with torch.inference_mode():
                ids = m.generate(feats, language="marathi" if j["lang"] == "mr" else "english", task="transcribe", no_repeat_ngram_size=3)
            out.append(proc.batch_decode(ids, skip_special_tokens=True)[0])
        hyp = " ".join(out)
        sim = difflib.SequenceMatcher(None, norm(j["text"]), norm(hyp)).ratio()
        csim = difflib.SequenceMatcher(None, re.sub(r"\W", "", j["text"]), re.sub(r"\W", "", hyp)).ratio()
        print(f"{d} {jid} word-sim {sim:.2f} char-sim {csim:.2f} | {hyp[:90]}", flush=True)
