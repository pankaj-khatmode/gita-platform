"use client";
import { useEffect, useState } from "react";
import { useUserData, userActions } from "@/lib/user-store";

export function VerseActions({ refLabel, shareText }: { refLabel: string; shareText: string }) {
  const data = useUserData();
  const bm = data.bookmarks.find((b) => b.ref === refLabel);
  const savedNote = data.notes[refLabel]?.body ?? "";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [shared, setShared] = useState<string | null>(null);

  useEffect(() => { userActions.record(refLabel, "read"); }, [refLabel]);

  const share = async () => {
    const url = window.location.href.split("?")[0];
    try {
      if (navigator.share) { await navigator.share({ title: `Bhagavad Gītā ${refLabel}`, text: shareText, url }); return; }
      await navigator.clipboard.writeText(`${shareText}\n${url}`);
      setShared("Copied to clipboard");
    } catch { /* user cancelled */ }
  };

  const btn = "rounded-full border px-3 py-1.5 text-sm transition-colors";
  return (
    <div className="no-print">
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={!!bm} onClick={() => userActions.toggleBookmark(refLabel)}
          className={`${btn} ${bm ? "border-navy bg-navy text-cream" : "border-sand text-navy hover:bg-parchment"}`}>
          {bm ? "Bookmarked" : "Bookmark"}
        </button>
        <button type="button" aria-pressed={!!bm?.favourite} onClick={() => userActions.toggleFavourite(refLabel)}
          className={`${btn} ${bm?.favourite ? "border-lotus bg-lotus text-white" : "border-sand text-navy hover:bg-parchment"}`}>
          {bm?.favourite ? "♥ Favourite" : "♡ Favourite"}
        </button>
        <button type="button" onClick={() => { setDraft(savedNote); setEditing((e) => !e); }} className={`${btn} border-sand text-navy hover:bg-parchment`} aria-expanded={editing}>
          {savedNote ? "Edit note" : "Add note"}
        </button>
        <button type="button" onClick={share} className={`${btn} border-sand text-navy hover:bg-parchment`}>Share</button>
        {shared && <span role="status" className="self-center text-sm text-muted">{shared}</span>}
      </div>
      {savedNote && !editing && (
        <div className="mt-3 rounded-lg border border-sand bg-parchment/50 p-3 text-sm">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">My note (private)</p>
          <p className="whitespace-pre-wrap">{savedNote}</p>
        </div>
      )}
      {editing && (
        <form className="mt-3" onSubmit={(e) => { e.preventDefault(); userActions.setNote(refLabel, draft); setEditing(false); }}>
          <label htmlFor="note" className="mb-1 block text-sm font-medium text-navy">Private note for {refLabel}</label>
          <textarea id="note" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={10000} rows={4}
            className="w-full rounded-lg border border-sand bg-white p-2 text-sm" />
          <div className="mt-2 flex gap-2">
            <button type="submit" className="rounded-md bg-navy px-3 py-1.5 text-sm text-cream">Save note</button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-md px-3 py-1.5 text-sm text-navy">Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
