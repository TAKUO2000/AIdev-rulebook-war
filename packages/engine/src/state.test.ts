import { describe, expect, it } from "vitest";
import { BOARD_SIZE, MAX_ACTIVE_RULES, type Rule } from "./dsl";
import { createSeededRng } from "./random";
import {
  BASE_RULES,
  createBoard,
  createInitialState,
  FIRST_PLAYER_RULE_NUMBER,
  type GameSetup,
  gameSetupSchema,
  GOAL_INDEX,
  type GameState,
  INITIAL_COINS,
  INITIAL_VETO_TOKENS,
  proposerOf,
  rulesInEffect,
  START_INDEX,
} from "./state";

const fourPlayers: GameSetup = {
  players: [{ name: "たくむ" }, { name: "みさき" }, { name: "けんた" }, { name: "ゆい" }],
};

const sampleRule: Rule = {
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

describe("createBoard", () => {
  it("30 マスで、4 色が 7〜8 枚ずつ並ぶ", () => {
    const board = createBoard(createSeededRng(1));
    expect(board).toHaveLength(BOARD_SIZE);
    const counts = new Map<string, number>();
    for (const t of board) counts.set(t.color, (counts.get(t.color) ?? 0) + 1);
    expect([...counts.keys()].sort()).toEqual(["blue", "green", "red", "yellow"]);
    for (const c of counts.values()) {
      expect(c === 7 || c === 8).toBe(true);
    }
  });

  it("同じシードなら同じ盤面、違うシードなら違う盤面になる", () => {
    expect(createBoard(createSeededRng(5))).toEqual(createBoard(createSeededRng(5)));
    expect(createBoard(createSeededRng(5))).not.toEqual(createBoard(createSeededRng(6)));
  });

  it("不正なマス数はエラーにする", () => {
    expect(() => createBoard(createSeededRng(1), 0)).toThrow(RangeError);
    expect(() => createBoard(createSeededRng(1), 2.5)).toThrow(RangeError);
  });
});

describe("createInitialState", () => {
  it("全員がスタートにいて、コイン 3 枚と拒否権 1 枚を持つ", () => {
    const state = createInitialState(fourPlayers, createSeededRng(1));
    expect(state.players).toEqual([
      { id: "player_1", name: "たくむ", position: 0, coins: 3, vetoTokens: 1 },
      { id: "player_2", name: "みさき", position: 0, coins: 3, vetoTokens: 1 },
      { id: "player_3", name: "けんた", position: 0, coins: 3, vetoTokens: 1 },
      { id: "player_4", name: "ゆい", position: 0, coins: 3, vetoTokens: 1 },
    ]);
    expect(START_INDEX).toBe(0);
    expect(INITIAL_COINS).toBe(3);
    expect(INITIAL_VETO_TOKENS).toBe(1);
  });

  it("ラウンド 1 の移動フェーズ、先頭のプレイヤーから始まる", () => {
    const state = createInitialState(fourPlayers, createSeededRng(1));
    expect(state.round).toBe(1);
    expect(state.phase).toBe("move");
    expect(state.turnIndex).toBe(0);
    expect(state.result).toBeNull();
  });

  it("プレイヤーのルールは空で、次の番号は R4", () => {
    const state = createInitialState(fourPlayers, createSeededRng(1));
    expect(state.activeRules).toEqual([]);
    expect(state.retiredRules).toEqual([]);
    expect(state.nextRuleNumber).toBe(FIRST_PLAYER_RULE_NUMBER);
    expect(FIRST_PLAYER_RULE_NUMBER).toBe(4);
  });

  it("ログは game_started と round_started から始まる", () => {
    const state = createInitialState(fourPlayers, createSeededRng(1));
    expect(state.log).toEqual([
      { type: "game_started", playerIds: ["player_1", "player_2", "player_3", "player_4"] },
      { type: "round_started", round: 1 },
    ]);
  });

  it("同じシードなら状態がまるごと同じになる（再現性）", () => {
    expect(createInitialState(fourPlayers, createSeededRng(99))).toEqual(
      createInitialState(fourPlayers, createSeededRng(99)),
    );
  });

  it("JSON に保存して戻しても同じ状態になる", () => {
    const state = createInitialState(fourPlayers, createSeededRng(3));
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });

  it("名前の前後の空白は取り除く", () => {
    const state = createInitialState(
      { players: [{ name: "  あ " }, { name: "い" }] },
      createSeededRng(1),
    );
    expect(state.players.map((p) => p.name)).toEqual(["あ", "い"]);
  });

  it("2 人未満・5 人以上・名前が不正なら例外を投げる", () => {
    const rng = createSeededRng(1);
    expect(() => createInitialState({ players: [{ name: "あ" }] }, rng)).toThrow();
    expect(() =>
      createInitialState({ players: ["a", "b", "c", "d", "e"].map((name) => ({ name })) }, rng),
    ).toThrow();
    expect(() => createInitialState({ players: [{ name: "あ" }, { name: " " }] }, rng)).toThrow();
    expect(() =>
      createInitialState({ players: [{ name: "あ" }, { name: "あ".repeat(11) }] }, rng),
    ).toThrow();
  });
});

describe("gameSetupSchema", () => {
  it("正しい入力を受け付ける", () => {
    expect(gameSetupSchema.safeParse(fourPlayers).success).toBe(true);
  });

  it("同じ名前・余分な項目・配列以外を弾く", () => {
    expect(gameSetupSchema.safeParse({ players: [{ name: "あ" }, { name: "あ" }] }).success).toBe(
      false,
    );
    expect(
      gameSetupSchema.safeParse({ players: [{ name: "あ" }, { name: "い", coins: 99 }] }).success,
    ).toBe(false);
    expect(gameSetupSchema.safeParse({ players: "あ,い" }).success).toBe(false);
    expect(gameSetupSchema.safeParse(null).success).toBe(false);
  });
});

describe("初期ルール", () => {
  it("R1〜R3 を持ち、有効ルールの上限には数えない", () => {
    expect(BASE_RULES.map((r) => r.id)).toEqual(["R1", "R2", "R3"]);
    const state = createInitialState(fourPlayers, createSeededRng(1));
    expect(state.activeRules.length).toBeLessThanOrEqual(MAX_ACTIVE_RULES);
  });

  it("ゴールは最後のマス", () => {
    expect(GOAL_INDEX).toBe(BOARD_SIZE - 1);
  });
});

describe("proposerOf", () => {
  it("ラウンドごとに手番が持ち回りになる", () => {
    const state = createInitialState(fourPlayers, createSeededRng(1));
    const ids = [1, 2, 3, 4, 5, 6].map((round) => proposerOf({ ...state, round }).id);
    expect(ids).toEqual(["player_1", "player_2", "player_3", "player_4", "player_1", "player_2"]);
  });

  it("2 人なら交互になる", () => {
    const state = createInitialState(
      { players: [{ name: "あ" }, { name: "い" }] },
      createSeededRng(1),
    );
    expect(proposerOf({ ...state, round: 3 }).id).toBe("player_1");
    expect(proposerOf({ ...state, round: 4 }).id).toBe("player_2");
  });
});

describe("rulesInEffect", () => {
  function withRules(state: GameState, round: number): GameState {
    return {
      ...state,
      round,
      activeRules: [
        { rule: sampleRule, passedRound: 1, activeFromRound: 2 },
        {
          rule: { ...sampleRule, id: "R5", duration: { rounds: 2 } },
          passedRound: 2,
          activeFromRound: 3,
        },
      ],
    };
  }
  const base = createInitialState(fourPlayers, createSeededRng(1));

  it("可決した次のラウンドから有効になる", () => {
    expect(rulesInEffect(withRules(base, 1)).map((e) => e.rule.id)).toEqual([]);
    expect(rulesInEffect(withRules(base, 2)).map((e) => e.rule.id)).toEqual(["R4"]);
  });

  it("期間付きのルールは指定ラウンド数だけ有効", () => {
    expect(rulesInEffect(withRules(base, 3)).map((e) => e.rule.id)).toEqual(["R4", "R5"]);
    expect(rulesInEffect(withRules(base, 4)).map((e) => e.rule.id)).toEqual(["R4", "R5"]);
    expect(rulesInEffect(withRules(base, 5)).map((e) => e.rule.id)).toEqual(["R4"]);
  });
});
