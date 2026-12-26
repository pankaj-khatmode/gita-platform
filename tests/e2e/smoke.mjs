// End-to-end smoke test. Usage: BASE=http://localhost:3000 node tests/e2e/smoke.mjs
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
// Uses the project dependency if installed, else a globally installed Playwright.
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3000";
const results = [];
const check = (name, cond, extra = "") => { results.push({ name, ok: !!cond }); console.log(`${cond ? "PASS" : "FAIL"}  ${name} ${extra}`); };

const seen = (loc, timeout = 8000) => loc.first().waitFor({ timeout }).then(() => true, () => false);

const b = await chromium.launch();
const ctx = await b.newContext();
const p = await ctx.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));

// verse page content
await p.goto(`${BASE}/chapters/2/47`);
check("2.47 shows Devanagari", await seen(p.getByText("कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।")));
check("2.47 shows draft badge", (await p.getByText("Draft · editorial review pending").count()) > 0);
check("device voice removed", (await p.getByRole("button", { name: "Listen" }).count()) === 0);
{
  const manifest = JSON.parse(readFileSync(new URL("../../content/audio.json", import.meta.url), "utf8"));
  const has247 = manifest.tracks.some((t) => t.ref === "2.47");
  if (!has247) check("audio shown as in preparation", await seen(p.getByText(/is being prepared/)));
  else {
    check("AI narration labelled", await seen(p.getByText("AI narration", { exact: true })));
    check("Sanskrit tab not AI (disabled until human recording)", await p.getByRole("tab", { name: /संस्कृत/ }).isDisabled());
    await p.getByRole("button", { name: "Play" }).click();
    await p.waitForTimeout(2500);
    const t = await p.locator("audio").evaluate((a) => a.currentTime);
    check("narration actually plays", t > 0.5, `(t=${t.toFixed(2)}s)`);
    await p.getByRole("button", { name: "Pause" }).click();
    await p.getByRole("tab", { name: "English" }).click();
    check("English tab switches recording", (await p.locator("audio").getAttribute("src"))?.endsWith("2.47-english.mp3"));
  }
}

// bookmark + favourite + note persist across reload
await p.getByRole("button", { name: "Bookmark" }).click();
await p.getByRole("button", { name: "♡ Favourite" }).click();
await p.getByRole("button", { name: "Add note" }).click();
await p.getByLabel("Private note for 2.47").fill("Focus on effort, not results.");
await p.getByRole("button", { name: "Save note" }).click();
await p.reload();
check("bookmark persisted", await seen(p.getByRole("button", { name: "Bookmarked" })));
check("note persisted", await seen(p.getByText("Focus on effort, not results.")));

// navigation across chapter boundary
await p.goto(`${BASE}/chapters/1/47`);
await p.getByRole("link", { name: "2.1 →" }).click();
await p.waitForURL("**/chapters/2/1");
check("next crosses chapter boundary", p.url().endsWith("/chapters/2/1"));

// every verse now has a translation, labelled honestly as an AI-assisted draft
check("2.1 has a draft translation", await seen(p.getByText("AI-assisted draft").first()));
check("no pending translation message", (await p.getByText("has not been published yet").count()) === 0);

// dashboard reflects activity
await p.goto(`${BASE}/dashboard`);
check("dashboard continue reading", await seen(p.getByText("Shloka 2.1")));
check("dashboard note listed", await seen(p.getByText("Focus on effort")));
check("dashboard favourite listed", (await p.getByRole("link", { name: "2.47" }).count()) >= 1);

// search
await p.goto(`${BASE}/search?q=karmanye`);
check("IAST search finds 2.47", await seen(p.locator("a[href='/chapters/2/47']")));

// 404s
const r404 = await p.goto(`${BASE}/chapters/2/73`);
check("invalid verse is 404", r404.status() === 404);
const r404b = await p.goto(`${BASE}/chapters/19`);
check("invalid chapter is 404", r404b.status() === 404);

// quiz flow
await p.goto(`${BASE}/learn`);
await p.getByRole("button", { name: /Beginner/ }).click();
for (let i = 0; i < 10; i++) {
  await p.locator("ul[role=list] button").first().click();
  await p.getByRole("button", { name: i === 9 ? "See results" : "Next question" }).click();
}
check("quiz shows score", await seen(p.getByText(/Score: \d+ \/ 10/)));

// chapter quiz
await p.goto(`${BASE}/learn?chapter=6`);
check("chapter quiz starts", await seen(p.getByText("Question 1 of 10 · Chapter 6")));

// ask (retrieval-only without API key, or AI with key)
await p.goto(`${BASE}/ask`);
await p.getByLabel(/Your question/).fill("How do I manage anger?");
await p.getByRole("button", { name: "Ask" }).click();
await p.locator("a[href='/chapters/2/63']").first().waitFor({ timeout: 90000 });
check("ask cites verified 2.63", await seen(p.locator("a[href='/chapters/2/63']").first()));
check("ask shows verified-text badge", (await p.getByText("Verified Sanskrit text").count()) > 0);

// API validation
const bad = await p.request.post(`${BASE}/api/ask`, { data: { question: "x" } });
check("ask rejects too-short question", bad.status() === 400);
const badq = await p.request.get(`${BASE}/api/quiz?level=expert`);
check("quiz rejects bad level", badq.status() === 400);

// daily archive
await p.goto(`${BASE}/daily`);
const firstArchive = p.locator("a[href^='/daily?date=']").first();
const href = await firstArchive.getAttribute("href");
await firstArchive.click();
await p.waitForURL(`**${href}`);
check("daily archive opens", await seen(p.getByText(/Verse for \d{4}-\d{2}-\d{2}/)));

