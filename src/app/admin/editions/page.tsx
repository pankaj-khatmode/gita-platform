import type { Metadata } from "next";
import { Suspense } from "react";
import { getStaffContext } from "@/lib/supabase/session";
import { createEdition, setEditionPublished } from "../actions";
import { Submit } from "../_client";
import { AdminLoading, Flash, PageTitle, btnGhost, gate, input } from "../_ui";

export const metadata: Metadata = { title: "Editions", robots: { index: false } };

type Ed = { id: string; title: string; author: string; lang: string; license: string; license_status: string; is_published: boolean; content_sources: { url: string | null } | null };

async function Editions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const { data } = await ctx.db.from("translation_editions").select("id, title, author, lang, license, license_status, is_published, content_sources(url)").order("id");
  const eds = (data ?? []) as unknown as Ed[];
  return (
    <>
      <Flash searchParams={searchParams} />
      <p className="mb-4 rounded-md bg-parchment/60 p-3 text-sm">Only add a third-party translation if it is public domain or you hold written permission. Record the licence exactly; an edition marked “unverified” cannot be published.</p>
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b border-sand"><th className="py-2">ID</th><th>Title / author</th><th>Lang</th><th>Licence</th><th>Published</th><th /></tr></thead>
        <tbody>
          {eds.map((e) => (
            <tr key={e.id} className="border-b border-sand/60 align-top">
              <td className="py-2 pr-2 font-mono text-xs">{e.id}</td>
              <td className="pr-2">{e.title}<p className="text-xs text-muted">{e.author}</p>{e.content_sources?.url && <a className="text-xs underline" href={e.content_sources.url}>source</a>}</td>
              <td>{e.lang}</td>
              <td className="pr-2">{e.license_status}<p className="text-xs text-muted">{e.license}</p></td>
              <td>{e.is_published ? "yes" : "no"}</td>
              <td>
                <form action={setEditionPublished}>
                  <input type="hidden" name="id" value={e.id} /><input type="hidden" name="publish" value={e.is_published ? "0" : "1"} />
                  <Submit className={btnGhost}>{e.is_published ? "Unpublish" : "Publish"}</Submit>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={createEdition} className="mt-8 grid gap-3 rounded-xl border border-sand bg-white/80 p-5 sm:grid-cols-2">
        <h2 className="font-serif text-lg text-navy sm:col-span-2">New edition</h2>
        <label className="text-sm font-medium text-navy">ID<input name="id" required placeholder="my-translation-mr" className={input} /></label>
        <label className="text-sm font-medium text-navy">Language<select name="lang" className={input}><option value="en">English</option><option value="mr">Marathi</option></select></label>
        <label className="text-sm font-medium text-navy">Title<input name="title" required className={input} /></label>
        <label className="text-sm font-medium text-navy">Translator / author<input name="author" required className={input} /></label>
        <label className="text-sm font-medium text-navy">Licence status
          <select name="license_status" className={input}>
            <option value="original">Original work (ours)</option><option value="public_domain">Public domain</option>
            <option value="licensed">Licensed with permission</option><option value="unverified">Unverified (cannot publish)</option>
          </select>
        </label>
        <label className="text-sm font-medium text-navy">Licence / permission details<input name="license" required className={input} /></label>
        <label className="text-sm font-medium text-navy sm:col-span-2">Source URL (optional)<input name="source_url" type="url" className={input} /></label>
        <div><Submit>Create edition</Submit></div>
      </form>
    </>
  );
}

export default function EditionsAdminPage(props: PageProps<"/admin/editions">) {
  return (
    <div>
      <PageTitle sub="Each translation belongs to an edition that records who wrote it and under what licence.">Editions & sources</PageTitle>
      <Suspense fallback={<AdminLoading />}><Editions searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
