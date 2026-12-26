"use server";
/**
 * Admin mutations. Every action re-checks the user's role here AND runs as that user, so Postgres RLS and the
 * review triggers (supabase/migrations/0002_review_workflow.sql) enforce the same rules a second time.
 */
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, type Role } from "@/lib/supabase/session";
import { serviceClient } from "@/lib/supabase/server";
import {
  REVIEW, audioInput, dayInput, editionInput, firstIssue, parseWordMeanings, questionInput, quizInput, roleInput, scriptIssue, translationInput, verseRef,
} from "@/lib/admin/validation";
import { triageInput } from "@/lib/feedback";
import { validateGuide } from "@/lib/content/guides";
import { aiSettingsSchema } from "@/lib/ai/settings";

type Db = Awaited<ReturnType<typeof requireRole>>["db"];
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");

function back(path: string, message: string, error = false): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${error ? "error" : "msg"}=${encodeURIComponent(message)}`);
}

async function guard(path: string, ...roles: Role[]) {
  try {
    return await requireRole(...roles);
  } catch (e) {
    back(path, (e as Error).message, true);
  }
}

async function verseId(db: Db, ref: string): Promise<number | null> {
  const [c, v] = ref.split(".").map(Number);
  const { data } = await db.from("verses").select("id").eq("chapter", c).eq("verse", v).maybeSingle();
  return data?.id ?? null;
}

const versePath = (ref: string) => `/admin/verses?ref=${encodeURIComponent(ref)}`;
const missingSeed = "This verse is not in the database yet. Run the seed (supabase/seed.sql) first.";

// ───────────── translations, bhāvārtha, explanations, lessons ─────────────
export async function saveTranslation(fd: FormData) {
  const ref = str(fd, "ref");
  const path = versePath(ref);
  const { db } = await guard(path, "editor");
  const parsed = translationInput.safeParse({ ref, edition_id: str(fd, "edition_id"), kind: str(fd, "kind"), body: str(fd, "body") });
  if (!parsed.success) back(path, firstIssue(parsed.error), true);
  const { data: edition } = await db.from("translation_editions").select("lang").eq("id", parsed.data.edition_id).maybeSingle();
  if (!edition) back(path, "Unknown edition.", true);
  const issue = scriptIssue(parsed.data.body, edition.lang);
  if (issue) back(path, issue, true);
  const id = await verseId(db, ref);
  if (!id) back(path, missingSeed, true);
  const { error } = await db.from("translations").upsert(
    { verse_id: id, edition_id: parsed.data.edition_id, kind: parsed.data.kind, body: parsed.data.body },
    { onConflict: "verse_id,edition_id,kind" },
  );
  if (error) back(path, error.message, true);
  updateTag(`verse-${ref}`);
  back(path, "Saved as a draft. A reviewer must verify it before it appears on the site.");
}

export async function saveWordMeanings(fd: FormData) {
  const ref = str(fd, "ref");
  const path = versePath(ref);
  const { db } = await guard(path, "editor");
  if (!verseRef.safeParse(ref).success) back(path, "Unknown verse.", true);
  const edition = str(fd, "edition_id");
  const { rows, errors } = parseWordMeanings(str(fd, "words"), ref);
  if (errors.length) back(path, errors[0], true);
  const id = await verseId(db, ref);
  if (!id) back(path, missingSeed, true);
  if (rows.length) {
    const { error } = await db.from("word_meanings").upsert(
      rows.map((r, position) => ({ verse_id: id, edition_id: edition, position, word_iast: r.iast, meaning_en: r.en || null, meaning_mr: r.mr || null })),
      { onConflict: "verse_id,edition_id,position" },
    );
    if (error) back(path, error.message, true);
  }
  const { error: delError } = await db.from("word_meanings").delete().eq("verse_id", id).eq("edition_id", edition).gte("position", rows.length);
  if (delError) back(path, delError.message, true);
  updateTag(`verse-${ref}`);
  back(path, `Saved ${rows.length} word meanings. Changed rows await review.`);
}

const REVIEWABLE = { translations: "translations", word_meanings: "word_meanings", audio_files: "audio_files" } as const;

/** Verify / reject / reopen one row, or every word meaning of a verse+edition at once. */
export async function setReviewStatus(fd: FormData) {
  const path = str(fd, "back") || "/admin/review";
  const { db } = await guard(path, "reviewer");
  const table = REVIEWABLE[str(fd, "table") as keyof typeof REVIEWABLE];
  const status = str(fd, "status") as (typeof REVIEW)[number];
  if (!table || !REVIEW.includes(status)) back(path, "Invalid request.", true);
  let q = db.from(table).update({ status });
  if (fd.get("id")) q = q.eq("id", Number(fd.get("id")));
  else if (table === "word_meanings" && fd.get("verse_id") && fd.get("edition_id")) q = q.eq("verse_id", Number(fd.get("verse_id"))).eq("edition_id", str(fd, "edition_id"));
  else back(path, "Invalid request.", true);
  const { data, error } = await q.select("id");
  if (error) back(path, error.message, true);
  if (!data?.length) back(path, "Nothing was changed (you may not have permission).", true);
  const ref = str(fd, "ref");
  if (ref) updateTag(`verse-${ref}`);
  updateTag("published");
  back(path, status === "verified" ? "Verified — now published on the site." : status === "rejected" ? "Rejected." : "Returned to draft.");
}

export async function deleteContent(fd: FormData) {
  const path = str(fd, "back") || "/admin";
  const { db } = await guard(path, "editor");
  const table = str(fd, "table");
  let error;
  if (table === "translations") ({ error } = await db.from("translations").delete().eq("id", Number(fd.get("id"))));
  else if (table === "word_meanings") ({ error } = await db.from("word_meanings").delete().eq("verse_id", Number(fd.get("verse_id"))).eq("edition_id", str(fd, "edition_id")));
  else back(path, "Invalid request.", true);
  if (error) back(path, error.message, true);
  const ref = str(fd, "ref");
  if (ref) updateTag(`verse-${ref}`);
  back(path, "Deleted.");
}

// ───────────── chapter summaries ─────────────
export async function saveChapterSummary(fd: FormData) {
  const n = Number(fd.get("chapter"));
  const path = `/admin/chapters#ch-${n}`;
  const { db } = await guard("/admin/chapters", "editor");
  const en = str(fd, "summary_en").trim();
  const mr = str(fd, "summary_mr").trim();
  if (!(n >= 1 && n <= 18)) back("/admin/chapters", "Invalid chapter.", true);
  if (en.length < 20 || mr.length < 20) back("/admin/chapters", "Both summaries need at least 20 characters.", true);
  if (scriptIssue(mr, "mr") || scriptIssue(en, "en")) back("/admin/chapters", scriptIssue(mr, "mr") ?? scriptIssue(en, "en")!, true);
  const { data, error } = await db.from("chapters").update({ summary_en: en, summary_mr: mr }).eq("number", n).select("number");
  if (error) back("/admin/chapters", error.message, true);
  if (!data?.length) back("/admin/chapters", missingSeed, true);
  updateTag(`chapter-${n}`);
  back(path.replace("#", "?saved=1#"), `Chapter ${n} summary saved as a draft.`);
}

