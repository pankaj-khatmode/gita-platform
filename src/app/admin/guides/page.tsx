import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { baseGuides } from "@/lib/content/guides";
import { getStaffContext } from "@/lib/supabase/session";
import { deleteGuide, saveGuide } from "../actions";
import { Submit } from "../_client";
import { AdminLoading, Flash, PageTitle, btnDanger, gate, input, when } from "../_ui";

export const metadata: Metadata = { title: "Topics & lessons", robots: { index: false } };

type Row = { slug: string; data: { titleEn?: string }; is_published: boolean; updated_at: string };
const KINDS = { life: "Everyday-life lessons", topic: "Topics" } as const;

const TEMPLATE = {
  life: { slug: "new-situation", icon: "🪷", titleEn: "", titleMr: "", promptEn: "", promptMr: "", verses: [{ ref: "2.47", check: "karmaṇyevādhikāraste" }], reflectionEn: "", reflectionMr: "", practiceEn: "", practiceMr: "" },
  topic: { slug: "new-topic", titleEn: "", titleMr: "", descriptionEn: "", descriptionMr: "", keywords: [], verses: [{ ref: "2.47", check: "karmaṇyevādhikāraste" }] },
};

async function Guides({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin", "editor"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const sp = await searchParams;
  const kind = sp.kind === "topic" ? "topic" : "life";
  const slug = typeof sp.slug === "string" ? sp.slug : "";
  const isAdmin = ctx.roles.includes("admin");
  const { data } = await ctx.db.from("content_guides").select("slug, data, is_published, updated_at").eq("kind", kind).order("slug");
  const rows = new Map(((data ?? []) as Row[]).map((r) => [r.slug, r]));
  const base = baseGuides[kind] as { slug: string; titleEn: string }[];
  const slugs = [...new Set([...base.map((b) => b.slug), ...rows.keys()])];
  const db = rows.get(slug);
  const current = slug === "new" ? TEMPLATE[kind] : db?.data ?? base.find((b) => b.slug === slug);
  return (
    <>
      <Flash searchParams={searchParams} />
      <nav className="flex gap-2" aria-label="Guide type">
        {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => (
          <Link key={k} href={`/admin/guides?kind=${k}`} aria-current={k === kind ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${k === kind ? "border-navy bg-navy text-cream" : "border-sand text-navy"}`}>{KINDS[k]}</Link>
        ))}
      </nav>
      <div className="mt-6 grid gap-6 md:grid-cols-[16rem_1fr]">
        <ul className="grid content-start gap-1 text-sm">
          {slugs.map((s) => {
            const r = rows.get(s);
            const title = (r?.data.titleEn ?? base.find((b) => b.slug === s)?.titleEn) || s;
            return (
              <li key={s}>
                <Link href={`/admin/guides?kind=${kind}&slug=${s}`} className={`block rounded-md px-2 py-1 hover:bg-parchment ${s === slug ? "bg-parchment font-medium" : ""}`}>
                  {title}
                  <span className="block text-xs text-muted">{r ? (r.is_published ? "database · published" : "database · draft") : "repository"}</span>
                </Link>
              </li>
            );
          })}
          <li><Link href={`/admin/guides?kind=${kind}&slug=new`} className="mt-2 block rounded-md border border-dashed border-sand px-2 py-1 text-navy">+ New</Link></li>
        </ul>
        <div>
          {current ? (
            <form action={saveGuide} className="grid gap-3 rounded-xl border border-sand bg-white/80 p-4">
              <input type="hidden" name="kind" value={kind} />
              <input type="hidden" name="slug" value={slug} />
              {db && <p className="text-xs text-muted">Last saved {when(db.updated_at)} · {db.is_published ? "published" : "not published"}</p>}
              <label className="text-sm font-medium text-navy">Content (JSON)
                <textarea name="json" rows={24} spellCheck={false} defaultValue={JSON.stringify(current, null, 2)} className={`${input} font-mono text-xs`} />
              </label>
              <p className="text-xs text-muted">
                Every verse needs a <code>check</code>: a few letters of that verse&apos;s IAST (e.g. <code>karmaṇyevādhikāraste</code> for 2.47). Saving fails if the phrase is not in
                the verse, which catches wrong references. Reflections and practices must be original text, not copied from a published commentary.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                {isAdmin && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publish" defaultChecked={db?.is_published} /> Publish (visible to readers)</label>}
                <Submit>Save</Submit>
              </div>
            </form>
          ) : <p className="text-muted">Choose an item on the left, or create a new one.</p>}
          {db && isAdmin && (
            <form action={deleteGuide} className="mt-3">
              <input type="hidden" name="kind" value={kind} /><input type="hidden" name="slug" value={slug} />
              <Submit className={btnDanger}>Remove database version</Submit>
            </form>
          )}
        </div>
      </div>
    </>
  );
}

export default function GuidesAdminPage(props: PageProps<"/admin/guides">) {
  return (
    <div>
      <PageTitle sub="Edit the everyday-life lessons and topics. A saved item overrides the repository version with the same slug; editors save drafts, an admin publishes.">Topics &amp; lessons</PageTitle>
      <Suspense fallback={<AdminLoading />}><Guides searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
