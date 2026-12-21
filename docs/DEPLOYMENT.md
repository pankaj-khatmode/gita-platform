# Deployment

## Costs
| Service | Free tier | When you pay |
|---|---|---|
| Vercel (hosting) | Hobby: free for personal/non-commercial | Pro $20/member/month for commercial use or more bandwidth |
| Supabase (DB, auth, storage) | Free: 500 MB DB, 1 GB storage, 50k MAU (projects pause after 1 week idle) | Pro $25/month |
| Anthropic API (assistant) | Pay per token — each question costs roughly a cent or less at low effort | Set a monthly spend limit in the Claude Console |

Lowest-cost option: deploy on Vercel Hobby with **no** Supabase and **no** API key — the full reading experience,
search, topics, daily verse, quizzes and browser-stored bookmarks/notes all work. Add services later.

Prices change; check each provider's pricing page before committing.

## Steps
1. Push the repository to GitHub and import it in Vercel. Build command `npm run build` (default).
2. Set `NEXT_PUBLIC_SITE_URL` to your domain.
3. *(Assistant)* Create an API key in the Claude Console and set `ANTHROPIC_API_KEY` in Vercel (Production only).
4. *(Accounts)* Create a Supabase project, then:
   - in the SQL editor run, in order: `supabase/migrations/0001_init.sql`, `supabase/migrations/0002_review_workflow.sql`,
     then `supabase/seed.sql` (chapters, all 700 verses + 13.0, editions, the draft study notes and topics; safe to re-run —
     regenerate it with `npm run db:seed-sql` after content changes);
   - Authentication → Providers: enable Email and Google (Google needs an OAuth client from Google Cloud Console);
   - Authentication → URL configuration: add `https://<domain>/auth/callback`;
   - set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` in Vercel;
   - sign in once on `/login`, then make yourself the first admin in the SQL editor:
     `insert into user_roles (user_id, role) select id, 'admin' from auth.users where email = '<your email>';`
     Further editors and reviewers can then be added from `/admin/users`.
5. Redeploy.

## Backups
- Scripture and editorial content live in git: every change is versioned and reviewable.
- Supabase Pro includes daily backups; on the free tier, schedule `pg_dump` of the user tables.
- Audio files: keep the masters outside Supabase Storage as well.

## Rate limiting
`/api/ask` is limited per IP in memory (per server instance). For a global limit on Vercel, back `src/lib/rate-limit.ts`
with a shared store (Upstash Redis or a Supabase table).

## Editorial workflow (admin dashboard)
- **Editor** writes translations, bhāvārtha, explanations, lessons, word meanings, chapter summaries; uploads audio.
- **Reviewer** compares each item with the Sanskrit and verifies or rejects it. Nobody can verify their own edit, and
  any later edit sends the item back to review. These rules are enforced by Postgres triggers and RLS, not only the UI.
- **Admin** also manages editions (licences), the daily-verse override, quizzes and roles.
- Only verified items of published editions are visible through the public API and on the site; pages refresh
  immediately after a change (cache tags) and at most hourly otherwise. Every change is in `/admin/audit`.
- Audio files go straight from the editor's browser to the `audio` storage bucket (max 25 MB each). The free Supabase
  tier includes 1 GB of storage — roughly 700 verses × 1 MB of MP3 per recording type.
