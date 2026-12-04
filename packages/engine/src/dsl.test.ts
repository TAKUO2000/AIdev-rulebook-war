import { describe, expect, it } from "vitest";
import {
  CATEGORY_PRIORITY,
  MAX_ACTIVE_RULES,
  type Rule,
  ruleSchema,
  validateRule,
  validateRuleSet,
} from "./dsl";

/** design.md の例「赤いマスに止まったら、すぐ後ろの人と位置を交換する」。 */
const swapOnRed: Rule = {
  id: "R4",
  author: "player_2",
  text: "赤いマスに止まったら、すぐ後ろの人と位置を交換する",
  category: "move",
  trigger: "on_land",
  condition: { "tile.color": "red" },
  effect: [{ action: "swap_position", target: "player_behind" }],
  priority: 30,
  duration: "permanent",
};

function rule(overrides: Partial<Rule>): Rule {
  return { ...swapOnRed, ...overrides };
}

function messages(input: unknown): string[] {
  const r = validateRule(input);
  return r.ok ? [] : r.issues.map((i) => i.message);
}

describe("validateRule：正しいルール", () => {
  it("design.md の例をそのまま受け付ける", () => {
    const r = validateRule(swapOnRed);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toEqual(swapOnRed);
  });

  it("1 位は出た目の半分だけ進む", () => {
    const r = validateRule(
      rule({
        id: "R5",
        text: "1位の人は出た目の半分だけ進む",
        trigger: "on_roll",
        condition: { "player.rank": "first" },
        effect: [{ action: "modify_roll", operation: "half", round: "down" }],
      }),
    );
    expect(r.ok).toBe(true);
  });

  it("最下位は 2 回振る", () => {
    const r = validateRule(
      rule({
        id: "R6",
        text: "最下位の人はサイコロを2回振る",
        trigger: "on_roll",
        condition: { "player.rank": "last" },
        effect: [{ action: "extra_roll" }],
      }),
    );
    expect(r.ok).toBe(true);
  });

  it("資源カテゴリ：青マスで後ろの人からコインを 1 枚もらう", () => {
    const r = validateRule(
      rule({
        category: "resource",
        priority: CATEGORY_PRIORITY.resource,
        condition: { "tile.color": "blue" },
        effect: [{ action: "transfer_coin", from: "player_behind", to: "self", amount: 1 }],
      }),
    );
    expect(r.ok).toBe(true);
  });

  it("マスカテゴリ：ラウンド開始時に 0 番のマスを緑にする（期間 3 ラウンド）", () => {
    const r = validateRule(
      rule({
        category: "tile",
        priority: CATEGORY_PRIORITY.tile,
        trigger: "on_round_start",
        condition: { round: { gte: 2 } },
        effect: [{ action: "set_tile_color", tile: 0, color: "green" }],
        duration: { rounds: 3 },
      }),
    );
    expect(r.ok).toBe(true);
  });

  it("ワープと条件の組み合わせを受け付ける", () => {
    const r = validateRule(
      rule({
        trigger: "on_roll",
        condition: { "roll.value": { in: [1, 6] }, "player.coins": { lte: 2 } },
        effect: [{ action: "warp", target: "self", to: { kind: "next_color", color: "yellow" } }],
      }),
    );
    expect(r.ok).toBe(true);
  });
});

describe("validateRule：数値の上限", () => {
  it("移動は ±6 マスまで", () => {
    expect(validateRule(rule({ effect: [{ action: "move", target: "self", amount: 6 }] })).ok).toBe(
      true,
    );
    expect(
      validateRule(rule({ effect: [{ action: "move", target: "self", amount: -6 }] })).ok,
    ).toBe(true);
    expect(messages(rule({ effect: [{ action: "move", target: "self", amount: 7 }] }))).toContain(
      "移動は ±6 マスまでです",
    );
    expect(messages(rule({ effect: [{ action: "move", target: "self", amount: -7 }] }))).toContain(
      "移動は ±6 マスまでです",
    );
  });

  it("出目の加算も ±6 まで", () => {
    const base = { trigger: "on_roll" as const };
    expect(
      validateRule(
        rule({ ...base, effect: [{ action: "modify_roll", operation: "add", value: -6 }] }),
      ).ok,
    ).toBe(true);
    expect(
      validateRule(
        rule({ ...base, effect: [{ action: "modify_roll", operation: "add", value: 7 }] }),
      ).ok,
    ).toBe(false);
  });

  it("コインは ±3 枚まで", () => {
    const base = { category: "resource" as const, priority: 50 };
    expect(
      validateRule(rule({ ...base, effect: [{ action: "add_coin", target: "self", amount: 3 }] }))
        .ok,
    ).toBe(true);
    expect(
      messages(rule({ ...base, effect: [{ action: "add_coin", target: "self", amount: -4 }] })),
    ).toContain("コインは ±3 枚までです");
    expect(
      validateRule(
        rule({
          ...base,
          effect: [{ action: "transfer_coin", from: "all", to: "self", amount: 4 }],
        }),
      ).ok,
    ).toBe(false);
  });

  it("0 や小数は受け付けない", () => {
    expect(validateRule(rule({ effect: [{ action: "move", target: "self", amount: 0 }] })).ok).toBe(
      false,
    );
    expect(
      validateRule(rule({ effect: [{ action: "move", target: "self", amount: 1.5 }] })).ok,
    ).toBe(false);
  });

  it("マス番号は盤面の範囲内", () => {
    const base = { category: "tile" as const, priority: 20 };
    expect(
      validateRule(
        rule({ ...base, effect: [{ action: "set_tile_color", tile: 29, color: "red" }] }),
      ).ok,
    ).toBe(true);
    expect(
      validateRule(
        rule({ ...base, effect: [{ action: "set_tile_color", tile: 30, color: "red" }] }),
      ).ok,
    ).toBe(false);
  });
});

