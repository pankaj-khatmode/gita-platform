import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, has, op } from "./fake-supabase";

vi.mock("server-only", () => ({}));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ updateTag, cacheTag: vi.fn(), cacheLife: vi.fn() }));
class Redirect extends Error { constructor(public url: string) { super(url); } }
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Redirect(url); } }));
const requireRole = vi.fn();
vi.mock("@/lib/supabase/session", () => ({ requireRole }));
const serviceClient = vi.fn(() => null as unknown);
vi.mock("@/lib/supabase/server", () => ({ serviceClient }));

const actions = await import("@/app/admin/actions");

/** Runs an action and returns where it redirected, as { path, msg, error }. */
async function run(fn: (fd: FormData) => Promise<void>, fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  try { await fn(fd); } catch (e) {
    if (!(e instanceof Redirect)) throw e;
    const u = new URL(e.url, "http://x");
    return { path: u.pathname, msg: u.searchParams.get("msg"), error: u.searchParams.get("error") };
  }
  throw new Error("action did not redirect");
}

const verse = (id = 7) => () => ({ data: { id } });
let db: ReturnType<typeof fakeDb>;
const staff = (roles: string[] = ["editor"]) => requireRole.mockImplementation(async (...allowed: string[]) => {
  if (!roles.includes("admin") && !allowed.some((r) => roles.includes(r))) throw new Error("You do not have permission for this action.");
  return { state: "staff", db, userId: "me", email: "me@example.com", roles };
});

beforeEach(() => { updateTag.mockReset(); requireRole.mockReset(); serviceClient.mockReset(); serviceClient.mockReturnValue(null); });

