import Link from "next/link";
import { Divider } from "@/components/ui/Motifs";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-sand bg-parchment/60">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <Divider className="mb-8" />
        <div className="grid gap-8 text-sm text-muted md:grid-cols-3">
          <div>
            <p className="font-serif text-base text-navy">Bhagavad Gītā study platform</p>
            <p lang="mr" className="mt-1">श्रीमद्भगवद्गीता — अभ्यास व्यासपीठ</p>
            <p className="mt-3">Sanskrit text: 700-verse vulgate, from a public-domain dataset with pinned checksums. Transliteration generated (IAST).</p>
          </div>
          <div>
            <p className="font-semibold text-navy">Sources &amp; integrity</p>
            <ul className="mt-2 space-y-1">
              <li><Link className="underline-offset-2 hover:underline" href="/about#sources">Sources and licences</Link></li>
              <li><Link className="underline-offset-2 hover:underline" href="/about#translations">Translation policy</Link></li>
              <li><Link className="underline-offset-2 hover:underline" href="/about#ai">How the AI assistant works</Link></li>
              <li><Link className="underline-offset-2 hover:underline" href="/feedback">Report a problem · अभिप्राय</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-navy">Acknowledgements</p>
            <p className="mt-2">With gratitude to the teachers, scholars and reciters who have preserved the Gītā, and to the maintainers of the open <a className="underline" href="https://github.com/gita/gita">gita/gita</a> dataset.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
