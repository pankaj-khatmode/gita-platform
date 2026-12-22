# Narration generation (Indic Parler-TTS, AI4Bharat, Apache-2.0) — work in progress

1. `bash setup.sh` (Python venv; pinned torch 2.5.1 CPU) — paths assume /home/user/tts; copy these files there.
2. `bash fetch.sh` — model from the byte-identical ungated mirror naklitechie/indic-parler-tts (sha256 verified),
   plus flan-t5-large tokenizer.json into flan-tok/.
3. `npx tsx scripts/export-narration.ts > /home/user/tts/jobs.jsonl` (1424 clips).
4. `python gen.py jobs.jsonl out/ --batch 8` — resumable, quality-gated.

4b. `python publish.py /home/user/tts .` (from the repo root's tools/tts) — Whisper check, MP3 encode, manifest update.
    Failures go to out/failed.txt; regenerate with `gen.py --only ID,... --force --salt 1 --bf16`.

Voices: Marathi "Varun", English "Raghav" (lowest, steadiest pitch; ~124 Hz / ~104 Hz median F0), same description text
(see voices.json). English text is passed through `speakableIast` so names are read as an Indian English reader says them.

Speed (4-core Xeon with AMX): bf16 ≈ 1.7× real time (all ~3.7 h of audio in ≈ 6–7 h); fp32 ≈ 4.2×.
int8 dynamic quantisation was tested and rejected (garbled speech, Whisper match 0.65 vs 1.0).
Sanskrit is NOT generated: it stays human-recorded only.
