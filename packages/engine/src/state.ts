// ゲーム状態の型と初期化。
// 状態は JSON にそのまま保存できる素のオブジェクトだけで表す（Durable Object や端末への保存を想定）。
// 状態を変える関数は、元の状態を書き換えずに新しい状態を返す。

import { z } from "zod";
import {
  BOARD_SIZE,
  type Category,
  type PlayerId,
  type Rule,
  type RuleId,
  type TileColor,
  tileColorSchema,
} from "./dsl";
import { type Rng, shuffle } from "./random";

// ---------------------------------------------------------------------------
// 定数（design.md「基本ルール」）
// ---------------------------------------------------------------------------

/** スタートのマス番号。全員ここから始める。 */
export const START_INDEX = 0;
/** ゴールのマス番号（最後のマス）。ここに着くかこれを超えたらゴール。 */
export const GOAL_INDEX = BOARD_SIZE - 1;
/** 開始時のコイン枚数。 */
export const INITIAL_COINS = 3;
/** 開始時の拒否権トークン数。 */
export const INITIAL_VETO_TOKENS = 1;
/** 最少人数。 */
export const MIN_PLAYERS = 2;
/** MVP の最大人数（design.md では 6 人まで想定。MVP は 4 人）。 */
export const MAX_PLAYERS = 4;
/** プレイヤー名の最大文字数（仕様に記載がないため仮の値）。 */
export const MAX_PLAYER_NAME_LENGTH = 10;
/** プレイヤーが提案したルールに振る最初の番号（R1〜R3 は初期ルール）。 */
export const FIRST_PLAYER_RULE_NUMBER = 4;

const TILE_COLORS = tileColorSchema.options;

// ---------------------------------------------------------------------------
// 盤面
// ---------------------------------------------------------------------------

/** 1 マス。特殊マスなどは今後ここに項目を足す。 */
export interface Tile {
  color: TileColor;
}

/**
 * 30 マス・4 色の盤面を作る。
 * 色の偏りで特定の色のルールが極端に強く（弱く）ならないよう、
 * 各色の枚数をそろえて（30 マスなら 7〜8 枚ずつ）からシャッフルする。
 */
export function createBoard(rng: Rng, size: number = BOARD_SIZE): Tile[] {
  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError(`盤面のマス数は 1 以上の整数である必要があります: ${size}`);
  }
  const colors: TileColor[] = Array.from(
    { length: size },
    (_, i) => TILE_COLORS[i % TILE_COLORS.length] as TileColor,
  );
  return shuffle(colors, rng).map((color) => ({ color }));
}

// ---------------------------------------------------------------------------
// プレイヤー
// ---------------------------------------------------------------------------

export interface Player {
  id: PlayerId;
  name: string;
  /** マス番号（0〜29）。 */
  position: number;
  coins: number;
  /** 残りの拒否権トークン数。 */
  vetoTokens: number;
}

// ---------------------------------------------------------------------------
// ルールブック
// ---------------------------------------------------------------------------

/**
 * 初期ルール（ルールブックの 1〜3 条）。
 * サイコロで進むこととゴール・ラウンド上限による勝利は DSL では表さず、エンジンに組み込む。
 * そのためプレイヤーのルールとは別に持ち、有効ルールの上限（8 つ）にも数えない。
 */
export interface BaseRule {
  id: "R1" | "R2" | "R3";
  text: string;
}

export const BASE_RULES: readonly BaseRule[] = [
  { id: "R1", text: "手番ではサイコロ（1〜6）を振り、出た目だけ進む。" },
  { id: "R2", text: "最初にゴールに着いた人が勝ち。" },
  { id: "R3", text: "12 ラウンド終了時は、最も先に進んでいる人が勝ち。" },
];

/** 可決されたプレイヤーのルール。 */
export interface RuleEntry {
  rule: Rule;
  /** 可決されたラウンド。 */
  passedRound: number;
  /** 有効になるラウンド（可決の次のラウンド）。 */
  activeFromRound: number;
}

/** 有効でなくなったルール（廃止・期間切れ）。ルールブック画面とリザルトの年表で使う。 */
export interface RetiredRuleEntry extends RuleEntry {
  retiredRound: number;
  reason: "repealed" | "expired";
}

// ---------------------------------------------------------------------------
// イベントログ
// ---------------------------------------------------------------------------

/** ルールの発動に関わるイベントに付ける情報。ルール以外（初期ルール）による処理では付かない。 */
export interface RuleSource {
  ruleId: RuleId;
  /** 連鎖の深さ。最初の出来事から直接発動したものが 1。最大 3（design.md）。 */
  depth: number;
}

/**
 * 盤面で起きたことの記録。アプリはこれを順に再生して演出する。
 * 同じ状態・同じ乱数なら同じログになる。
 */
