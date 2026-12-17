import { describe, expect, it } from "vitest";
import { mockInterpretation } from "./mock";
import { buildInterpretResponse } from "./service";
import { sampleRequest } from "./testing";

function interpret(text: string) {
  return buildInterpretResponse(mockInterpretation(text), sampleRequest({ text }), "mock");
}

describe("mockInterpretation", () => {
  it("design.md の例（赤マスで後ろの人と交換）を DSL にする", () => {
    const res = interpret("赤いマスに止まったら、すぐ後ろの人と位置を交換する");
    expect(res.status).toBe("ok");
    if (res.status !== "ok") return;
    expect(res.rule).toMatchObject({
      category: "move",
      trigger: "on_land",
      condition: { "tile.color": "red" },
      effect: [{ action: "swap_position", target: "player_behind" }],
      priority: 30,
    });
  });

  it("コインのルールは資源カテゴリ。減らす言葉があればマイナス", () => {
    const gain = interpret("緑マスでコインをもらう");
    const lose = interpret("黄色マスでコインを失う");
    expect(gain.status === "ok" && gain.rule.effect).toEqual([
      { action: "add_coin", target: "self", amount: 1 },
    ]);
    expect(lose.status === "ok" && lose.rule).toMatchObject({
      category: "resource",
      priority: 50,
      condition: { "tile.color": "yellow" },
      effect: [{ action: "add_coin", target: "self", amount: -1 }],
    });
  });

  it("勝利条件など MVP の対象外は rejected", () => {
    const res = interpret("ゴールしなくても 5 ラウンドで勝ち");
    expect(res.status).toBe("rejected");
  });

  it("「1 位」を含むと、提案者に選ばせる質問を付ける", () => {
    const res = interpret("1位の人が赤マスに止まったらコインがもらえる");
    expect(res.status).toBe("ok");
    if (res.status !== "ok") return;
    expect(res.questions).toHaveLength(1);
    expect(res.questions[0]?.options).toHaveLength(2);
    expect(res.rule.condition).toEqual({ "tile.color": "red", "player.rank": "first" });
  });

  it("キーワードが無ければ 1 マス進むルールと注意書きを返す", () => {
    const res = interpret("止まったら少し進む");
    expect(res.status).toBe("ok");
    if (res.status !== "ok") return;
    expect(res.rule.effect).toEqual([{ action: "move", target: "self", amount: 1 }]);
    expect(res.rule.condition).toBeUndefined();
    expect(res.issues).toHaveLength(1);
  });

  it("どの出力もモックだと分かる言い換えになっている", () => {
    for (const text of ["赤で交換", "コイン", "1位", "進む"]) {
      const res = interpret(text);
      expect(res.status === "ok" && res.paraphrase.startsWith("（モック）")).toBe(true);
    }
  });
});
