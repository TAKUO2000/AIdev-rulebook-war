import { describe, expect, it } from "vitest";
import { contrastRatio, parseHex, relativeLuminance } from "./contrast";
import {
  colors,
  fontFamilies,
  goalTileColor,
  onTileColor,
  playerColor,
  playerColors,
  textStyles,
  tileColors,
} from "./index";

describe("配色", () => {
  it("docs/design.md の配色と一致する", () => {
    expect(colors.background).toBe("#12132B");
    expect(colors.surface).toBe("#1D1F45");
    expect(colors.border).toBe("#2E3166");
    expect(colors.text).toBe("#F4F1E8");
    expect(colors.textMuted).toBe("#A9AACF");
    expect(colors.accent).toBe("#FFD23F");
    expect(tileColors.red).toBe("#FF6B5B");
    expect(tileColors.blue).toBe("#4F8CFF");
    expect(tileColors.green).toBe("#3DD9C1");
  });

  it("マスは 4 色で、キーはルール DSL の色名", () => {
    expect(Object.keys(tileColors).sort()).toEqual(["blue", "green", "red", "yellow"]);
  });

  it("すべての色が #RRGGBB 形式", () => {
    const all = [...Object.values(colors), ...Object.values(tileColors), ...playerColors];
    for (const c of all) {
      expect(c).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});

describe("読みやすさ（WCAG のコントラスト比）", () => {
  it("本文・補助文字は背景と面の上で 4.5 以上", () => {
    for (const bg of [colors.background, colors.surface, colors.surfaceRaised]) {
      expect(contrastRatio(colors.text, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.textMuted, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("主ボタン（黄）の文字は 4.5 以上", () => {
    expect(contrastRatio(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.onAccent, colors.accentPressed)).toBeGreaterThanOrEqual(4.5);
  });

  it("マスとゴールの上の番号は 4.5 以上", () => {
    for (const tile of [...Object.values(tileColors), goalTileColor]) {
      expect(contrastRatio(onTileColor, tile)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("否定的な状態の文字は面の上で 4.5 以上", () => {
    expect(contrastRatio(colors.danger, colors.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("コマの色は盤面の背景から見分けられる（3 以上）", () => {
    for (const c of playerColors) {
      expect(contrastRatio(c, colors.surface)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("contrastRatio", () => {
  it("白と黒は 21、同じ色は 1", () => {
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#4F8CFF", "#4F8CFF")).toBe(1);
  });

  it("相対輝度は 0〜1", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 10);
  });

  it("#RRGGBB 以外は弾く", () => {
    expect(() => parseHex("#FFF")).toThrow();
    expect(() => parseHex("red")).toThrow();
    expect(parseHex("#ff6b5b")).toEqual([255, 107, 91]);
  });
});

describe("playerColor", () => {
  it("参加順に色を割り当て、4 人を超えたら使い回す", () => {
    expect(playerColor(0)).toBe(playerColors[0]);
    expect(playerColor(3)).toBe(playerColors[3]);
    expect(playerColor(4)).toBe(playerColors[0]);
  });

  it("負の数や小数は弾く", () => {
    expect(() => playerColor(-1)).toThrow(RangeError);
    expect(() => playerColor(1.5)).toThrow(RangeError);
  });

  it("4 人の色はすべて異なる", () => {
    expect(new Set(playerColors).size).toBe(4);
  });
});

describe("文字", () => {
  it("見出しは Dela Gothic One、本文は M PLUS Rounded 1c", () => {
    expect(textStyles.display.fontFamily).toBe(fontFamilies.heading);
    expect(textStyles.title.fontFamily).toBe(fontFamilies.heading);
    expect(fontFamilies.heading).toMatch(/^DelaGothicOne_/);
    for (const v of [textStyles.body, textStyles.caption, textStyles.button, textStyles.label]) {
      expect(v.fontFamily).toMatch(/^MPLUSRounded1c_/);
    }
  });

  it("行の高さは文字の大きさ以上", () => {
    for (const v of Object.values(textStyles)) {
      expect(v.lineHeight).toBeGreaterThanOrEqual(v.fontSize);
    }
  });
});
