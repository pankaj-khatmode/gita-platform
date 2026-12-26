import type { Metadata } from "next";
import { ReportIssue } from "@/components/feedback/ReportIssue";

export const metadata: Metadata = { title: "Feedback", description: "Report a problem or send a suggestion to the editors." };

export default function FeedbackPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="font-serif text-4xl text-navy">Feedback <span lang="mr" className="text-2xl text-muted">· अभिप्राय</span></h1>
      <p className="mt-3 text-muted">
        Found a mistake in a translation, a word meaning, the Sanskrit or the audio? Or something on the site does not work?
        Tell the editors. To report a specific verse, you can also use &ldquo;Report an issue&rdquo; at the bottom of that verse&apos;s page.
      </p>
      <div className="mt-6 rounded-xl border border-sand bg-white/80 p-5">
        <ReportIssue open defaultKind="site" page="/feedback" />
      </div>
    </div>
  );
}
