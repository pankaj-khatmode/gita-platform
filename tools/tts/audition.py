import json, os, sys, time, numpy as np, soundfile as sf, torch
from transformers import AutoTokenizer
from parler_tts import ParlerTTSForConditionalGeneration
torch.set_num_threads(4)
M = "model"
model = ParlerTTSForConditionalGeneration.from_pretrained(M).eval()
tok = AutoTokenizer.from_pretrained(M); dtok = AutoTokenizer.from_pretrained("flan-tok")
SR = model.config.sampling_rate
STYLE = "speaks with a deep, low-pitched and warm voice in a calm, slow and steady devotional tone, slightly expressive. The recording is of very high quality, with the speaker's voice sounding clear and very close up, with no background noise."
jobs = {json.loads(l)["id"]: json.loads(l) for l in open("jobs.jsonl")}
mr = jobs["2.47-marathi"]["text"]; en = jobs["2.47-english"]["text"]
cands = [("mr", s, mr) for s in ["Sanjay", "Nikhil", "Varun"]] + [("en", s, en) for s in ["Thoma", "Aakash", "Raghav", "Dinesh"]]
os.makedirs("aud", exist_ok=True)
for lang, spk, text in cands:
    t = time.time(); torch.manual_seed(1234)
    d = dtok(f"{spk} {STYLE}", return_tensors="pt"); p = tok(text, return_tensors="pt")
    with torch.inference_mode():
        a = model.generate(input_ids=d.input_ids, attention_mask=d.attention_mask, prompt_input_ids=p.input_ids, prompt_attention_mask=p.attention_mask).cpu().float().numpy().squeeze()
    sf.write(f"aud/{lang}-{spk}.wav", a, SR)
    print(lang, spk, f"{len(a)/SR:.1f}s audio in {time.time()-t:.0f}s", flush=True)
