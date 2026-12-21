# Content policy

1. **Scripture is never generated.** Sanskrit comes only from `scripts/import-gita.ts`, which verifies pinned SHA-256
   checksums of the source. Tests assert 18 chapters / 700 verses / contiguous numbering on every run.
2. **Translations need a licence.** Each translation belongs to an edition in `content/editions.json` with a
   `licenseStatus` of `public_domain`, `licensed` or `original`. Never import a translation whose status is unclear.
   The source dataset's translations (Sivananda, Gambhirananda, Purohit Swami, Ramsukhdas, Tejomayananda, …) and its
   word meanings are copyrighted by their authors/publishers and are deliberately **not** imported.
3. **Status is visible.** `draft_review_pending` content shows a badge. Only a qualified editor may change it to
   `verified` (via PR review today; via the admin role in Supabase later).
4. **Traditions are not silently mixed.** One edition per translation slot; comparing editions is a future feature.
5. **Topics are editorial.** Every topic reference carries an IAST `check` substring that tests verify against the text.
6. **Audio must be real.** `content/audio.json` lists only recordings that exist, with artist and licence.
7. **AI output is interpretation.** The assistant may cite only retrieved verses; the server removes any other citation,
   and the UI always renders the Sanskrit from the database.

## Adding a translation edition
1. Confirm the licence in writing (or public-domain status in the target jurisdictions).
2. Add the edition to `content/editions.json`.
3. Write an import script that aligns the edition to the 700-verse numbering (watch chapter 13) and writes
   `content/translations/<edition>/<chapter>.json`; add an alignment test.
4. Open a PR; a reviewer checks a sample of verses against the printed source.