// AI-assisted draft translation and word meanings, labelled
await p.goto(`${BASE}/chapters/1/1`);
check("1.1 has English translation", await seen(p.getByText(/assembled on the field of dharma/)));
check("1.1 has Marathi translation", await seen(p.getByText(/धर्मक्षेत्र असलेल्या कुरुक्षेत्रावर/)));
check("1.1 has word meanings", await seen(p.getByRole("cell", { name: "dharmakṣetre" })));
check("1.1 labelled AI-assisted draft", (await p.getByText("AI-assisted draft · review pending").count()) > 0);

// public-domain chapter translation
await p.goto(`${BASE}/chapters/2`);
await p.getByText("Read the whole chapter in English").click();
check("Arnold chapter translation expands", await seen(p.getByText("How hath this weakness taken thee?")));
check("Arnold footnote resolves", await seen(p.locator("#arnold-fn-2")));

// admin: without Supabase the dashboard explains setup instead of exposing anything
await p.goto(`${BASE}/admin`);
check("admin shows setup gate", await seen(p.getByText("The admin dashboard needs Supabase")));
await p.goto(`${BASE}/admin/voices`);
check("voice audition gated", await seen(p.getByText("The admin dashboard needs Supabase")) && (await p.getByText("Add as candidate").count()) === 0);
await p.goto(`${BASE}/admin/feedback`);
check("reports page gated", await seen(p.getByText("The admin dashboard needs Supabase")) && (await p.getByText("Internal note").count()) === 0);

// Gita for Everyday Life
await p.goto(`${BASE}/life`);
check("life: situations listed", (await p.locator("a[href^='/life/']").count()) >= 12);
await p.getByRole("link", { name: /Anger/ }).first().click();
check("life: verse with Sanskrit", await seen(p.getByText("क्रोधाद्भवति", { exact: false })));
check("life: reflection labelled editorial", await seen(p.getByText("Editorial interpretation · review pending")));
await p.getByRole("button", { name: /I did this today/ }).click();
await p.reload();
check("life: practice tracked across reload", await seen(p.getByRole("button", { name: /Done today/ })));
await p.goto(`${BASE}/life/does-not-exist`);
check("life: unknown situation 404", await seen(p.getByText(/not found|could not be found/i)));
await p.goto(`${BASE}/admin/guides`);
check("guides admin gated", await seen(p.getByText("The admin dashboard needs Supabase")) && (await p.locator("textarea[name=json]").count()) === 0);

// Sanskrit learning: word cards, memorisation, ask-about-verse, AI settings gate
await p.goto(`${BASE}/learn/words`);
check("word decks: 18 chapters", (await p.locator("a[href^='/learn/words/']").count()) === 18);
await p.goto(`${BASE}/learn/words/2`);
check("word cards: first card shown", await seen(p.getByRole("button", { name: /Show meaning/ })));
const word1 = await p.locator("p[lang='sa-Latn']").first().textContent();
await p.getByRole("button", { name: /Show meaning/ }).click();
await p.getByRole("button", { name: /I knew it/ }).click();
const word2 = await p.locator("p[lang='sa-Latn']").first().textContent();
check("word cards: answering moves to the next word", word1 && word2 && word1 !== word2, `${word1} → ${word2}`);
await p.reload();
check("word cards: progress kept after reload", await seen(p.locator("li", { hasText: "Learning" }).getByText("1", { exact: true })));
await p.goto(`${BASE}/chapters/2/47`);
await p.getByText("Memorise this verse").click();
await p.getByRole("button", { name: /All hidden/ }).click();
check("memorise: words hidden", (await p.getByRole("button", { name: /Line 1: reveal/ }).textContent())?.includes("·"));
await p.getByRole("button", { name: /Line 1: reveal/ }).click();
check("memorise: tap reveals the verified line", await seen(p.getByRole("button", { name: /Line 1: hide/ }).getByText("कर्मण्येवाधिकारस्ते", { exact: false })));
await p.getByRole("link", { name: /Ask about this verse/ }).click();
check("ask about verse: question prefilled, not sent", (await p.locator("#question").inputValue()).includes("2.47"));
await p.goto(`${BASE}/admin/ai`);
check("AI settings gated", await seen(p.getByText("The admin dashboard needs Supabase")) && (await p.locator("select[name=model]").count()) === 0);

// reader feedback: verse report form (without a database it says so instead of pretending to store)
await p.goto(`${BASE}/chapters/2/47`);
await p.getByText("Report an issue with this verse").click();
await p.getByLabel("What did you notice?").fill("The Marathi meaning of फलेषु looks incomplete.");
await p.getByRole("button", { name: "Send report" }).click();
check("verse report: honest response without database", await seen(p.getByText(/database is not connected/)));
await p.goto(`${BASE}/feedback`);
check("feedback page form", await seen(p.getByRole("button", { name: "Send report" })));
await p.goto(`${BASE}/admin/verses?ref=2.47`);
check("admin editor gated", await seen(p.getByText("The admin dashboard needs Supabase")));
check("admin editor exposes no form", (await p.locator("textarea").count()) === 0);
const quizApi = await p.request.get(`${BASE}/api/quiz?quiz=1`);
check("unpublished/unknown DB quiz is 404", quizApi.status() === 404);

check("no uncaught page errors", errors.length === 0, errors.join(" | "));
await b.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
