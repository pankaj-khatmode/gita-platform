# Audit, gap analysis and plan — 2026-12-26

Scope: the owner's brief "READ, LISTEN, UNDERSTAND, LEARN and APPLY", with sections H (visual), 3 (admin) and
5 (workflow). Rule kept throughout: upgrade the working platform, do not rebuild it.

## 1. Audit — what exists and works (tested)

| Area | State | Evidence |
|---|---|---|
| Text | 18 chapters, 700 verses, Devanagari + IAST, speakers, supplementary 13.0; 9 documented typo fixes | `tests/content.test.ts`, import checksums |
| Translations | EN + MR translation and word meanings for all 700 (12 with full study notes, 688 AI-assisted drafts labelled "review pending"); Arnold 1885 full chapters (public domain) | `scripts/check-drafts.ts`, unit, e2e |
| Audio | Upgraded player (tabs, volume, ±10 s, prev/next, speed, repeat, chapter listening, resume, Media Session, AI label). 23 AI narration clips (1.1–1.12). Sanskrit human-only | e2e 34/34 + manual browser run |
| Discovery | Daily verse (IST, 700-day cycle), search (ref, Sanskrit, IAST, EN/MR, topics), 16 topics | unit + e2e |
| Learning | Generated quizzes (3 levels, per chapter), editor quizzes | unit + e2e |
| AI | Ask the Gītā: retrieval → Claude → citation validation; retrieval-only without key | `tests/ai.test.ts` (mocked) |
| Personal | Local-first dashboard: bookmarks, favourites, notes, history, streak, progress, saved answers, export/import; Supabase sync | unit + e2e |
| Admin | Review queue, verse editor, chapters, audio upload/review, voices audition, daily override, editions, quizzes, users/roles, AI usage, change log; RLS + review workflow in Postgres | SQL tests on Postgres 16, mocked action tests |

## 2. Feature inventory vs. the brief — gaps

| Brief item | Status | Gap |
|---|---|---|
| Verse content review / translation approval | ✅ built | not yet exercised against a live Supabase project |
| Audio uploads and approval | ✅ built | narration covers 12 verses only (≈7 h CPU for the rest) |
| **Topic and lesson management (admin)** | ❌ | topics live only in `content/topics.json`; the `topics` table exists but is unused; no "lessons" concept |
| Daily shloka management | ✅ built | — |
| **AI assistant configuration (admin)** | ⚠️ usage only | model, on/off, limits are hard-coded |
| **User reports and feedback** | ❌ | readers cannot report an error in a verse/translation/audio; no admin triage |
| **Gita for Everyday Life (APPLY)** | ❌ | topics are thematic, not practical; no life-situation guidance or practices |
| **Sanskrit learning** | ⚠️ quizzes only | no word flashcards, no memorisation practice, no pronunciation guide |
| **Personal dashboard upgrade** | ⚠️ | no goals/reading plan, no practice stats |
| **Visual: devotional artwork** | ⚠️ | one original SVG; no Mahābhārata or Rādhā–Kṛṣṇa art |
| Visual: palette, fonts, a11y, reduced motion | ✅ | gentle entrance animation missing; home page is text-heavy on mobile |

## 3. Critical bugs / incomplete features found

1. **Topics table unused** — any topic edited in the database would never reach the site (data path missing).
2. **No way to report content errors** — with 688 AI-assisted drafts this is the most important missing safety valve.
3. **AI model and limits hard-coded** (`src/lib/ai/answer.ts`), so an admin cannot switch the assistant off or cap its cost.
4. Two Marathi narration clips (1.2, 1.7) failed QA and are held back (by design; regenerate later).
5. No critical runtime bugs found: lint/typecheck clean, 69 unit tests, 34 e2e checks, SQL tests pass.

## 4. Prioritised plan (implemented in this order)

| # | Phase | Deliverable | Verification |
|---|---|---|---|
| 5 | Translation quality & audio | "Report an issue" on every verse (translation / word meaning / Sanskrit / audio) → `feedback` table; admin **Reports & feedback** triage | SQL RLS test, unit, e2e |
| 6 | Gita for Everyday Life | `/life`: real-life situations (stress, anger, fear, grief, decisions, failure, discipline, work, relationships, restless mind, self-doubt, speech), each with keyword-checked verses, an original reflection (EN/MR, labelled editorial) and a small practice; admin **Topics & lessons** with DB override of JSON | content test checks every reference against the Sanskrit; unit; e2e |
| 7 | Sanskrit learning & AI | Word flashcards from the 700 verses' word meanings; verse memorisation (hide words / reveal line by line); "Ask about this verse"; admin **AI settings** (on/off, model, answer length, daily limit) read by the API | unit + e2e |
| 8 | Personal dashboard | Daily goal + reading plans (18 days / 30 days / 90 days), practice stats, saved life lessons | unit + e2e |
| 9 | Design & mobile | Public-domain artwork (Rādhā–Kṛṣṇa Pahari/Rajput miniatures; Mahābhārata scenes) toned to the palette, with credits; hero and section art; gentle reveal animation honouring reduced motion; mobile polish | screenshots desktop/tablet/mobile, contrast check, e2e |
| 10 | Full verification | all suites + journey checks | reported per phase |

Not in scope of this round: bulk narration (needs ≈7 h of machine time — owner's decision), live Supabase/Anthropic
verification (needs the owner's keys), human Sanskrit recordings.
