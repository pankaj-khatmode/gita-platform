import { z } from "zod";
import type { Candidate } from "./retrieve";

export const AnswerSchema = z.object({
  language: z.enum(["en", "mr"]).describe("Language the user wrote in"),
  understanding: z.string().describe("One or two sentences restating the question"),
  citations: z.array(z.object({
    ref: z.string().describe("Verse ref EXACTLY as given in the <verse ref> attribute, e.g. 2.47"),
    relevance: z.string().describe("Why this verse is relevant"),
    meaningEn: z.string().describe("Plain English rendering of the verse's meaning"),
    meaningMr: z.string().describe("Plain Marathi rendering of the verse's meaning"),
  })).max(4),
  explanation: z.string().describe("The teaching explained simply, as interpretation"),
  examples: z.array(z.string()).max(3).describe("Practical everyday examples"),
  application: z.array(z.string()).max(5).describe("Concrete steps to apply the teaching"),
  noVerifiedVerse: z.boolean().describe("true if none of the provided verses genuinely addresses the question"),
  caveat: z.string().nullable().describe("Safety or scope note, e.g. suggest professional help for crisis/medical topics; null if none"),
});
export type Answer = z.infer<typeof AnswerSchema>;

/** Keep only citations whose ref is among the retrieved, verified candidates. */
export function validateCitations(answer: Answer, candidates: Candidate[]) {
  const allowed = new Set(candidates.map((c) => c.verse.ref));
  const kept = answer.citations.filter((c) => allowed.has(c.ref.trim()));
  const dropped = answer.citations.filter((c) => !allowed.has(c.ref.trim())).map((c) => c.ref);
  return { answer: { ...answer, citations: kept }, dropped };
}

