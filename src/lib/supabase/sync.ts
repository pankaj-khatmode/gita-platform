"use client";
/** Two-way merge of local journey data with the signed-in user's RLS-protected rows. */
import { getUserData, userActions } from "@/lib/user-store";
import { browserClient } from "./browser";

export async function syncJourney(): Promise<string> {
  const db = browserClient();
  if (!db) return "Accounts are not enabled.";
  const { data: { user } } = await db.auth.getUser();
  if (!user) return "Not signed in.";
  const local = getUserData();

  if (local.bookmarks.length) {
    await db.from("bookmarks").upsert(local.bookmarks.map((b) => ({ user_id: user.id, verse_ref: b.ref, is_favourite: b.favourite, created_at: new Date(b.at).toISOString() })));
  }
  for (const [ref, n] of Object.entries(local.notes)) {
    const { data: existing } = await db.from("notes").select("id").eq("verse_ref", ref).limit(1);
    if (existing?.length) await db.from("notes").update({ body: n.body, updated_at: new Date(n.at).toISOString() }).eq("id", existing[0].id);
    else await db.from("notes").insert({ user_id: user.id, verse_ref: ref, body: n.body });
  }

  const [{ data: bms }, { data: notes }] = await Promise.all([
    db.from("bookmarks").select("verse_ref,is_favourite,created_at"),
    db.from("notes").select("verse_ref,body,updated_at"),
  ]);
  const merged = { ...getUserData() };
  const have = new Set(merged.bookmarks.map((b) => b.ref));
  for (const b of bms ?? []) if (!have.has(b.verse_ref)) merged.bookmarks.push({ ref: b.verse_ref, favourite: b.is_favourite, at: Date.parse(b.created_at) });
  for (const n of notes ?? []) if (!merged.notes[n.verse_ref]) merged.notes[n.verse_ref] = { body: n.body, at: Date.parse(n.updated_at) };
  userActions.importData(merged);
  return "Your journey is in sync.";
}
