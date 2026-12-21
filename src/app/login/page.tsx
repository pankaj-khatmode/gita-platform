import type { Metadata } from "next";
import { LoginClient } from "./LoginClient";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="font-serif text-3xl text-navy">Sign in <span lang="mr" className="text-xl text-muted">· प्रवेश</span></h1>
      <p className="mt-2 text-sm text-muted">Reading is free without an account. Sign in to sync bookmarks, notes and progress across devices.</p>
      <div className="mt-6"><LoginClient /></div>
    </div>
  );
}
