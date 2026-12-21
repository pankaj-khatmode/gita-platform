"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { syncJourney } from "@/lib/supabase/sync";

export function LoginClient() {
  const db = browserClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [msg, setMsg] = useState<string | null>(null);
  const [user, setUser] = useState<string | null>(null);

  useEffect(() => {
    db?.auth.getUser().then(({ data }: { data: { user: { email?: string } | null } }) => { setUser(data.user?.email ?? null); if (data.user) syncJourney().then(setMsg); });
  }, [db]);

  if (!db) {
    return (
      <div className="rounded-xl border border-dashed border-sand bg-cream p-5">
        <p className="font-medium text-navy">Accounts are not enabled on this deployment yet.</p>
        <p className="mt-1 text-sm text-muted">You can use every feature as a guest; bookmarks, notes and progress are saved in this browser. Site owners: see docs/DEPLOYMENT.md to connect Supabase.</p>
      </div>
    );
  }
  if (user) {
    return (
      <div className="rounded-xl border border-sand bg-white/80 p-5">
        <p>Signed in as <span className="font-semibold">{user}</span>.</p>
        {msg && <p role="status" className="mt-1 text-sm text-muted">{msg}</p>}
        <p className="mt-2 text-sm"><a className="text-navy underline" href="/dashboard">My journey</a> · <a className="text-navy underline" href="/admin">Editor dashboard</a> (staff only)</p>
        <button type="button" className="mt-3 rounded-md border border-sand px-3 py-1.5 text-sm" onClick={async () => { await db.auth.signOut(); setUser(null); }}>Sign out</button>
      </div>
    );
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const { error } = mode === "signin"
      ? await db.auth.signInWithPassword({ email, password })
      : await db.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    if (error) setMsg(error.message);
    else if (mode === "signup") setMsg("Check your email to confirm your account.");
    else location.reload();
  };
  return (
    <div className="space-y-6 rounded-xl border border-sand bg-white/80 p-6">
      <button type="button" onClick={() => db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback` } })}
        className="w-full rounded-md border border-navy px-4 py-2 font-medium text-navy">Continue with Google</button>
      <form onSubmit={submit} className="space-y-3">
        <div><label htmlFor="email" className="block text-sm font-medium">Email</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-md border border-sand px-3 py-2" /></div>
        <div><label htmlFor="password" className="block text-sm font-medium">Password</label>
          <input id="password" type="password" required minLength={8} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-md border border-sand px-3 py-2" /></div>
        <button className="w-full rounded-md bg-navy px-4 py-2 text-cream">{mode === "signin" ? "Sign in" : "Create account"}</button>
      </form>
      <button type="button" className="text-sm text-navy underline" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
        {mode === "signin" ? "New here? Create an account" : "Have an account? Sign in"}
      </button>
      {msg && <p role="alert" className="text-sm">{msg}</p>}
    </div>
  );
}