describe("saveTranslation", () => {
  it("rejects users without the editor role", async () => {
    db = fakeDb(); staff(["reviewer"]);
    const r = await run(actions.saveTranslation, { ref: "2.47", edition_id: "e", kind: "translation", body: "x" });
    expect(r.error).toMatch(/permission/);
    expect(db.calls).toHaveLength(0);
  });

  it("rejects English text in a Marathi edition and unknown verses", async () => {
    db = fakeDb({ translation_editions: () => ({ data: { lang: "mr" } }), verses: verse() }); staff();
    expect((await run(actions.saveTranslation, { ref: "2.47", edition_id: "mr-ed", kind: "translation", body: "Do your duty" })).error).toMatch(/Devanagari/);
    expect((await run(actions.saveTranslation, { ref: "2.80", edition_id: "mr-ed", kind: "translation", body: "कर्म" })).error).toMatch(/Unknown verse/);
    expect(db.calls.some((c) => c.table === "translations")).toBe(false);
  });

  it("upserts a draft for the right verse and invalidates the verse page", async () => {
    db = fakeDb({ translation_editions: () => ({ data: { lang: "mr" } }), verses: verse(42) }); staff();
    const r = await run(actions.saveTranslation, { ref: "2.47", edition_id: "mr-ed", kind: "bhavartha", body: "  फळाची अपेक्षा न ठेवता कर्म करावे.  " });
    expect(r.msg).toMatch(/draft/);
    const up = op(db.calls.find((c) => c.table === "translations"), "upsert")!;
    expect(up[1]).toEqual({ verse_id: 42, edition_id: "mr-ed", kind: "bhavartha", body: "फळाची अपेक्षा न ठेवता कर्म करावे." });
    expect(up[1]).not.toHaveProperty("status"); // status is never client-controlled
    expect(updateTag).toHaveBeenCalledWith("verse-2.47");
  });

  it("surfaces database (RLS / trigger) errors", async () => {
    db = fakeDb({ translation_editions: () => ({ data: { lang: "en" } }), verses: verse(), translations: () => ({ error: { message: "Only editors can change content" } }) }); staff();
    const r = await run(actions.saveTranslation, { ref: "2.47", edition_id: "en", kind: "translation", body: "Text" });
    expect(r.error).toBe("Only editors can change content");
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("saveWordMeanings", () => {
  it("validates lines and writes positions, then trims removed rows", async () => {
    db = fakeDb({ verses: verse(9) }); staff();
    expect((await run(actions.saveWordMeanings, { ref: "2.47", edition_id: "en", words: "karmaṇi | in action" })).error).toMatch(/expected/);
    const r = await run(actions.saveWordMeanings, { ref: "2.47", edition_id: "en", words: "karmaṇi | in action | कर्मात\nphaleṣu | in the fruits | फळांमध्ये" });
    expect(r.msg).toMatch(/Saved 2/);
    const wm = db.calls.filter((c) => c.table === "word_meanings");
    expect((op(wm[0], "upsert")![1] as unknown[]).map((x) => (x as { position: number }).position)).toEqual([0, 1]);
    expect(op(wm[1], "gte")).toEqual(["gte", "position", 2]);
  });
});

describe("setReviewStatus", () => {
  it("needs a reviewer and only accepts known tables and statuses", async () => {
    db = fakeDb({ translations: () => ({ data: [{ id: 1 }] }) });
    staff(["editor"]);
    expect((await run(actions.setReviewStatus, { table: "translations", id: "1", status: "verified" })).error).toMatch(/permission/);
    staff(["reviewer"]);
    expect((await run(actions.setReviewStatus, { table: "profiles", id: "1", status: "verified" })).error).toMatch(/Invalid/);
    expect((await run(actions.setReviewStatus, { table: "translations", id: "1", status: "published" })).error).toMatch(/Invalid/);
    const ok = await run(actions.setReviewStatus, { table: "translations", id: "1", status: "verified", ref: "2.47", back: "/admin/verses?ref=2.47" });
    expect(ok.msg).toMatch(/Verified/);
    expect(ok.path).toBe("/admin/verses");
    expect(updateTag).toHaveBeenCalledWith("verse-2.47");
  });

  it("reports when the database changed nothing (e.g. blocked by RLS)", async () => {
    db = fakeDb({ translations: () => ({ data: [] }) }); staff(["reviewer"]);
    expect((await run(actions.setReviewStatus, { table: "translations", id: "1", status: "verified" })).error).toMatch(/Nothing was changed/);
  });
});

describe("daily, editions, quizzes, roles", () => {
  it("daily override is admin-only and validated", async () => {
    db = fakeDb({ verses: verse(5) }); staff(["editor"]);
    expect((await run(actions.setDailyOverride, { day: "2026-12-25", ref: "4.7" })).error).toMatch(/permission/);
    staff(["admin"]);
    expect((await run(actions.setDailyOverride, { day: "christmas", ref: "4.7" })).error).toMatch(/YYYY-MM-DD/);
    expect((await run(actions.setDailyOverride, { day: "2026-12-25", ref: "4.7" })).msg).toMatch(/4\.7/);
    expect(op(db.calls.find((c) => c.table === "daily_shlokas"), "upsert")![1]).toEqual({ day: "2026-12-25", verse_id: 5, chosen_by: "me" });
    expect(updateTag).toHaveBeenCalledWith("daily");
  });

  it("refuses to publish a quiz with fewer than 3 questions", async () => {
    db = fakeDb({ quiz_questions: () => ({ count: 2 }) }); staff(["admin"]);
    expect((await run(actions.setQuizPublished, { id: "3", publish: "1" })).error).toMatch(/at least 3/);
  });

  it("explains the licence rule when publishing an unverified edition", async () => {
    db = fakeDb({ translation_editions: () => ({ error: { message: 'violates check constraint "publish_requires_license"' } }) }); staff(["admin"]);
    expect((await run(actions.setEditionPublished, { id: "x", publish: "1" })).error).toMatch(/unverified licence/);
  });

  it("role management needs the service key and blocks removing your own admin role", async () => {
    db = fakeDb(); staff(["admin"]);
    expect((await run(actions.grantRole, { email: "a@example.com", role: "editor" })).error).toMatch(/SERVICE_ROLE/);
    expect((await run(actions.revokeRole, { user_id: "me", role: "admin" })).error).toMatch(/own admin/);
    serviceClient.mockReturnValue({ auth: { admin: { listUsers: async () => ({ data: { users: [{ id: "u2", email: "A@example.com" }] }, error: null }) } } });
    expect((await run(actions.grantRole, { email: "a@example.com", role: "reviewer" })).msg).toMatch(/now reviewer/);
    expect(op(db.calls.find((c) => c.table === "user_roles"), "upsert")![1]).toEqual({ user_id: "u2", role: "reviewer" });
  });
});

describe("registerAudio", () => {
  const base = { ref: "2.47", kind: "sanskrit", artist: "Reciter", license: "CC BY 4.0", storage_path: "verses/2.47/sanskrit-1700000000000.mp3", rights_confirmed: "yes" };
  it("requires the uploaded file to exist and a licence", async () => {
    db = fakeDb({ verses: verse(3) }, []); staff();
    expect((await actions.registerAudio(base)).message).toMatch(/not found in storage/);
    expect((await actions.registerAudio({ ...base, license: "" })).ok).toBe(false);
  });
  it("requires confirmation of ownership or permission", async () => {
    db = fakeDb({ verses: verse(3) }, ["sanskrit-1700000000000.mp3"]); staff();
    expect((await actions.registerAudio({ ...base, rights_confirmed: "" })).message).toMatch(/own this recording/);
  });
  it("registers a draft recording for the verse", async () => {
    db = fakeDb({ verses: verse(3) }, ["sanskrit-1700000000000.mp3"]); staff();
    const r = await actions.registerAudio({ ...base, duration_sec: "12.5" });
    expect(r).toEqual({ ok: true, message: expect.stringMatching(/reviewer/) });
    const ins = op(db.calls.find((c) => c.table === "audio_files"), "insert")![1] as Record<string, unknown>;
    expect(ins).toMatchObject({ origin: "human", verse_id: 3, kind: "sanskrit", artist: "Reciter", duration_sec: 12.5 });
    expect(ins).not.toHaveProperty("status");
  });
});

describe("published overlay", () => {
  it("maps verified rows to reader layers with attribution and audio URLs", async () => {
    vi.resetModules();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
    const pub = fakeDb({
      verses: verse(11),
      translations: (ops) => {
        expect(has(ops, "eq") && ops.some((o) => o[1] === "status" && o[2] === "verified")).toBe(true);
        const ed = (lang: string) => ({ id: `ed-${lang}`, title: `T ${lang}`, author: "A", lang, license: "CC BY-SA 4.0", license_status: "original" });
        return { data: [
          { kind: "translation", body: "Reviewed EN", translation_editions: ed("en") },
          { kind: "translation", body: "पुनरावलोकित", translation_editions: ed("mr") },
          { kind: "bhavartha", body: "भावार्थ", translation_editions: ed("mr") },
          { kind: "lesson", body: "Lesson", translation_editions: ed("en") },
        ] };
      },
      word_meanings: () => ({ data: [{ word_iast: "karmaṇi", meaning_en: "in action", meaning_mr: null }] }),
      audio_files: () => ({ data: [{ kind: "sanskrit", storage_path: "verses/2.47/sanskrit-1.mp3", artist: "R", license: "CC BY", duration_sec: "30" }] }),
    });
    vi.doMock("@supabase/supabase-js", () => ({ createClient: () => pub }));
    const { getPublishedOverlay } = await import("@/lib/content/published");
    const o = (await getPublishedOverlay("2.47"))!;
    expect(o.translation).toEqual({ en: "Reviewed EN", mr: "पुनरावलोकित" });
    expect(o.bhavarthMr).toBe("भावार्थ");
    expect(o.lesson).toEqual({ en: "Lesson" });
    expect(o.wordMeanings).toEqual([{ iast: "karmaṇi", en: "in action", mr: "" }]);
    expect(o.audio[0]).toMatchObject({ kind: "sanskrit", url: "https://cdn.example/audio/verses/2.47/sanskrit-1.mp3", durationSec: 30 });
    expect(o.attributions.map((a) => a.id)).toEqual(["ed-en", "ed-mr"]);
    delete process.env.NEXT_PUBLIC_SUPABASE_URL; delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });
});
