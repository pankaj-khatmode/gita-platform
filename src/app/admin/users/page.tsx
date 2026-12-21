import type { Metadata } from "next";
import { Suspense } from "react";
import { getStaffContext } from "@/lib/supabase/session";
import { serviceClient } from "@/lib/supabase/server";
import { grantRole, revokeRole } from "../actions";
import { Submit } from "../_client";
import { AdminLoading, Flash, PageTitle, btnDanger, gate, input, when } from "../_ui";

export const metadata: Metadata = { title: "Users & roles", robots: { index: false } };

async function Users({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const { data } = await ctx.db.from("user_roles").select("user_id, role, granted_at").order("granted_at");
  const roles = (data ?? []) as { user_id: string; role: string; granted_at: string }[];
  const svc = serviceClient();
  const emails = new Map<string, string>();
  let total: number | null = null;
  if (svc) {
    const { data: list } = await svc.auth.admin.listUsers({ perPage: 1000 });
    for (const u of list?.users ?? []) emails.set(u.id, u.email ?? "(no email)");
    total = list?.users.length ?? null;
  }
  return (
    <>
      <Flash searchParams={searchParams} />
      {!svc && <p className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">Set SUPABASE_SERVICE_ROLE_KEY on the server to look up accounts by email.</p>}
      {total !== null && <p className="mb-4 text-sm text-muted">{total} registered account{total === 1 ? "" : "s"}. Readers do not need an account.</p>}
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b border-sand"><th className="py-2">Account</th><th>Role</th><th>Since</th><th /></tr></thead>
        <tbody>
          {roles.map((r) => (
            <tr key={`${r.user_id}-${r.role}`} className="border-b border-sand/60">
              <td className="py-2">{emails.get(r.user_id) ?? <span className="font-mono text-xs">{r.user_id}</span>}</td>
              <td>{r.role}</td><td>{when(r.granted_at)}</td>
              <td><form action={revokeRole}><input type="hidden" name="user_id" value={r.user_id} /><input type="hidden" name="role" value={r.role} /><Submit className={btnDanger} confirm="Remove this role?">Remove</Submit></form></td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={grantRole} className="mt-6 flex flex-wrap items-end gap-3 rounded-xl border border-sand bg-white/80 p-5">
        <label className="text-sm font-medium text-navy">Email<input name="email" type="email" required className={input} /></label>
        <label className="text-sm font-medium text-navy">Role
          <select name="role" className={input}><option value="editor">Editor — writes drafts</option><option value="reviewer">Reviewer — verifies</option><option value="admin">Admin — everything</option></select>
        </label>
        <Submit>Grant role</Submit>
      </form>
    </>
  );
}

export default function UsersAdminPage(props: PageProps<"/admin/users">) {
  return (
    <div>
      <PageTitle sub="Staff roles. A person must sign in once before a role can be granted.">Users & roles</PageTitle>
      <Suspense fallback={<AdminLoading />}><Users searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