export async function setChapterStatus(fd: FormData) {
  const n = Number(fd.get("chapter"));
  const { db } = await guard("/admin/chapters", "reviewer");
  const status = str(fd, "status");
  if (!REVIEW.includes(status as (typeof REVIEW)[number])) back("/admin/chapters", "Invalid status.", true);
  const { error } = await db.from("chapters").update({ summary_status: status }).eq("number", n);
  if (error) back("/admin/chapters", error.message, true);
  updateTag(`chapter-${n}`);
  back("/admin/chapters", `Chapter ${n} summary: ${status.replaceAll("_", " ")}.`);
}

// ───────────── audio ─────────────
/** Called from the uploader after the browser has uploaded the file to Storage with the user's session. */
export async function registerAudio(input: Record<string, string>): Promise<{ ok: boolean; message: string }> {
  try {
    const { db } = await requireRole("editor");
    const parsed = audioInput.safeParse(input);
    if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
    const a = parsed.data;
    const dir = a.storage_path.slice(0, a.storage_path.lastIndexOf("/"));
    const name = a.storage_path.slice(dir.length + 1);
    const { data: listing } = await db.storage.from("audio").list(dir, { search: name });
    if (!listing?.some((f) => f.name === name)) return { ok: false, message: "The uploaded file was not found in storage." };
    const row: Record<string, unknown> = { origin: "human", kind: a.kind, storage_path: a.storage_path, artist: a.artist, license: a.license, duration_sec: a.duration_sec ?? null };
    if (a.kind === "chapter") row.chapter = a.chapter;
    else {
      const id = await verseId(db, a.ref);
      if (!id) return { ok: false, message: missingSeed };
      row.verse_id = id;
    }
    const { error } = await db.from("audio_files").insert(row);
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: "Uploaded. A reviewer must listen and verify it before it is played on the site." };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export async function deleteAudio(fd: FormData) {
  const { db } = await guard("/admin/audio", "editor");
  const id = Number(fd.get("id"));
  const { data: row } = await db.from("audio_files").select("storage_path").eq("id", id).maybeSingle();
  if (!row) back("/admin/audio", "Recording not found.", true);
  const { error } = await db.from("audio_files").delete().eq("id", id);
  if (error) back("/admin/audio", error.message, true);
  await db.storage.from("audio").remove([row.storage_path]);
  const ref = str(fd, "ref");
  if (ref) updateTag(`verse-${ref}`);
  back("/admin/audio", "Recording deleted.");
}

// ───────────── daily shloka ─────────────
export async function setDailyOverride(fd: FormData) {
  const { db, userId } = await guard("/admin/daily", "admin");
  const parsed = dayInput.safeParse({ day: str(fd, "day"), ref: str(fd, "ref") });
  if (!parsed.success) back("/admin/daily", firstIssue(parsed.error), true);
  const id = await verseId(db, parsed.data.ref);
  if (!id) back("/admin/daily", missingSeed, true);
  const { error } = await db.from("daily_shlokas").upsert({ day: parsed.data.day, verse_id: id, chosen_by: userId });
  if (error) back("/admin/daily", error.message, true);
  updateTag("daily");
  back("/admin/daily", `${parsed.data.day} will show ${parsed.data.ref}.`);
}

export async function clearDailyOverride(fd: FormData) {
  const { db } = await guard("/admin/daily", "admin");
  const { error } = await db.from("daily_shlokas").delete().eq("day", str(fd, "day"));
  if (error) back("/admin/daily", error.message, true);
  updateTag("daily");
  back("/admin/daily", "Override removed; the scheduled verse will be shown.");
}

// ───────────── editions ─────────────
export async function createEdition(fd: FormData) {
  const { db } = await guard("/admin/editions", "admin");
  const parsed = editionInput.safeParse(Object.fromEntries(fd));
  if (!parsed.success) back("/admin/editions", firstIssue(parsed.error), true);
  const e = parsed.data;
  let sourceId: string | null = null;
  if (e.source_url) {
    const svc = serviceClient();
    if (!svc) back("/admin/editions", "Recording a source needs SUPABASE_SERVICE_ROLE_KEY on the server.", true);
    sourceId = `src-${e.id}`;
    const { error } = await svc.from("content_sources").upsert({ id: sourceId, name: e.title, url: e.source_url, license: e.license, license_status: e.license_status });
    if (error) back("/admin/editions", error.message, true);
  }
  const { error } = await db.from("translation_editions").insert({ id: e.id, title: e.title, author: e.author, lang: e.lang, license: e.license, license_status: e.license_status, source_id: sourceId });
  if (error) back("/admin/editions", error.message, true);
  back("/admin/editions", `Edition ${e.id} created (unpublished).`);
}

export async function setEditionPublished(fd: FormData) {
  const { db } = await guard("/admin/editions", "admin");
  const publish = str(fd, "publish") === "1";
  const { error } = await db.from("translation_editions").update({ is_published: publish }).eq("id", str(fd, "id"));
  if (error) back("/admin/editions", error.message.includes("publish_requires_license") ? "An edition with an unverified licence cannot be published." : error.message, true);
  updateTag("published");
  back("/admin/editions", publish ? "Edition published — its verified rows now appear on the site (pages refresh within the hour)." : "Edition unpublished.");
}

// ───────────── quizzes ─────────────
export async function createQuiz(fd: FormData) {
  const { db } = await guard("/admin/quizzes", "admin");
  const parsed = quizInput.safeParse(Object.fromEntries(fd));
  if (!parsed.success) back("/admin/quizzes", firstIssue(parsed.error), true);
  const { data, error } = await db.from("quizzes").insert({ title: parsed.data.title, level: parsed.data.level, chapter: parsed.data.chapter || null }).select("id").single();
  if (error) back("/admin/quizzes", error.message, true);
  back(`/admin/quizzes?id=${data.id}`, "Quiz created. Add questions, then publish.");
}

export async function addQuestion(fd: FormData) {
  const quizId = Number(fd.get("quiz_id"));
  const path = `/admin/quizzes?id=${quizId}`;
  const { db } = await guard(path, "admin");
  const options = [0, 1, 2, 3, 4, 5].map((i) => str(fd, `option_${i}`).trim()).filter(Boolean);
  const parsed = questionInput.safeParse({ ...Object.fromEntries(fd), options });
  if (!parsed.success) back(path, firstIssue(parsed.error), true);
  const q = parsed.data;
  const vid = q.ref ? await verseId(db, q.ref) : null;
  const { error } = await db.from("quiz_questions").insert({
    quiz_id: q.quiz_id, kind: "mcq", prompt: { en: q.prompt_en, mr: q.prompt_mr }, options: q.options,
    answer_index: q.answer_index, explanation: q.explanation || null, verse_id: vid,
  });
  if (error) back(path, error.message, true);
  updateTag("quizzes");
  back(path, "Question added.");
}

export async function deleteQuestion(fd: FormData) {
  const path = `/admin/quizzes?id=${Number(fd.get("quiz_id"))}`;
  const { db } = await guard(path, "admin");
  const { error } = await db.from("quiz_questions").delete().eq("id", Number(fd.get("id")));
  if (error) back(path, error.message, true);
  updateTag("quizzes");
  back(path, "Question deleted.");
}

export async function setQuizPublished(fd: FormData) {
  const id = Number(fd.get("id"));
  const path = `/admin/quizzes?id=${id}`;
  const { db } = await guard(path, "admin");
  const publish = str(fd, "publish") === "1";
  if (publish) {
    const { count } = await db.from("quiz_questions").select("id", { count: "exact", head: true }).eq("quiz_id", id);
    if (!count || count < 3) back(path, "Add at least 3 questions before publishing.", true);
  }
  const { error } = await db.from("quizzes").update({ is_published: publish }).eq("id", id);
  if (error) back(path, error.message, true);
  updateTag("quizzes");
  back(path, publish ? "Published on the Learn page." : "Unpublished.");
}

// ───────────── users & roles ─────────────
export async function grantRole(fd: FormData) {
  const { db } = await guard("/admin/users", "admin");
  const parsed = roleInput.safeParse({ email: str(fd, "email").trim().toLowerCase(), role: str(fd, "role") });
  if (!parsed.success) back("/admin/users", firstIssue(parsed.error), true);
  const svc = serviceClient();
  if (!svc) back("/admin/users", "Role management needs SUPABASE_SERVICE_ROLE_KEY on the server (to look up accounts by email).", true);
  const { data, error: listError } = await svc.auth.admin.listUsers({ perPage: 1000 });
  if (listError) back("/admin/users", listError.message, true);
  const user = data.users.find((u) => u.email?.toLowerCase() === parsed.data.email);
  if (!user) back("/admin/users", "No account with that email. Ask the person to sign in once first.", true);
  const { error } = await db.from("user_roles").upsert({ user_id: user.id, role: parsed.data.role });
  if (error) back("/admin/users", error.message, true);
  back("/admin/users", `${parsed.data.email} is now ${parsed.data.role}.`);
}

export async function revokeRole(fd: FormData) {
  const { db, userId } = await guard("/admin/users", "admin");
  const target = str(fd, "user_id");
  const role = str(fd, "role");
  if (target === userId && role === "admin") back("/admin/users", "You cannot remove your own admin role (ask another admin).", true);
  const { error } = await db.from("user_roles").delete().eq("user_id", target).eq("role", role);
  if (error) back("/admin/users", error.message, true);
  back("/admin/users", "Role removed.");
}

// ───────────── reader feedback ─────────────
export async function triageFeedback(fd: FormData) {
  const status = str(fd, "filter") || "new";
  const path = `/admin/feedback?status=${encodeURIComponent(status)}`;
  const { db } = await guard(path, "editor");
  const parsed = triageInput.safeParse({ id: str(fd, "id"), status: str(fd, "status"), admin_note: str(fd, "admin_note") });
  if (!parsed.success) back(path, firstIssue(parsed.error), true);
  const { error } = await db.from("feedback").update({ status: parsed.data.status, admin_note: parsed.data.admin_note || null }).eq("id", parsed.data.id);
  if (error) back(path, error.message, true);
  back(path, `Report marked “${parsed.data.status.replace("_", " ")}”.`);
}

// ───────────── topics & everyday-life lessons ─────────────
export async function saveGuide(fd: FormData) {
  const kind = str(fd, "kind") === "topic" ? "topic" : "life";
  const slugIn = str(fd, "slug");
  const path = `/admin/guides?kind=${kind}${slugIn ? `&slug=${encodeURIComponent(slugIn)}` : ""}`;
  const { db, roles } = await guard(path, "editor");
  let data: unknown;
  try { data = JSON.parse(str(fd, "json")); } catch (e) { back(path, `Not valid JSON: ${(e as Error).message}`, true); }
  const v = kind === "life" ? validateGuide("life", data) : validateGuide("topic", data);
  if (!v.ok) back(path, v.error, true);
  const publish = str(fd, "publish") === "on" && roles.includes("admin");
  const { error } = await db.from("content_guides").upsert(
    { kind, slug: v.value.slug, data: v.value, is_published: publish },
    { onConflict: "kind,slug" },
  );
  if (error) back(path, error.message, true);
  updateTag("guides");
  back(`/admin/guides?kind=${kind}&slug=${v.value.slug}`, publish ? "Saved and published." : "Saved as an unpublished draft. An admin must publish it before readers see it.");
}

export async function deleteGuide(fd: FormData) {
  const kind = str(fd, "kind") === "topic" ? "topic" : "life";
  const path = `/admin/guides?kind=${kind}`;
  const { db } = await guard(path, "admin");
  const { error } = await db.from("content_guides").delete().eq("kind", kind).eq("slug", str(fd, "slug"));
  if (error) back(path, error.message, true);
  updateTag("guides");
  back(path, "Database version removed; the repository version (if any) is shown again.");
}

// ───────────── AI assistant configuration (admin only) ─────────────
export async function saveAiSettings(fd: FormData) {
  const path = "/admin/ai";
  const { db, userId } = await guard(path, "admin");
  const parsed = aiSettingsSchema.safeParse({
    enabled: fd.get("enabled") === "on",
    model: str(fd, "model"),
    effort: str(fd, "effort"),
    length: str(fd, "length"),
    maxTokens: Number(str(fd, "maxTokens")),
    dailyLimit: Number(str(fd, "dailyLimit")),
    perVisitorHourly: Number(str(fd, "perVisitorHourly")),
  });
  if (!parsed.success) back(path, firstIssue(parsed.error), true);
  const { error } = await db.from("app_settings").upsert({ key: "ai", value: parsed.data, updated_by: userId, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) back(path, error.message, true);
  updateTag("ai-settings");
  back(path, "AI settings saved. New questions use them within a minute.");
}
