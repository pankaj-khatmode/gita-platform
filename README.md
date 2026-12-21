# Bhagavad Gītā — digital study platform

All 18 chapters and 700 verses of the Bhagavad Gītā in Sanskrit with IAST transliteration, Marathi and English study
aids, word meanings, audio player, daily verse, topics, search, quizzes, a personal dashboard and an AI study assistant
that may cite only verified verses.

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (optional) · Anthropic Claude (optional)

```bash
npm install
cp .env.example .env.local   # everything is optional
npm run dev                  # http://localhost:3000
```

| Command | |
|---|---|
| `npm test` | unit tests (content integrity, search, quiz, daily, AI pipeline) |
| `npm run build && npm start` then `BASE=http://localhost:3000 npm run test:e2e` | end-to-end smoke test |
| `PGURL=postgres://… npm run test:db` | apply migrations to a scratch DB and run RLS tests |
| `npm run content:import` | re-import the Sanskrit text (checksum-verified) |
| `npm run content:arnold` | re-import Arnold's public-domain chapter translation (checksum-verified) |
| `npm run db:seed-sql` | regenerate `supabase/seed.sql` from `content/` |

Docs: [architecture & roadmap](docs/ARCHITECTURE.md) · [content policy](docs/CONTENT_POLICY.md) ·
[deployment & costs](docs/DEPLOYMENT.md) · [status](docs/STATUS.md)
