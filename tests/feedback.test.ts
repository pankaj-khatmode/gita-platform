import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, op } from "./fake-supabase";

vi.mock("server-only", () => ({}));
let ip = "1.1.1.1";
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": ip }) }));
const serviceClient = vi.fn(() => null as unknown);
vi.mock("@/lib/supabase/server", () => ({ serviceClient }));
const sessionClient = vi.fn(async () => null as unknown);
const requireRole = vi.fn();
vi.mock("@/lib/supabase/session", () => ({ sessionClient, requireRole }));
vi.mock("next/cache", () => ({ updateTag: vi.fn(), cacheTag: vi.fn(), cacheLife: vi.fn() }));
class Redirect extends Error { constructor(public url: string) { super(url); } }
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Redirect(url); } }));

const { submitFeedback } = await import("@/app/feedback/actions");
const { triageFeedback } = await import("@/app/admin/actions");
const { feedbackInput } = await import("@/lib/feedback");

const form = (f: Record<string, string>) => { const fd = new FormData(); for (const [k, v] of Object.entries(f)) fd.set(k, v); return fd; };
let n = 0;
beforeEach(() => { ip = `10.0.0.${++n}`; serviceClient.mockReset(); sessionClient.mockReset(); sessionClient.mockResolvedValue(null); requireRole.mockReset(); });

describe("feedback validation", () => {
  it("accepts a verse report and rejects unknown verses, empty messages and unknown kinds", () => {
    expect(feedbackInput.safeParse({ kind: "translation", ref: "2.47", message: "Second line missing" }).success).toBe(true);
    expect(feedbackInput.safeParse({ kind: "translation", ref: "2.73", message: "Second line missing" }).success).toBe(false);
    expect(feedbackInput.safeParse({ kind: "translation", ref: "", message: "ok" }).success).toBe(false);
    expect(feedbackInput.safeParse({ kind: "spam", message: "Second line missing" }).success).toBe(false);
  });
});

describe("submitFeedback", () => {
  it("stores a valid report with the signed-in reader's id", async () => {
    const db = fakeDb(); serviceClient.mockReturnValue(db);
    sessionClient.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) } });
    const r = await submitFeedback(null, form({ kind: "word_meaning", ref: "2.47", message: "फलेषु meaning looks wrong", page: "/chapters/2/47" }));
    expect(r?.ok).toBe(true);
    const ins = op(db.calls.find((c) => c.table === "feedback")!, "insert")?.[1] as Record<string, unknown>;
    expect(ins).toMatchObject({ kind: "word_meaning", ref: "2.47", user_id: "u1", contact: null, page: "/chapters/2/47" });
  });

  it("explains when the database is not connected, and rejects invalid input without writing", async () => {
    expect((await submitFeedback(null, form({ kind: "site", message: "The menu does not open" })))?.message).toMatch(/not connected/);
    const db = fakeDb(); serviceClient.mockReturnValue(db);
    expect((await submitFeedback(null, form({ kind: "site", message: "x" })))?.ok).toBe(false);
    expect(db.calls).toHaveLength(0);
  });

  it("silently drops bot submissions (honeypot) and rate-limits a connection", async () => {
    const db = fakeDb(); serviceClient.mockReturnValue(db);
    expect((await submitFeedback(null, form({ kind: "site", message: "buy now buy now", website: "http://spam" })))?.ok).toBe(true);
    expect(db.calls).toHaveLength(0);
    const results = [];
    for (let i = 0; i < 7; i++) results.push((await submitFeedback(null, form({ kind: "site", message: `Report number ${i}` })))?.ok);
    expect(results.slice(0, 6).every(Boolean)).toBe(true);
    expect(results[6]).toBe(false);
  });
});

