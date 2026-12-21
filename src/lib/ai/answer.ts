import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { candidateContext, retrieve, type Candidate } from "./retrieve";
import { AnswerSchema, validateCitations, type Answer } from "./schema";
export { AnswerSchema, validateCitations, type Answer };

export const MODEL = "claude-opus-5-5";

const SYSTEM = `You are "Ask Bhagavad Gita", a careful study assistant for the Bhagavad Gita.

Rules (non-negotiable):
- You may cite ONLY verses provided inside <verses>. Never cite, quote or number any other verse, even if you remember it.
- Never write Sanskrit yourself; the app displays the verified Sanskrit for each cited ref.
- Your meaningEn/meaningMr are your own plain-language renderings: keep them faithful to the Sanskrit and modest.
- Clearly treat explanation, examples and application as interpretation, not as Krishna's words. Never say "Krishna says" about anything that is not in the cited verse.
- Do not present yourself as a religious authority. Where commentators disagree, say so briefly.
- Do not equate modern psychological terms with Gita terminology; you may relate them carefully.
- If the question involves self-harm, abuse, medical or legal danger, give a brief caveat recommending qualified human help.
- If none of the provided verses fits, set noVerifiedVerse=true and return an empty citations list.
- Answer in the user's language (Marathi or English). Keep the whole answer concise.`;

export type AskResult = {
  mode: "ai" | "retrieval_only";
  answer: Answer | null;
  candidates: Candidate[];
  citedRefs: string[];
  droppedRefs: string[];
  notice?: string;
  usage?: { input: number; output: number };
};

let client: Anthropic | null = null;

export async function ask(question: string): Promise<AskResult> {
  const candidates = retrieve(question);
  if (!process.env.ANTHROPIC_API_KEY) {
    return { mode: "retrieval_only", answer: null, candidates, citedRefs: candidates.map((c) => c.verse.ref), droppedRefs: [],
      notice: "The AI assistant is not configured (ANTHROPIC_API_KEY missing). Showing verified verses that match your question." };
  }
  if (candidates.length === 0) {
    return { mode: "retrieval_only", answer: null, candidates, citedRefs: [], droppedRefs: [],
      notice: "No verified verse in the database matched this question. Try different words or browse the topics." };
  }
  client ??= new Anthropic();
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(AnswerSchema) },
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: `<verses>\n${candidateContext(candidates)}\n</verses>\n\n<question>\n${question}\n</question>` }],
  });
  if (response.stop_reason === "refusal") {
    return { mode: "retrieval_only", answer: null, candidates, citedRefs: candidates.map((c) => c.verse.ref), droppedRefs: [],
      notice: "The assistant could not answer this question. Here are verified verses that may be relevant." };
  }
  const parsed = response.parsed_output;
  if (!parsed) {
    return { mode: "retrieval_only", answer: null, candidates, citedRefs: candidates.map((c) => c.verse.ref), droppedRefs: [],
      notice: "The assistant's answer could not be validated. Showing verified verses instead." };
  }
  const { answer, dropped } = validateCitations(parsed, candidates);
  return {
    mode: "ai", answer, candidates, citedRefs: answer.citations.map((c) => c.ref), droppedRefs: dropped,
    usage: { input: response.usage.input_tokens, output: response.usage.output_tokens },
  };
}
