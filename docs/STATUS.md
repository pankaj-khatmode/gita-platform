# Status

_Last updated: 2026-12-21_

## Done and tested
| Feature | Tested by |
|---|---|
| 18 chapters, 700 verses (+ supplementary 13.0), Devanagari + generated IAST, speaker | `tests/content.test.ts` |
| Reproducible import with pinned source checksums and documented normalisations | `scripts/import-gita.ts` |
| Home, chapter library, chapter pages (summaries EN/MR), 700 prerendered verse pages, prev/next across chapters | build + `tests/e2e/smoke.mjs` |
| Verse page: English + Marathi translation and word-by-word meanings (EN/MR) for all 700 verses — 12 with full original study notes (bhāvārtha, explanation, lesson), 688 AI-assisted drafts written from the Sanskrit, all labelled "review pending" | `scripts/check-drafts.ts` (every verse present; every word checked against its Sanskrit, sandhi-aware), unit + e2e |
| Voice audition (admin): search ElevenLabs voices (account + shared library), add candidates, generate identical 2.47 samples (Marathi translation + bhāvārtha, English translation + explanation), compare, tune settings, approve/reject with commercial-rights confirmation; human Sanskrit upload with ownership/permission confirmation. Provider layer is swappable (`src/lib/audio/providers`). | `supabase/tests/voice_system_test.sql`, unit tests (mocked provider), build |
| Command-line audition (`scripts/audition.ts`) writing samples + a comparison page, usable before Supabase is connected | run against ElevenLabs |
| Browser device voice (Web Speech API) removed at the owner's request | e2e |
| Base text: 9 documented typo corrections applied on import (e.g. misplaced ि in 26 verses, श्रृ→शृ, ॐ restored in 17.23) | re-import diff, `content/sources.json` |
| Audio player: Sanskrit / slow / Marathi / English slots, play/pause, seek, time, speed, repeat, continue to next verse, resume position, Media Session (background/lock-screen) controls, availability indicators | checked with a temporary test tone (removed) |
| Daily verse: IST days, 700-day non-repeating schedule, archive | `tests/lib.test.ts`, e2e |
| Search: reference, Sanskrit, IAST without diacritics, English/Marathi (curated), topics, chapters | unit + e2e |
| 16 topics, every reference keyword-checked against the text | unit |
| Quiz: 3 levels + chapter quizzes, score, explanations, revision mode | unit + e2e |
| Ask Bhagavad Gita: retrieval → Claude (structured output, refusal fallback) → server-side citation validation; works without a key in retrieval-only mode | `tests/ai.test.ts` (mocked), e2e (retrieval-only) |
| Dashboard: bookmarks, favourites, notes, history, listening, progress, completed chapters, streak, saved AI answers, continue reading, export/import | unit + e2e |
| Postgres schema + RLS (users cannot read/modify others' data; non-admins cannot edit content), audit log triggers | `supabase/tests/rls_test.sql` |
| Complete public-domain English translation of all 18 chapters (Arnold 1885), with speakers and translator's notes, on chapter pages | `tests/content.test.ts`, e2e |
| Admin dashboard: review queue, verse editor (translations / bhāvārtha / explanation / lesson, word meanings with live preview and checks), chapter summaries, audio upload + review, daily-verse override, editions & licences, quizzes, users & roles, AI usage, change log | unit tests of all server actions (`tests/admin-actions.test.ts`, mocked Supabase), e2e of the access gate |
| Review workflow in Postgres: public sees only verified rows of published editions; editors cannot verify; nobody verifies their own edit; edits reset review; only summaries of chapters are editable; full audit log | `supabase/tests/review_workflow_test.sql` |
| Database seed of all content (`supabase/seed.sql`, idempotent) | applied twice to Postgres 16 |
| Reviewed database content shown on verse, chapter and daily pages (with "Reviewed" badge and attribution); editor-written quizzes on /learn | unit test of the mapping; build |
| Invalid chapter/verse URLs return HTTP 404 | unit + e2e |
| SEO: metadata per page, sitemap (all verses), robots; accessibility: skip link, landmarks, focus rings, lang attributes, reduced motion | build, manual |

## Needs your input
- **Supabase project** (URL + anon key + service-role key) to turn on accounts, Google login, cross-device sync.
- **Anthropic API key** to turn on AI answers (retrieval-only works now).
- **Scholarly review of the translations**: the 688 AI-assisted drafts (and the 12 original notes) need a qualified
  Sanskrit/Marathi reviewer. Reviewers can correct and verify them in the admin dashboard once Supabase is connected.
- **Audio**: (1) approve one Marathi and one English voice in `/admin/voices` (or from the command-line samples);
  (2) human Sanskrit recordings from a reciter who gives written permission; (3) an ElevenLabs plan with a commercial
  licence and enough characters (≈ 300k for translations of all 700 verses).
- **Not built yet (waits for voice approval)**: pilot batch and bulk generation with job tracking, the upgraded
  devotional player (tabs, volume, chapter listening) and the "AI narration" label on generated tracks.
- **Illustrations**: commissioned or licensed Krishna–Arjuna artwork (an original SVG placeholder is used).

## Not verified against a live service
- The admin dashboard and the Supabase reads were not run against a real Supabase project (this build environment
  cannot download the Supabase services). The database rules are tested on real Postgres and the server actions with a
  mocked client; please do a first end-to-end pass after connecting Supabase (sign in → grant roles → edit → review).
- AI answers with a real `ANTHROPIC_API_KEY` (tested with a mocked API).

## Not yet built
- Premium features from the brief (PDF export, offline mode, notifications, etc.).
- Shared rate-limit store for the AI endpoint across server instances (in-memory per instance today).
