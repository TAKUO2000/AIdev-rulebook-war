import { describe, expect, it } from "vitest";
import { createSeededRng, randomInt, shuffle } from "./random";

function take(rng: () => number, n: number): number[] {
  return Array.from({ length: n }, () => rng());
}

describe("createSeededRng", () => {
  it("同じシードなら同じ列になる", () => {
    expect(take(createSeededRng(42), 20)).toEqual(take(createSeededRng(42), 20));
  });

  it("シードが違えば列が変わる", () => {
    expect(take(createSeededRng(1), 5)).not.toEqual(take(createSeededRng(2), 5));
  });

  it("値はすべて 0 以上 1 未満", () => {
    for (const r of take(createSeededRng(0), 10_000)) {
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
    }
  });

  it("出目が偏りすぎない（各目が 1/6 ± 2% に収まる）", () => {
    const rng = createSeededRng(123);
    const counts = [0, 0, 0, 0, 0, 0];
    const n = 60_000;
    for (let i = 0; i < n; i++) {
      const v = randomInt(rng, 6);
      counts[v] = (counts[v] ?? 0) + 1;
    }
    for (const c of counts) {
      expect(Math.abs(c / n - 1 / 6)).toBeLessThan(0.02);
    }
  });

  it("不正なシードはエラーにする", () => {
    expect(() => createSeededRng(-1)).toThrow(RangeError);
    expect(() => createSeededRng(1.5)).toThrow(RangeError);
    expect(() => createSeededRng(2 ** 32)).toThrow(RangeError);
    expect(() => createSeededRng(Number.NaN)).toThrow(RangeError);
  });
});

describe("shuffle", () => {
  it("要素の集合は変わらず、元の配列も変えない", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const result = shuffle(items, createSeededRng(7));
    expect([...result].sort((a, b) => a - b)).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("同じシードなら同じ並びになる", () => {
    const items = ["a", "b", "c", "d", "e"];
    expect(shuffle(items, createSeededRng(9))).toEqual(shuffle(items, createSeededRng(9)));
  });

  it("範囲外の乱数はエラーにする", () => {
    expect(() => shuffle([1, 2], () => 1)).toThrow(RangeError);
  });
});
