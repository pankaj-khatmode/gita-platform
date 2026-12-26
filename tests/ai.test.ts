import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const parse = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({ default: class { beta = { messages: { parse } }; } }));

const { ask } = await import("@/lib/ai/answer");
const { DEFAULT_AI_SETTINGS, parseAiSettings } = await import("@/lib/ai/settings");

afterEach(() => { parse.mockReset(); delete process.env.ANTHROPIC_API_KEY; });

describe("ask()", () => {
  it("without an API key returns verified verses only", async () => {
    const r = await ask("How do I manage anger?");
    expect(r.mode).toBe("retrieval_only");
    expect(r.citedRefs).toContain("2.63");
    expect(parse).not.toHaveBeenCalled();
  });

  it("sends only retrieved verses and strips invented citations", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    parse.mockResolvedValue({
      stop_reason: "end_turn",
      usage: { input_tokens: 10, output_tokens: 20 },
      parsed_output: {
        language: "en", understanding: "u", explanation: "e", examples: [], application: [], noVerifiedVerse: false, caveat: null,
        citations: [
          { ref: "2.62", relevance: "r", meaningEn: "m", meaningMr: "म" },
          { ref: "4.99", relevance: "invented", meaningEn: "x", meaningMr: "x" },
        ],
      },
    });
    const r = await ask("How do I manage anger?");
    const req = parse.mock.calls[0][0];
    expect(req.model).toBe(DEFAULT_AI_SETTINGS.model);
    expect(r.model).toBe(DEFAULT_AI_SETTINGS.model);
    expect(req.fallbacks).toBe("default");
    expect(req.messages[0].content).toContain('<verse ref="2.63"');
    expect(r.mode).toBe("ai");
    expect(r.citedRefs).toEqual(["2.62"]);
    expect(r.droppedRefs).toEqual(["4.99"]);
  });

  it("falls back to verified verses on refusal", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    parse.mockResolvedValue({ stop_reason: "refusal", parsed_output: null, usage: { input_tokens: 1, output_tokens: 0 } });
    const r = await ask("What is the meaning of the soul?");
    expect(r.mode).toBe("retrieval_only");
    expect(r.answer).toBeNull();
    expect(r.citedRefs).toContain("2.20");
  });

  it("uses the admin's model, effort, length and token cap", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    parse.mockResolvedValue({ stop_reason: "refusal", parsed_output: null, usage: { input_tokens: 1, output_tokens: 0 } });
    await ask("How do I manage anger?", { ...DEFAULT_AI_SETTINGS, model: "claude-sonnet-5-6", effort: "medium", length: "short", maxTokens: 4000 });
    const req = parse.mock.calls[0][0];
    expect(req.model).toBe("claude-sonnet-5-6");
    expect(req.max_tokens).toBe(4000);
    expect(req.output_config.effort).toBe("medium");
    expect(req.messages[0].content).toContain("brief");
  });

  it("omits server-side fallbacks for a model without them", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    parse.mockResolvedValue({ stop_reason: "refusal", parsed_output: null, usage: { input_tokens: 1, output_tokens: 0 } });
    await ask("How do I manage anger?", { ...DEFAULT_AI_SETTINGS, model: "claude-haiku-5-5" });
    const req = parse.mock.calls[0][0];
    expect(req.fallbacks).toBeUndefined();
    expect(req.betas).toBeUndefined();
  });

  it("does not call the model when switched off or over the daily limit", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    const off = await ask("How do I manage anger?", { ...DEFAULT_AI_SETTINGS, enabled: false });
    expect(off.mode).toBe("retrieval_only");
    expect(off.notice).toMatch(/switched off/);
    const capped = await ask("How do I manage anger?", DEFAULT_AI_SETTINGS, { overDailyLimit: true });
    expect(capped.notice).toMatch(/limit/);
    expect(capped.citedRefs).toContain("2.63");
    expect(parse).not.toHaveBeenCalled();
  });
});

describe("parseAiSettings", () => {
  it("falls back per field and rejects models outside the allow-list", () => {
    expect(parseAiSettings(null)).toEqual(DEFAULT_AI_SETTINGS);
    const s = parseAiSettings({ model: "gpt-4", effort: "high", maxTokens: 999999, enabled: false });
    expect(s.model).toBe(DEFAULT_AI_SETTINGS.model);
    expect(s.effort).toBe("high");
    expect(s.maxTokens).toBe(DEFAULT_AI_SETTINGS.maxTokens);
    expect(s.enabled).toBe(false);
  });
});
