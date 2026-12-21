# Narration generation (Indic Parler-TTS, AI4Bharat, Apache-2.0) — work in progress

1. `bash setup.sh` (Python venv; pinned torch 2.5.1 CPU) — paths assume /home/user/tts; copy these files there.
2. `bash fetch.sh` — model from the byte-identical ungated mirror naklitechie/indic-parler-tts (sha256 verified),
   plus flan-t5-large tokenizer.json into flan-tok/.
3. `npx tsx scripts/export-narration.ts > /home/user/tts/jobs.jsonl` (1424 clips).
4. `python gen.py jobs.jsonl out/ --batch 8` — resumable, quality-gated.

Status (2026-12-21): voices chosen tentatively — Marathi "Varun", English "Raghav" (lowest, steadiest pitch).
CPU speed at batch 8: ~4.2× slower than real time → ~15 h for all ~3.7 h of audio. int8 benchmark unfinished.
Sanskrit is NOT generated: it stays human-recorded only.
