// 解釈 API（POST /api/rules/interpret）の入出力のスキーマ。
// 端末からの入力も Claude の出力も信用しない。どちらもここのスキーマで検証してから使う。

import { z } from "zod";
import {
  MAX_ACTIVE_RULES,
  MAX_EFFECTS_PER_RULE,
  MAX_RULE_TEXT_LENGTH,
  categorySchema,
  conditionSchema,
  durationSchema,
  effectSchema,
  playerIdSchema,
  ruleIdSchema,
  triggerSchema,
  type Rule,
} from "@rulebook-war/engine";

// ---------------------------------------------------------------------------
// リクエスト（端末 → サーバー）
// ---------------------------------------------------------------------------

/** MVP のプレイヤー人数（design.md「MVP は 4 人まで」）。 */
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
/** プレイヤー名（ニックネーム）の最大文字数。 */
export const MAX_PLAYER_NAME_LENGTH = 10;

export const interpretPlayerSchema = z.strictObject({
  id: playerIdSchema,
  name: z
    .string()
    .trim()
    .min(1, "プレイヤー名が空です")
    .max(MAX_PLAYER_NAME_LENGTH, `プレイヤー名は ${MAX_PLAYER_NAME_LENGTH} 文字までです`),
});

/**
 * 解釈 API の入力。
 * - text: 提案文（140 文字以内）
 * - ruleId / author: 新しいルールに付ける ID と提案者。採番は端末（エンジン）が行う。
 * - activeRules: 現在有効なルール（初期ルール R1〜R3 は含めない）。中身は validateRuleSet で別途検査する。
 * - players: 参加プレイヤー。名前は「名指し」の検出のために Claude に渡す。
 */
export const interpretRequestSchema = z
  .strictObject({
    text: z
      .string()
      .trim()
      .min(1, "提案文が空です")
      .max(MAX_RULE_TEXT_LENGTH, `提案文は ${MAX_RULE_TEXT_LENGTH} 文字までです`),
    ruleId: ruleIdSchema,
    author: playerIdSchema,
    activeRules: z.array(z.unknown()).max(MAX_ACTIVE_RULES),
    players: z.array(interpretPlayerSchema).min(MIN_PLAYERS).max(MAX_PLAYERS),
  })
  .superRefine((req, ctx) => {
    const ids = req.players.map((p) => p.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        path: ["players"],
        message: "プレイヤー ID が重複しています",
      });
    }
    if (!ids.includes(req.author)) {
      ctx.addIssue({
        code: "custom",
        path: ["author"],
        message: "提案者がプレイヤー一覧にいません",
      });
    }
  });
export type InterpretRequest = z.infer<typeof interpretRequestSchema>;
export type InterpretPlayer = z.infer<typeof interpretPlayerSchema>;

// ---------------------------------------------------------------------------
// Claude の出力（tool use の input）
// ---------------------------------------------------------------------------

/**
 * Claude に作らせるルールの下書き。id・author・text・priority は Claude に任せず、
 * サーバーが信頼できる値で埋める（priority はカテゴリから決まる）。
 */
export const ruleDraftSchema = z.strictObject({
  category: categorySchema,
  trigger: triggerSchema,
  condition: conditionSchema.optional(),
  effect: z.array(effectSchema).min(1).max(MAX_EFFECTS_PER_RULE),
  duration: durationSchema,
});
export type RuleDraft = z.infer<typeof ruleDraftSchema>;

const shortText = (max: number) => z.string().trim().min(1).max(max);

/** Claude が指摘する問題（既存ルールとの矛盾・抜け穴・制約違反など）。 */
export const interpretIssueSchema = z.strictObject({
  severity: z.enum(["error", "warning"]),
  message: shortText(200),
  suggestion: shortText(200).optional(),
});
export type InterpretIssue = z.infer<typeof interpretIssueSchema>;

/** 提案者に選ばせる質問の選択肢。選ばれた選択肢の rule が最終的なルールになる。 */
export const questionOptionDraftSchema = z.strictObject({
  label: shortText(60),
  paraphrase: shortText(120),
  rule: ruleDraftSchema,
});

export const questionDraftSchema = z.strictObject({
  question: shortText(100),
  options: z.array(questionOptionDraftSchema).min(2).max(4),
});

/**
 * 変換ツール（submit_interpretation）の入力。
 * convertible が false のときは reason に理由を書き、rule は省く。
 */
export const interpretationOutputSchema = z.strictObject({
  convertible: z.boolean(),
  reason: shortText(200).optional(),
  rule: ruleDraftSchema.optional(),
  paraphrase: shortText(120).optional(),
  issues: z.array(interpretIssueSchema).max(5).default([]),
  questions: z.array(questionDraftSchema).max(2).default([]),
});
export type InterpretationOutput = z.infer<typeof interpretationOutputSchema>;

// ---------------------------------------------------------------------------
// レスポンス（サーバー → 端末）
// ---------------------------------------------------------------------------

export interface InterpretQuestionOption {
  label: string;
  paraphrase: string;
  rule: Rule;
}

export interface InterpretQuestion {
  question: string;
  options: InterpretQuestionOption[];
}

/** どこで解釈したか。mock は API キーが無いときのモック応答。 */
export type InterpretSource = "claude" | "mock";

export type InterpretResponse =
  | {
      status: "ok";
      source: InterpretSource;
      /** 既定の解釈。questions があれば、提案者が選んだ選択肢の rule で置き換える。 */
      rule: Rule;
      /** 「つまり、こういうルールですか？」として見せる言い換え。 */
      paraphrase: string;
      issues: InterpretIssue[];
      questions: InterpretQuestion[];
    }
  | {
      /** DSL に変換できなかった。提案者に言い換えを求める。 */
      status: "rejected";
      source: InterpretSource;
      reason: string;
      issues: InterpretIssue[];
    };
