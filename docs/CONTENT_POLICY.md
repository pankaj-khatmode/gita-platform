# Content policy

1. **Scripture is never generated.** Sanskrit comes only from `scripts/import-gita.ts`, which verifies pinned SHA-256
   checksums of the source. Typing errors in the source are fixed only by explicit, documented corrections in that script
   (each must match, and is listed in `content/sources.json` and on the About page). Tests assert 18 chapters / 700 verses / contiguous numbering on every run.
2. **Translations need a licence.** Each translation belongs to an edition in `content/editions.json` with a
   `licenseStatus` of `public_domain`, `licensed` or `original`. Never import a translation whose status is unclear.
   The source dataset's translations (Sivananda, Gambhirananda, Purohit Swami, Ramsukhdas, Tejomayananda, …) and its
   word meanings are copyrighted by their authors/publishers and are deliberately **not** imported.
3. **Status is visible.** Draft content in the repository shows a "Draft · editorial review pending" badge. Content
   entered in the admin dashboard is public only after a reviewer other than its last editor marks it `verified`,
   and then shows a "Reviewed" badge with the edition's attribution (enforced in `0002_review_workflow.sql`).
4. **Traditions are not silently mixed.** One edition per translation slot; comparing editions is a future feature.
5. **Topics are editorial.** Every topic reference carries an IAST `check` substring that tests verify against the text.
6. **Audio must be real and permitted.** `content/audio.json` and `audio_files` list only recordings that exist, with
   artist and licence. Sanskrit is **only** a human recording, uploaded with the uploader's confirmation that they own
   it or have written permission (never copied from YouTube or other sites); the database rejects AI Sanskrit audio.
   Marathi/English narration may be AI-generated only with a voice an admin approved in `/admin/voices` after confirming
   the provider plan grants commercial use. Published recordings can be replaced or deleted only by an admin.
7. **AI output is interpretation.** The assistant may cite only retrieved verses; the server removes any other citation,
   and the UI always renders the Sanskrit from the database.
8. **AI-assisted drafts are labelled.** `content/drafts/NN.json` holds English and Marathi translations and word meanings
   drafted with AI assistance from the verified Sanskrit (not copied from any published translation). They show an
   "AI-assisted draft · review pending" badge until a reviewer verifies a replacement in the admin dashboard.
   `scripts/check-drafts.ts` requires every verse and checks every listed word against that verse's Sanskrit.

## Complete public-domain translation
Sir Edwin Arnold's *The Song Celestial* (1885; Arnold died 1904, public domain worldwide) is imported by
`scripts/import-arnold.ts` from Project Gutenberg eBook #2388 (checksum-pinned; the Gutenberg header/licence is removed;
two footnote-numbering typos are corrected and listed in the output). It is a **poetic, non-verse-aligned** rendering,
so it is shown only as a whole-chapter reading on chapter pages and never attached to, or quoted as, a single shloka.
K. T. Telang's 1882 prose translation remains a candidate: the reachable copy is unnumbered prose, and aligning it to
verses needs a human check.

## Adding a translation edition
1. Confirm the licence in writing (or public-domain status in the target jurisdictions).
2. Add the edition to `content/editions.json`.
3. Write an import script that aligns the edition to the 700-verse numbering (watch chapter 13) and writes
   `content/translations/<edition>/<chapter>.json`; add an alignment test.
4. Open a PR; a reviewer checks a sample of verses against the printed source.
