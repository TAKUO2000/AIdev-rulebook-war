import { describe, expect, it } from "vitest";
import { rollDie } from "./index";

describe("rollDie", () => {
  it("乱数の範囲を 1〜6 に写す", () => {
    expect(rollDie(() => 0)).toBe(1);
    expect(rollDie(() => 0.5)).toBe(4);
    expect(rollDie(() => 0.999999)).toBe(6);
  });

  it("範囲外の乱数はエラーにする", () => {
    expect(() => rollDie(() => 1)).toThrow(RangeError);
    expect(() => rollDie(() => -0.1)).toThrow(RangeError);
    expect(() => rollDie(() => Number.NaN)).toThrow(RangeError);
  });
});
