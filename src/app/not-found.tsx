import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="font-serif text-3xl text-navy">Page not found</h1>
      <p className="mt-2 text-muted">That chapter or verse does not exist. The Gītā has 18 chapters and 700 verses.</p>
      <Link href="/chapters" className="mt-6 inline-block rounded-md bg-navy px-4 py-2 text-cream">Browse chapters</Link>
    </div>
  );
}
