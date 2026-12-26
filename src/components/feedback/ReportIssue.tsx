"use client";
import { useActionState, useId } from "react";
import { submitFeedback } from "@/app/feedback/actions";
import { FEEDBACK_KINDS, FEEDBACK_LABEL, type FeedbackKind } from "@/lib/feedback";

type Props = { refLabel?: string; defaultKind?: FeedbackKind; kinds?: readonly FeedbackKind[]; page?: string; open?: boolean };

/** Lets a reader report an error. Collapsed by default so it never competes with the verse. */
export function ReportIssue({ refLabel, defaultKind = "translation", kinds = FEEDBACK_KINDS, page, open = false }: Props) {
  const [state, action, pending] = useActionState(submitFeedback, null);
  const id = useId();
  const field = "mt-1 w-full rounded-md border border-sand bg-white px-3 py-2 text-sm";
  const form = (
    <form action={action} className="mt-3 grid gap-3" aria-describedby={`${id}-note`}>
      <input type="hidden" name="ref" value={refLabel ?? ""} />
      <input type="hidden" name="page" value={page ?? ""} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <label className="text-sm font-medium text-navy">What is it about?
        <select name="kind" defaultValue={defaultKind} className={field}>
          {kinds.map((k) => <option key={k} value={k}>{FEEDBACK_LABEL[k].en} · {FEEDBACK_LABEL[k].mr}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium text-navy">What did you notice?
        <textarea name="message" required minLength={5} maxLength={2000} rows={3} className={field}
          placeholder={refLabel ? `e.g. the Marathi meaning of a word in ${refLabel} looks wrong` : "Describe the problem"} />
      </label>
      <label className="text-sm font-medium text-navy">Email or phone (optional, only if you would like a reply)
        <input name="contact" maxLength={200} className={field} autoComplete="email" />
      </label>
      <p id={`${id}-note`} className="text-xs text-muted">Reports are read by the editors. Please do not include personal information you do not want stored.</p>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-md bg-navy px-4 py-2 text-sm text-cream hover:bg-royal disabled:opacity-60">
          {pending ? "Sending…" : "Send report"}
        </button>
        {state && <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-green-800" : "text-red-800"}`}>{state.message}</p>}
      </div>
    </form>
  );
  if (open) return form;
  return (
    <details className="group rounded-xl border border-sand bg-white/70 p-4">
      <summary className="cursor-pointer list-none text-sm text-navy">
        <span className="mr-1 inline-block transition-transform group-open:rotate-90" aria-hidden>›</span>
        Report an issue with this verse <span lang="mr" className="text-muted">· चूक कळवा</span>
      </summary>
      {form}
    </details>
  );
}
