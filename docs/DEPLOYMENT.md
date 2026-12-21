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
   - run `supabase/migrations/0001_init.sql` in the SQL editor;
   - Authentication → Providers: enable Email and Google (Google needs an OAuth client from Google Cloud Console);
   - Authentication → URL configuration: add `https://<domain>/auth/callback`;
   - set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` in Vercel;
   - make yourself admin: `insert into user_roles (user_id, role) values ('<your auth user id>', 'admin');`
5. Redeploy.

## Backups
- Scripture and editorial content live in git: every change is versioned and reviewable.
- Supabase Pro includes daily backups; on the free tier, schedule `pg_dump` of the user tables.
- Audio files: keep the masters outside Supabase Storage as well.

## Rate limiting
`/api/ask` is limited per IP in memory (per server instance). For a global limit on Vercel, back `src/lib/rate-limit.ts`
with a shared store (Upstash Redis or a Supabase table).
