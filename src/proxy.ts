import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { CHAPTER_META } from "@/lib/content/chapter-meta";

/**
 * 1. Returns a real 404 status for chapter/verse URLs that do not exist. Pages stream with Cache Components,
 *    so a notFound() inside the page cannot change the status after the shell is sent.
 * 2. Refreshes the Supabase auth session cookie on routes that use it. Scripture pages are otherwise
 *    untouched, so they stay static and cacheable.
 */
export function chapterPathExists(pathname: string): boolean {
  const m = pathname.match(/^\/chapters\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (!m) return true; // not a chapter/verse path (e.g. /chapters itself is not matched by this pattern)
  const c = Number(m[1]);
  if (!Number.isInteger(c) || c < 1 || c > 18) return false;
  if (m[2] === undefined) return true;
  const v = Number(m[2]);
  return Number.isInteger(v) && v >= 1 && v <= CHAPTER_META[c - 1].verseCount;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/chapters/")) {
    return chapterPathExists(pathname) ? NextResponse.next() : NextResponse.rewrite(new URL("/__not_found", request.url), { status: 404 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = { matcher: ["/chapters/:path+", "/admin/:path*", "/dashboard", "/login", "/auth/:path*"] };
