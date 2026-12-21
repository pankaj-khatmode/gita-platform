import type { Metadata } from "next";
import { Suspense } from "react";
import { getStaffContext, hasAnyRole } from "@/lib/supabase/session";
import { deleteAudio, setReviewStatus } from "../actions";
import { AudioUploader, Submit } from "../_client";
import { AdminLoading, Flash, PageTitle, Status, btnDanger, gate, when } from "../_ui";

export const metadata: Metadata = { title: "Audio", robots: { index: false } };

type Au = { id: number; kind: string; artist: string; license: string; storage_path: string; duration_sec: number | null; status: string; created_at: string; chapter: number | null; verses: { ref: string } | null };

async function Audio({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["editor", "reviewer"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const { data } = await ctx.db.from("audio_files").select("id, kind, artist, license, storage_path, duration_sec, status, created_at, chapter, verses(ref)").order("created_at", { ascending: false }).limit(200);
  const rows = (data ?? []) as unknown as Au[];
  const canEdit = hasAnyRole(ctx.roles, ["editor"]);
  const canReview = hasAnyRole(ctx.roles, ["reviewer"]);
  const url = (p: string) => ctx.db.storage.from("audio").getPublicUrl(p).data.publicUrl;
  return (
    <>
      <Flash searchParams={searchParams} />
      {canEdit && <AudioUploader />}
      <p className="mt-3 text-sm text-muted">Upload only recordings you made or have permission to publish. A reviewer must listen to each recording and check it matches the verse before it plays on the site.</p>
      <h2 className="mt-8 font-serif text-xl text-navy">Recordings ({rows.length})</h2>
      <ul className="mt-3 space-y-3">
        {rows.map((a) => {
          const ref = a.verses?.ref ?? "";
          return (
            <li key={a.id} className="rounded-xl border border-sand bg-white/80 p-4">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <strong className="text-navy">{ref || `Chapter ${a.chapter}`}</strong><span>{a.kind.replace("_", " ")}</span>
                <span>{a.artist}</span><span className="text-muted">{a.license}</span><Status status={a.status} />
                <span className="text-xs text-muted">{when(a.created_at)}{a.duration_sec ? ` · ${a.duration_sec}s` : ""}</span>
              </div>
              <audio controls preload="none" src={url(a.storage_path)} className="mt-2 w-full" />
              <div className="mt-2 flex gap-2">
                {canReview && (["verified", "rejected"] as const).filter((s) => s !== a.status).map((s) => (
                  <form key={s} action={setReviewStatus}>
                    <input type="hidden" name="table" value="audio_files" /><input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="status" value={s} /><input type="hidden" name="ref" value={ref} /><input type="hidden" name="back" value="/admin/audio" />
                    <Submit className={s === "verified" ? "rounded-md bg-emerald-700 px-3 py-1.5 text-sm text-white" : btnDanger}>{s === "verified" ? "Verify & publish" : "Reject"}</Submit>
                  </form>
                ))}
                {canEdit && (
                  <form action={deleteAudio}>
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="ref" value={ref} />
                    <Submit className={btnDanger} confirm="Delete this recording and its file?">Delete</Submit>
                  </form>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function AudioAdminPage(props: PageProps<"/admin/audio">) {
  return (
    <div>
      <PageTitle sub="Sanskrit, slow recitation, Marathi and English narration, and whole-chapter audio.">Audio</PageTitle>
      <Suspense fallback={<AdminLoading />}><Audio searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