export type GameEvent =
  | { type: "game_started"; playerIds: PlayerId[] }
  | { type: "round_started"; round: number }
  | { type: "turn_started"; round: number; playerId: PlayerId }
  | { type: "dice_rolled"; playerId: PlayerId; value: number }
  | { type: "roll_modified"; playerId: PlayerId; from: number; to: number; source: RuleSource }
  | {
      type: "rule_triggered";
      ruleId: RuleId;
      category: Category;
      playerId: PlayerId | null;
      depth: number;
    }
  | { type: "chain_limit_reached"; ruleId: RuleId; depth: number }
  | {
      type: "moved";
      playerId: PlayerId;
      from: number;
      to: number;
      source?: RuleSource;
    }
  | {
      type: "swapped";
      playerId: PlayerId;
      otherId: PlayerId;
      source: RuleSource;
    }
  | {
      type: "tile_color_changed";
      index: number;
      from: TileColor;
      to: TileColor;
      source: RuleSource;
    }
  | { type: "coins_changed"; playerId: PlayerId; from: number; to: number; source?: RuleSource }
  | {
      type: "coins_transferred";
      fromId: PlayerId;
      toId: PlayerId;
      amount: number;
      source?: RuleSource;
    }
  | { type: "rule_expired"; ruleId: RuleId; round: number }
  | {
      type: "game_ended";
      round: number;
      winnerIds: PlayerId[];
      reason: "goal" | "round_limit";
    };

export type GameEventType = GameEvent["type"];

// ---------------------------------------------------------------------------
// ゲーム状態
// ---------------------------------------------------------------------------

/** 1 ラウンドの 4 フェーズ（移動 → 提案 → 投票 → 施行）と、決着後。 */
export type Phase = "move" | "propose" | "vote" | "enact" | "finished";

export interface GameResult {
  /** 勝者。同率の扱いは T04・T05 で決める。 */
  winnerIds: PlayerId[];
  reason: "goal" | "round_limit";
}

export interface GameState {
  /** 盤面。添字がマス番号。 */
  board: Tile[];
  /** 手番順に並んだプレイヤー。 */
  players: Player[];
  /** 現在のラウンド（1 始まり、最大 12）。 */
  round: number;
  phase: Phase;
  /** 移動フェーズで次に振るプレイヤーの添字（players の添字）。 */
  turnIndex: number;
  /** 有効なプレイヤーのルール（可決順。後ろほど新しい）。 */
  activeRules: RuleEntry[];
  retiredRules: RetiredRuleEntry[];
  /** 次に可決したルールに振る番号（R4 から）。 */
  nextRuleNumber: number;
  result: GameResult | null;
  log: GameEvent[];
}

// ---------------------------------------------------------------------------
// 初期化
// ---------------------------------------------------------------------------

export const gameSetupSchema = z.strictObject({
  players: z
    .array(
      z.strictObject({
        name: z
          .string()
          .trim()
          .min(1, "名前が空です")
          .max(MAX_PLAYER_NAME_LENGTH, `名前は ${MAX_PLAYER_NAME_LENGTH} 文字までです`),
      }),
    )
    .min(MIN_PLAYERS, `プレイヤーは ${MIN_PLAYERS} 人以上必要です`)
    .max(MAX_PLAYERS, `プレイヤーは ${MAX_PLAYERS} 人までです`)
    .refine((ps) => new Set(ps.map((p) => p.name)).size === ps.length, {
      message: "同じ名前のプレイヤーがいます",
    }),
});
export type GameSetup = z.infer<typeof gameSetupSchema>;

/**
 * ゲームの初期状態を作る。盤面の色は注入された乱数で決まる。
 * setup は信用しない値でもよい（スキーマで検査し、合わなければ例外を投げる）。
 * 入力を画面やサーバーで検査したいときは gameSetupSchema.safeParse を先に使う。
 */
export function createInitialState(setup: GameSetup, rng: Rng): GameState {
  const parsed = gameSetupSchema.parse(setup);
  const players: Player[] = parsed.players.map((p, i) => ({
    id: `player_${i + 1}` as PlayerId,
    name: p.name,
    position: START_INDEX,
    coins: INITIAL_COINS,
    vetoTokens: INITIAL_VETO_TOKENS,
  }));
  return {
    board: createBoard(rng),
    players,
    round: 1,
    phase: "move",
    turnIndex: 0,
    activeRules: [],
    retiredRules: [],
    nextRuleNumber: FIRST_PLAYER_RULE_NUMBER,
    result: null,
    log: [
      { type: "game_started", playerIds: players.map((p) => p.id) },
      { type: "round_started", round: 1 },
    ],
  };
}

/** そのラウンドにルールを提案する手番のプレイヤー（持ち回り）。 */
export function proposerOf(state: Pick<GameState, "players" | "round">): Player {
  const n = state.players.length;
  if (n === 0) throw new Error("プレイヤーがいません");
  const player = state.players[(state.round - 1) % n];
  if (!player) throw new Error(`手番のプレイヤーが見つかりません（ラウンド ${state.round}）`);
  return player;
}

/** そのラウンドで有効なルール（可決の次のラウンドから、期間内のもの）。可決順に並ぶ。 */
export function rulesInEffect(state: Pick<GameState, "activeRules" | "round">): RuleEntry[] {
  return state.activeRules.filter((e) => {
    if (state.round < e.activeFromRound) return false;
    const d = e.rule.duration;
    return d === "permanent" || state.round < e.activeFromRound + d.rounds;
  });
}
