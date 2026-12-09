import { describe, expect, it } from "vitest";
import { QUIPS, randomQuipIndex } from "@/lib/quips";

describe("home page quips", () => {
  it("has 200 different, short, finished lines", () => {
    expect(QUIPS).toHaveLength(200);
    expect(new Set(QUIPS).size).toBe(200);
    for (const q of QUIPS) {
      expect(q).toMatch(/^[A-Z].*…$/);
      expect(q.length).toBeLessThanOrEqual(48);
    }
  });
  it("never tells anyone to trade", () => {
    expect(QUIPS.join(" ")).not.toMatch(/\b(buy|sell|invest in|should you|undervalued|overvalued|bargain)\b/i);
  });
  it("can land on every line and never repeats the previous one", () => {
    expect(randomQuipIndex(-1, () => 0)).toBe(0);
    expect(randomQuipIndex(-1, () => 0.999999)).toBe(QUIPS.length - 1);
    expect(randomQuipIndex(0, () => 0)).toBe(1);
    expect(randomQuipIndex(QUIPS.length - 1, () => 0.999999)).toBe(QUIPS.length - 2);
    for (let n = 0; n < 500; n++) {
      const prev = n % QUIPS.length;
      const next = randomQuipIndex(prev);
      expect(next).not.toBe(prev);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThan(QUIPS.length);
    }
  });
});
