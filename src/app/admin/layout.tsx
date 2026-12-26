import Link from "next/link";

const NAV = [
  ["/admin", "Overview"], ["/admin/review", "Review queue"], ["/admin/verses", "Verses"], ["/admin/chapters", "Chapters"],
  ["/admin/audio", "Audio"], ["/admin/voices", "Voices"], ["/admin/guides", "Topics & lessons"], ["/admin/daily", "Daily shloka"], ["/admin/editions", "Editions"], ["/admin/quizzes", "Quizzes"],
  ["/admin/feedback", "Reports"], ["/admin/users", "Users"], ["/admin/ai", "AI"], ["/admin/audit", "Change log"],
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <nav aria-label="Admin" className="mb-6 flex flex-wrap gap-2 border-b border-sand pb-3 text-sm">
        {NAV.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-md px-3 py-1.5 text-navy hover:bg-parchment">{label}</Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
