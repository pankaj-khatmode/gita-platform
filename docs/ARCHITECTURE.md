# Digital Bhagavad Gita Platform — Architecture & Roadmap

## 1. Requirements analysis (condensed)

| Area | Core requirement | Hard constraint |
|---|---|---|
| Content | 18 chapters, 700 verses, Devanagari, IAST, Marathi + English translations, bhāvārtha, word meanings | **Never invent** verses, numbers or translations. Every translation attributed and licensed. |
| Reading | Chapter + verse pages, prev/next, word-by-word | SEO-friendly, fast, mobile-first |
| Audio | Per-verse and per-chapter tracks, speed, repeat, seek, resume | **Never pretend audio exists.** Show "not available" instead. |
| AI | "Ask Bhagavad Gita" in Marathi/English, RAG over verified DB | Model may only cite verses retrieved from the DB; scripture and interpretation are visually separated |
| Users | Bookmarks, notes, history, progress, streak, saved answers | Guests read without login; private data protected by RLS |
| Discovery | Search by ref / Sanskrit / IAST / English / Marathi / topic | Topics must not imply modern psychological terms are Gita terminology |
| Learning | Quizzes at 3 levels | Questions generated only from verified data |
| Admin | Edit content, upload audio, review AI usage | Validation + preview + audit log |

## 2. System architecture

```
                         ┌──────────────────────────── Vercel ───────────────────────────┐
 Browser (React 19) ───► │ Next.js 16 App Router                                          │
  · static verse pages   │  · Server Components (prerendered 18 chapter + 700 verse pages)│
  · client islands:      │  · Route handlers  /api/search  /api/ask  /api/daily           │
    audio, bookmarks,    │  · Content layer  src/lib/content  (reads /content JSON)       │
    notes, quiz, search  │  · AI layer  src/lib/ai  (retrieval → Claude → validation)     │
                         └───────────────┬──────────────────────────────┬─────────────────┘
                                         │                              │
                       Supabase (optional until configured)     Anthropic Claude API
                       · Postgres + RLS (user data, audio,      (server-side only,
                         admin edits, audit log)                 key never sent to browser)
                       · Auth (email/password, Google)
                       · Storage (audio bucket)
```

**Key decision — content as version-controlled files.** The canonical scripture lives in `content/` as
validated JSON (one file per chapter), produced by a reproducible import script from a documented source
with checksums. This gives: git history as the change log, review via pull requests, zero database cost
for reading, and fully static, cacheable pages. Postgres holds *user* data and *admin drafts*; a sync
script (`supabase/seed`) can mirror content into the `chapters/verses` tables for SQL search and the
admin panel.

**Graceful degradation.** Every external service is optional at runtime:
- No Supabase env → user features work locally (browser storage), login UI explains setup.
- No `ANTHROPIC_API_KEY` → assistant returns retrieved verified verses only, with a notice.
- No audio track → player shows "recording not yet available".

## 3. Content model

```
Chapter { number, nameSanskrit, nameIast, titleEnglish, titleMarathi, verseCount,
          summary: { en, mr, status, attribution } }
Verse   { chapter, verse, ref "2.47", speaker, sanskrit[lines], iast[lines],
          translations: Translation[], wordMeanings: WordMeaning[], audio: AudioTrack[],
          supplementary? }
Translation { editionId, lang, kind: translation|bhavartha|explanation, text, status }
Edition { id, title, author, lang, license, licenseStatus, source }
```
`status` is one of `verified | draft_review_pending`. Drafts are shown with a visible badge.

### Base edition & numbering
Base Sanskrit text: the public-domain (Unlicense) JSON dataset `github.com/gita/gita` (`data/verse.json`),
SHA-256 recorded in `content/sources.json`. Numbering follows the **700-verse vulgate** (Śaṅkara / Gita
Press). The dataset contains 701 entries because it includes Arjuna's question *prakṛtiṃ puruṣaṃ caiva*
at the start of chapter 13; per the 700-verse convention this is stored as a **supplementary verse 13.0**
(shown, but excluded from counts and navigation numbering) and the dataset's 13.2–13.35 become 13.1–13.34.

Transliteration (IAST) is **generated deterministically** from the Devanagari with
`@indic-transliteration/sanscript`, so it is reproducible and free of third-party copyright.

## 4. Folder structure

```
gita-platform/
├─ content/                    # canonical, validated scripture (git-versioned)
│  ├─ chapters/01.json … 18.json
│  ├─ editions.json            # translation editions + license status
│  ├─ curated/                 # editorial translations / word meanings (status-tagged)
│  ├─ topics.json              # topic → verse refs (each ref keyword-checked)
│  ├─ audio.json               # audio manifest (empty until recordings exist)
│  └─ sources.json             # source URLs, checksums, import date
├─ scripts/import-gita.ts      # source → content/ (reproducible)
├─ supabase/migrations/        # schema + RLS policies
├─ docs/                       # architecture, content policy, deployment
├─ src/
│  ├─ app/                     # routes (see §5)
│  ├─ components/              # UI: layout, verse, audio, ai, quiz, user
│  └─ lib/                     # content, search, ai, daily, quiz, user-store, supabase, rate-limit
└─ tests/                      # vitest unit tests (content integrity, search, quiz, daily, AI validation)
```

## 5. Routes

| Route | Purpose |
|---|---|
| `/` | Home: hero, daily verse, chapter grid, topics |
| `/chapters` , `/chapters/[c]` | Library, chapter intro + verse list |
| `/chapters/[c]/[v]` | Verse reader (all layers, audio, word meanings, prev/next, bookmark, note) |
| `/daily` | Today's verse + archive |
| `/search?q=` | Search |
| `/topics` , `/topics/[slug]` | Topic discovery |
| `/ask` | AI assistant |
| `/learn` | Quizzes (3 levels) |
| `/dashboard` | Bookmarks, notes, history, progress, streak, saved answers |
| `/login` | Supabase auth (when configured) |
| `/about` | Sources, licenses, acknowledgements |
| `/admin/*` | Admin: review queue, verses, chapters, audio, daily, editions, quizzes, users, AI usage, change log |

## 6. Development roadmap

| Phase | Scope | Status |
|---|---|---|
| 1 | Planning, architecture, source selection | done |
| 2 | Design system (palette, type, motifs), layout, navigation | done |
| 3 | Content import, validation (18 ch / 700 v), DB schema + RLS | done |
| 4 | Home + chapter library | done |
| 5 | Verse reader | done |
| 6 | Translation editions + word-by-word system | done (system); content needs licensed/reviewed translations |
| 7 | Audio player + manifest | done (player); recordings needed |
| 8 | Auth + dashboard | local storage done; Supabase wiring needs project credentials |
| 9 | AI assistant (RAG) | done; needs `ANTHROPIC_API_KEY` |
| 10 | Search + quiz | done |
| 11 | Admin dashboard | done (review workflow enforced in Postgres); first live run needs Supabase credentials |
| 12 | Testing + deployment | unit + e2e tests done; deployment needs accounts |

See `docs/STATUS.md` for the live checklist.
