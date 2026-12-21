import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseConfigured } from "./config";

export type Role = "admin" | "editor" | "reviewer";

/** Supabase client acting as the signed-in user (RLS applies). Must be called outside "use cache". */
export async function sessionClient() {
  if (!supabaseConfigured()) return null;
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

export type StaffContext =
  | { state: "unconfigured" }
  | { state: "signed_out" }
  | { state: "no_role"; email: string | undefined }
  | { state: "staff"; db: NonNullable<Awaited<ReturnType<typeof sessionClient>>>; userId: string; email: string | undefined; roles: Role[] };

export async function getStaffContext(): Promise<StaffContext> {
  const db = await sessionClient();
  if (!db) return { state: "unconfigured" };
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { state: "signed_out" };
  const { data } = await db.from("user_roles").select("role").eq("user_id", user.id);
  const roles = (data ?? []).map((r: { role: Role }) => r.role);
  if (!roles.length) return { state: "no_role", email: user.email };
  return { state: "staff", db, userId: user.id, email: user.email, roles };
}

export const hasAnyRole = (roles: Role[], allowed: Role[]) => roles.includes("admin") || allowed.some((r) => roles.includes(r));

/** For Server Actions: returns the staff context or throws. The database enforces the same rules via RLS. */
export async function requireRole(...allowed: Role[]) {
  const ctx = await getStaffContext();
  if (ctx.state !== "staff" || !hasAnyRole(ctx.roles, allowed)) throw new Error("You do not have permission for this action.");
  return ctx;
}
