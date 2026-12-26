"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Lotus } from "@/components/ui/Motifs";

const NAV = [
  { href: "/chapters", en: "Chapters", mr: "अध्याय" },
  { href: "/daily", en: "Daily Verse", mr: "आजचा श्लोक" },
  { href: "/life", en: "Everyday Life", mr: "दैनंदिन जीवन" },
  { href: "/topics", en: "Topics", mr: "विषय" },
  { href: "/search", en: "Search", mr: "शोध" },
  { href: "/ask", en: "Ask the Gītā", mr: "प्रश्न विचारा" },
  { href: "/learn", en: "Learn", mr: "अभ्यास" },
  { href: "/dashboard", en: "My Journey", mr: "माझा प्रवास" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-sand bg-cream/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-navy" onClick={() => setOpen(false)}>
          <Lotus className="h-7 w-10 text-saffron" />
          <span className="leading-tight">
            <span className="block font-serif text-lg font-semibold">Bhagavad Gītā</span>
            <span lang="sa" className="block text-xs text-muted">श्रीमद्भगवद्गीता</span>
          </span>
        </Link>
        <button
          type="button"
          className="rounded-md border border-sand px-3 py-1.5 text-sm text-navy lg:hidden"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Close" : "Menu"}
        </button>
        <nav id="main-nav" aria-label="Main" className={`${open ? "block" : "hidden"} absolute left-0 right-0 top-full border-b border-sand bg-cream lg:static lg:block lg:border-0 lg:bg-transparent`}>
          <ul className="flex flex-col gap-1 p-3 lg:flex-row lg:items-center lg:gap-1 lg:p-0">
            {NAV.map((n) => {
              const active = pathname === n.href || pathname.startsWith(n.href + "/");
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-md px-3 py-2 text-sm transition-colors ${active ? "bg-navy text-cream" : "text-navy hover:bg-parchment"}`}
                  >
                    {n.en}
                    <span lang="mr" className={`ml-1 text-xs lg:hidden ${active ? "text-cream/80" : "text-muted"}`}>· {n.mr}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