describe("triageFeedback", () => {
  const run = async (fields: Record<string, string>) => {
    try { await triageFeedback(form(fields)); } catch (e) { if (e instanceof Redirect) return new URL(e.url, "http://x").searchParams; throw e; }
    throw new Error("no redirect");
  };
  it("lets an editor change status and note, and refuses reviewers", async () => {
    const db = fakeDb();
    requireRole.mockImplementation(async (...allowed: string[]) => {
      if (!allowed.includes("editor")) throw new Error("no");
      return { db, userId: "e", roles: ["editor"] };
    });
    const id = "6f1c1d3e-2a4b-4c5d-8e9f-0a1b2c3d4e5f";
    const ok = await run({ id, status: "resolved", admin_note: "Fixed in the verse editor", filter: "new" });
    expect(ok.get("msg")).toMatch(/resolved/);
    expect(op(db.calls[0], "update")?.[1]).toEqual({ status: "resolved", admin_note: "Fixed in the verse editor" });
    expect((await run({ id: "not-a-uuid", status: "resolved" })).get("error")).toBeTruthy();
    requireRole.mockRejectedValue(new Error("You do not have permission for this action."));
    expect((await run({ id, status: "resolved" })).get("error")).toMatch(/permission/);
  });
});

describe("saveGuide", () => {
  const run = async (fn: (fd: FormData) => Promise<void>, fields: Record<string, string>) => {
    try { await fn(form(fields)); } catch (e) { if (e instanceof Redirect) return new URL(e.url, "http://x").searchParams; throw e; }
    throw new Error("no redirect");
  };
  it("saves an editor's change unpublished, publishes for an admin, and rejects bad JSON or wrong verses without writing", async () => {
    const { saveGuide } = await import("@/app/admin/actions");
    const { LIFE_SITUATIONS } = await import("@/lib/content/guides");
    const g = LIFE_SITUATIONS[1];
    const as = (roles: string[]) => { const db = fakeDb(); requireRole.mockResolvedValue({ db, userId: "u", roles }); return db; };

    let db = as(["editor"]);
    expect((await run(saveGuide, { kind: "life", json: JSON.stringify(g), publish: "on" })).get("msg")).toMatch(/unpublished/);
    expect(op(db.calls[0], "upsert")?.[1]).toMatchObject({ kind: "life", slug: g.slug, is_published: false });

    db = as(["admin"]);
    expect((await run(saveGuide, { kind: "life", json: JSON.stringify(g), publish: "on" })).get("msg")).toMatch(/published/);
    expect(op(db.calls[0], "upsert")?.[1]).toMatchObject({ is_published: true });

    db = as(["admin"]);
    expect((await run(saveGuide, { kind: "life", json: "{not json" })).get("error")).toMatch(/JSON/);
    expect((await run(saveGuide, { kind: "life", json: JSON.stringify({ ...g, verses: [{ ref: "2.47", check: "abhyāsena" }] }) })).get("error")).toMatch(/wrong verse/);
    expect(db.calls).toHaveLength(0);
  });
});

describe("saveAiSettings", () => {
  const run = async (fields: Record<string, string>) => {
    const { saveAiSettings } = await import("@/app/admin/actions");
    try { await saveAiSettings(form(fields)); } catch (e) { if (e instanceof Redirect) return new URL(e.url, "http://x").searchParams; throw e; }
    throw new Error("no redirect");
  };
  const good = { enabled: "on", model: "claude-sonnet-5-6", effort: "medium", length: "short", maxTokens: "8000", dailyLimit: "200", perVisitorHourly: "10" };

  it("saves valid settings for an admin and checks the role", async () => {
    const db = fakeDb(); requireRole.mockResolvedValue({ db, userId: "a1", roles: ["admin"] });
    expect((await run(good)).get("msg")).toMatch(/saved/);
    expect(requireRole).toHaveBeenCalledWith("admin");
    expect(op(db.calls[0], "upsert")?.[1]).toMatchObject({ key: "ai", updated_by: "a1", value: { enabled: true, model: "claude-sonnet-5-6", maxTokens: 8000, dailyLimit: 200 } });
  });

  it("rejects a model outside the allow-list, an out-of-range cap, and non-admins, writing nothing", async () => {
    const db = fakeDb(); requireRole.mockResolvedValue({ db, userId: "a1", roles: ["admin"] });
    expect((await run({ ...good, model: "some-other-model" })).get("error")).toBeTruthy();
    expect((await run({ ...good, maxTokens: "100000" })).get("error")).toBeTruthy();
    expect(db.calls).toHaveLength(0);
    requireRole.mockRejectedValue(new Error("Administrators only."));
    expect((await run(good)).get("error")).toMatch(/Administrators/);
  });
});