describe("validateRule：形式の誤りを弾く", () => {
  it("知らない項目・知らない効果・知らない条件は弾く", () => {
    expect(validateRule({ ...swapOnRed, script: "alert(1)" }).ok).toBe(false);
    expect(validateRule(rule({ effect: [{ action: "win_game" } as never] })).ok).toBe(false);
    expect(validateRule(rule({ condition: { "weather.today": "rain" } as never })).ok).toBe(false);
  });

  it("名指しの対象は使えない", () => {
    expect(
      validateRule(rule({ effect: [{ action: "move", target: "player_3" as never, amount: 2 }] }))
        .ok,
    ).toBe(false);
  });

  it("ルール文は 140 文字まで・空は不可", () => {
    expect(validateRule(rule({ text: "あ".repeat(140) })).ok).toBe(true);
    expect(validateRule(rule({ text: "あ".repeat(141) })).ok).toBe(false);
    expect(validateRule(rule({ text: "   " })).ok).toBe(false);
  });

  it("効果は 1〜3 つ", () => {
    const move = { action: "move", target: "self", amount: 1 } as const;
    expect(validateRule(rule({ effect: [] })).ok).toBe(false);
    expect(validateRule(rule({ effect: [move, move, move] })).ok).toBe(true);
    expect(validateRule(rule({ effect: [move, move, move, move] })).ok).toBe(false);
  });

  it("ID とプレイヤー ID の形式", () => {
    expect(validateRule(rule({ id: "rule-4" })).ok).toBe(false);
    expect(validateRule(rule({ author: "Taro" })).ok).toBe(false);
  });

  it("期間は 1〜12 ラウンド", () => {
    expect(validateRule(rule({ duration: { rounds: 12 } })).ok).toBe(true);
    expect(validateRule(rule({ duration: { rounds: 0 } })).ok).toBe(false);
    expect(validateRule(rule({ duration: { rounds: 13 } })).ok).toBe(false);
  });

  it("空の比較条件は弾く", () => {
    expect(validateRule(rule({ condition: { round: {} } })).ok).toBe(false);
  });

  it("オブジェクト以外は弾く", () => {
    expect(validateRule(null).ok).toBe(false);
    expect(validateRule("R4").ok).toBe(false);
  });
});

describe("validateRule：組み合わせの制約", () => {
  it("優先度はカテゴリで決まる", () => {
    const r = validateRule(rule({ priority: 99 }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues[0]?.path).toEqual(["priority"]);
  });

  it("カテゴリに合わない効果は弾く", () => {
    expect(
      messages(rule({ effect: [{ action: "add_coin", target: "self", amount: 1 }] })),
    ).toContain("効果 add_coin はカテゴリ move では使えません");
  });

  it("出目を変える効果は on_roll 専用", () => {
    expect(messages(rule({ effect: [{ action: "extra_roll" }] }))).toContain(
      "効果 extra_roll はトリガー on_roll でしか使えません",
    );
  });

  it("on_round_start では手番基準の対象・条件は使えない", () => {
    const r = validateRule(
      rule({
        trigger: "on_round_start",
        condition: { "tile.color": "red" },
        effect: [
          { action: "move", target: "self", amount: 1 },
          { action: "swap_position", target: "first_place" },
          { action: "move", target: "last_place", amount: 2 },
        ],
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.map((i) => i.path)).toEqual([
        ["effect", 0, "target"],
        ["effect", 1, "action"],
        ["condition", "tile.color"],
      ]);
    }
  });

  it("出目の条件は on_roll / on_land だけ", () => {
    expect(
      validateRule(rule({ trigger: "on_turn_start", condition: { "roll.parity": "even" } })).ok,
    ).toBe(false);
    expect(
      validateRule(rule({ trigger: "on_land", condition: { "roll.parity": "even" } })).ok,
    ).toBe(true);
  });

  it("同じ対象どうしの譲渡は弾く", () => {
    expect(
      validateRule(
        rule({
          category: "resource",
          priority: 50,
          effect: [{ action: "transfer_coin", from: "self", to: "self", amount: 1 }],
        }),
      ).ok,
    ).toBe(false);
  });
});

describe("validateRuleSet", () => {
  const many = (n: number): Rule[] =>
    Array.from({ length: n }, (_, i) => rule({ id: `R${i + 4}` }));

  it(`${MAX_ACTIVE_RULES} つまでは受け付ける`, () => {
    expect(validateRuleSet(many(MAX_ACTIVE_RULES)).ok).toBe(true);
    expect(validateRuleSet([]).ok).toBe(true);
  });

  it(`${MAX_ACTIVE_RULES + 1} つ目は弾く`, () => {
    const r = validateRuleSet(many(MAX_ACTIVE_RULES + 1));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues[0]?.message).toContain("8 つまで");
  });

  it("ID の重複を弾く", () => {
    const r = validateRuleSet([swapOnRed, swapOnRed]);
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(r.issues).toEqual([{ path: [1, "id"], message: "ルール ID R4 が重複しています" }]);
  });

  it("個々のルールの問題に位置を付けて返す", () => {
    const r = validateRuleSet([swapOnRed, rule({ id: "R5", priority: 1 })]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues[0]?.path).toEqual([1, "priority"]);
  });

  it("配列以外は弾く", () => {
    expect(validateRuleSet({}).ok).toBe(false);
  });
});

describe("ruleSchema", () => {
  it("JSON 文字列から読み戻しても同じ値になる", () => {
    expect(ruleSchema.parse(JSON.parse(JSON.stringify(swapOnRed)))).toEqual(swapOnRed);
  });
});
