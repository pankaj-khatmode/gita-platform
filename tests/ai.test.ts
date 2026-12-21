import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const parse = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({ default: class { beta = { messages: { parse } }; } }));

const { ask, MODEL } = await import("@/lib/ai/answer");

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
    expect(req.model).toBe(MODEL);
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
});
