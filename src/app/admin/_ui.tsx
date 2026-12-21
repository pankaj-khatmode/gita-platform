import Link from "next/link";
import { hasAnyRole, type Role, type StaffContext } from "@/lib/supabase/session";

export const input = "mt-1 w-full rounded-md border border-sand bg-white px-3 py-2 text-sm";
export const label = "block text-sm font-medium text-navy";
export const btn = "rounded-md bg-navy px-3 py-1.5 text-sm text-cream hover:bg-royal disabled:opacity-50";
export const btnGhost = "rounded-md border border-sand px-3 py-1.5 text-sm text-navy hover:bg-parchment";
export const btnDanger = "rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-800 hover:bg-red-50";

export function AdminLoading() {
  return <p className="text-muted" role="status">Checking your access…</p>;
}

/** Returns a message to render instead of the page when the user may not see it, else null. */
export function gate(ctx: StaffContext, roles: Role[]): React.ReactNode | null {
  if (ctx.state === "unconfigured") {
    return (
      <div className="rounded-xl border border-dashed border-sand bg-cream p-6">
        <h2 className="font-serif text-xl text-navy">The admin dashboard needs Supabase</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          <li>Create a free Supabase project and set <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code>.</li>
          <li>Run <code>supabase/migrations/*.sql</code>, then <code>supabase/seed.sql</code>, in the SQL editor.</li>
          <li>Sign in once on <Link className="underline" href="/login">/login</Link>, then make yourself admin (see docs/DEPLOYMENT.md).</li>
        </ol>
      </div>
    );
  }
  if (ctx.state === "signed_out") {
    return <p className="rounded-xl border border-sand bg-white/80 p-6">Please <Link href="/login" className="font-semibold text-navy underline">sign in</Link> with a staff account.</p>;
  }
  if (ctx.state === "no_role") {
    return <p className="rounded-xl border border-sand bg-white/80 p-6">Signed in as {ctx.email}, but this account has no staff role. An admin can grant one under Users.</p>;
  }
  if (!hasAnyRole(ctx.roles, roles)) {
    return <p className="rounded-xl border border-sand bg-white/80 p-6">This section needs the {roles.join(" or ")} role. Your roles: {ctx.roles.join(", ")}.</p>;
  }
  return null;
}

export async function Flash({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const msg = typeof sp.msg === "string" ? sp.msg : null;
  const err = typeof sp.error === "string" ? sp.error : null;
  if (!msg && !err) return null;
  return (
    <p role={err ? "alert" : "status"} className={`mb-4 rounded-md px-4 py-2 text-sm ${err ? "bg-red-50 text-red-900" : "bg-emerald-50 text-emerald-900"}`}>
      {err ?? msg}
    </p>
  );
}

export function Status({ status }: { status: string }) {
  const tone = status === "verified" ? "bg-emerald-50 text-emerald-900 border-emerald-300"
    : status === "rejected" ? "bg-red-50 text-red-900 border-red-300" : "bg-amber-50 text-amber-900 border-amber-300";
  const text = status === "draft_review_pending" ? "draft · review pending" : status;
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tone}`}>{text}</span>;
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <header className="mb-5">
      <h1 className="font-serif text-3xl text-navy">{children}</h1>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </header>
  );
}

export const when = (iso: string) => iso.replace("T", " ").slice(0, 16) + " UTC";
