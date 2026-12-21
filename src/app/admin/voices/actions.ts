"use server";
/**
 * Voice audition actions (admin only). Every action re-checks the role here and runs as the signed-in admin, so the
 * RLS policies and triggers in 0003_voice_system.sql enforce the same rules again.
 */
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/supabase/session";
import { synthesizeWithProfile, type VoiceProfile } from "@/lib/audio/generate";
import { narrationHash, narrationText } from "@/lib/audio/narration";
import { getProvider } from "@/lib/audio/providers";
import { KIND_LANG, KIND_LABEL, ProviderError, type ModelInfo, type NarrationKind, type VoiceInfo } from "@/lib/audio/types";
import { candidateInput, decisionInput, normalizeSettings, sampleInput, settingsInput } from "@/lib/audio/voice-input";

const PATH = "/admin/voices";
const str = (fd: FormData, k: string) => (fd.get(k) == null ? undefined : String(fd.get(k)));
const fields = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));

function back(message: string, error = false, anchor = ""): never {
  redirect(`${PATH}?${error ? "error" : "msg"}=${encodeURIComponent(message)}${anchor ? `#${anchor}` : ""}`);
}
async function admin() {
  try { return await requireRole("admin"); } catch (e) { back((e as Error).message, true); }
}
const message = (e: unknown) => (e instanceof ProviderError || e instanceof Error ? e.message : String(e));

// ───────────── provider lookups (return data to the client component) ─────────────
export async function searchVoices(input: { provider: string; source: "account" | "library"; lang: "mr" | "en"; search?: string; gender?: "male" | "female" }):
  Promise<{ ok: true; voices: VoiceInfo[] } | { ok: false; message: string }> {
  try {
    await requireRole("admin");
    const p = getProvider(input.provider);
    const voices = await p.listVoices({ source: input.source, lang: input.lang, gender: input.gender, search: input.search?.slice(0, 80) || undefined });
    return { ok: true, voices };
  } catch (e) {
    return { ok: false, message: message(e) };
  }
}

export async function listModels(provider: string): Promise<{ ok: true; models: ModelInfo[] } | { ok: false; message: string }> {
  try {
    await requireRole("admin");
    return { ok: true, models: (await getProvider(provider).listModels()).filter((m) => m.canTts) };
  } catch (e) {
    return { ok: false, message: message(e) };
  }
}

// ───────────── candidates ─────────────
export async function addCandidate(fd: FormData) {
  const { db } = await admin();
  const parsed = candidateInput.safeParse(fields(fd));
  if (!parsed.success) back(parsed.error.issues[0]?.message ?? "Invalid voice.", true);
  const settings = settingsInput.parse({});
  const { error } = await db.from("voice_profiles").insert({ ...parsed.data, settings });
  if (error) back(error.code === "23505" ? "This voice and model is already a candidate." : error.message, true);
  back(`Added ${parsed.data.voice_name} as a ${parsed.data.lang === "mr" ? "Marathi" : "English"} candidate. Generate a 2.47 sample to listen.`, false, parsed.data.lang);
}

export async function updateCandidate(fd: FormData) {
  const { db } = await admin();
  const id = Number(str(fd, "profile_id"));
  const settings = settingsInput.safeParse({ ...fields(fd), speakerBoost: str(fd, "speakerBoost") ?? "" });
  if (!settings.success || !id) back("Invalid settings.", true);
  const model = str(fd, "model_id")?.trim();
  const { data: p } = await db.from("voice_profiles").select("status").eq("id", id).maybeSingle();
  if (!p) back("Voice not found.", true);
  if (p.status === "approved") back("An approved voice is locked. Move it back to candidate first; existing recordings keep their voice.", true);
  const { error } = await db.from("voice_profiles").update({ settings: settings.data, ...(model ? { model_id: model } : {}) }).eq("id", id);
  if (error) back(error.message, true);
  back("Settings saved. Generate new samples to hear the change.");
}

export async function deleteCandidate(fd: FormData) {
  const { db } = await admin();
  const id = Number(str(fd, "profile_id"));
  const { data: p } = await db.from("voice_profiles").select("status").eq("id", id).maybeSingle();
  if (!p) back("Voice not found.", true);
  if (p.status === "approved") back("An approved voice cannot be deleted.", true);
  const { data: samples } = await db.from("voice_samples").select("storage_path").eq("profile_id", id);
  const { error } = await db.from("voice_profiles").delete().eq("id", id);
  if (error) back(error.message.includes("foreign key") ? "Recordings on the site use this voice; reject it instead of deleting." : error.message, true);
  const paths = (samples ?? []).map((s: { storage_path: string }) => s.storage_path);
  if (paths.length) await db.storage.from("voice-auditions").remove(paths);
  back("Candidate removed.");
}

// ───────────── samples ─────────────
export async function generateSample(fd: FormData) {
  const { db } = await admin();
  const parsed = sampleInput.safeParse(fields(fd));
  if (!parsed.success) back("Invalid sample request.", true);
  const { profile_id, ref } = parsed.data;
  const kind = parsed.data.kind as NarrationKind;
  const { data: row } = await db.from("voice_profiles").select("*").eq("id", profile_id).maybeSingle();
  if (!row) back("Voice not found.", true);
  const profile = { ...row, settings: normalizeSettings(row.settings) } as VoiceProfile;
  if (KIND_LANG[kind] !== profile.lang) back("That text is in another language than this voice.", true);
  const text = narrationText(ref, kind);
  if (!text) back(`Verse ${ref} has no ${KIND_LABEL[kind]} to narrate.`, true);

  const hash = narrationHash({ text, provider: profile.provider, voiceId: profile.voice_id, modelId: profile.model_id, settings: profile.settings });
  const { data: existing } = await db.from("voice_samples").select("id").eq("profile_id", profile.id).eq("ref", ref).eq("kind", kind).eq("text_hash", hash).maybeSingle();
  if (existing) back("This sample already exists with these settings — nothing was generated.", false, `voice-${profile.id}`);

  let result;
  try {
    result = await synthesizeWithProfile(getProvider(profile.provider), profile, text, async (voiceId) => {
      await db.from("voice_profiles").update({ voice_id: voiceId }).eq("id", profile.id);
      profile.voice_id = voiceId;
    });
  } catch (e) {
    back(`${profile.voice_name}: ${message(e)}`, true, `voice-${profile.id}`);
  }
  const finalHash = narrationHash({ text, provider: profile.provider, voiceId: profile.voice_id, modelId: profile.model_id, settings: profile.settings });
  const path = `${profile.lang}/${profile.id}/${ref}-${kind}-${finalHash.slice(0, 12)}.${result.ext}`;
  const up = await db.storage.from("voice-auditions").upload(path, result.audio, { contentType: result.mime, upsert: true });
  if (up.error) back(up.error.message, true);
  const { error } = await db.from("voice_samples").insert({ profile_id: profile.id, ref, kind, text_hash: finalHash, storage_path: path, characters: result.characters });
  if (error) back(error.message, true);
  back(`Generated ${KIND_LABEL[kind]} for ${profile.voice_name} (${result.characters} characters).`, false, `voice-${profile.id}`);
}

// ───────────── approval ─────────────
export async function decideVoice(fd: FormData) {
  const { db } = await admin();
  const parsed = decisionInput.safeParse(fields(fd));
  if (!parsed.success) back("Invalid decision.", true);
  const d = parsed.data;
  const { data: p } = await db.from("voice_profiles").select("id, lang, voice_name, status").eq("id", d.profile_id).maybeSingle();
  if (!p) back("Voice not found.", true);
  if (d.decision === "approved") {
    if (!d.commercial_rights) back("Confirm that your provider plan grants commercial use of the generated audio before approving.", true, `voice-${p.id}`);
    const { count } = await db.from("voice_samples").select("id", { count: "exact", head: true }).eq("profile_id", p.id);
    if (!count) back("Listen to at least one sample before approving this voice.", true, `voice-${p.id}`);
    const { data: current } = await db.from("voice_profiles").select("id, voice_name").eq("lang", p.lang).eq("status", "approved").neq("id", p.id).maybeSingle();
    if (current) {
      if (!d.replace_approved) back(`${current.voice_name} is already the approved voice. Tick "replace the approved voice" to switch.`, true, `voice-${p.id}`);
      const { error } = await db.from("voice_profiles").update({ status: "candidate" }).eq("id", current.id);
      if (error) back(error.message, true);
    }
  }
  const { error } = await db.from("voice_profiles").update({
    status: d.decision, notes: d.notes || null, ...(d.decision === "approved" ? { commercial_rights_confirmed: true } : {}),
  }).eq("id", p.id);
  if (error) back(error.message, true);
  back(d.decision === "approved"
    ? `${p.voice_name} is now the approved ${p.lang === "mr" ? "Marathi" : "English"} voice. Bulk generation stays off until you start a pilot batch.`
    : `${p.voice_name}: ${d.decision}.`, false, `voice-${p.id}`);
}
