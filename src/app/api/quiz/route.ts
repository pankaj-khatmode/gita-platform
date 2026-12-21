import { generateQuiz, type Level } from "@/lib/quiz";

const LEVELS = new Set(["beginner", "intermediate", "advanced"]);

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const level = (p.get("level") ?? "beginner") as Level;
  const seed = Number(p.get("seed") ?? "1");
  const chapter = p.get("chapter") ? Number(p.get("chapter")) : undefined;
  if (!LEVELS.has(level) || !Number.isFinite(seed) || (chapter !== undefined && !(chapter >= 1 && chapter <= 18 && Number.isInteger(chapter)))) {
    return Response.json({ error: "Invalid parameters" }, { status: 400 });
  }
  return Response.json({ level, chapter: chapter ?? null, questions: generateQuiz(level, seed, 10, chapter) });
}
