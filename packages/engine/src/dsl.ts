// ルール DSL の型と zod スキーマ。
// プレイヤーの自然文は Claude が DSL に変換する。Claude の出力は信用せず、
// 必ずここのスキーマと validateRule / validateRuleSet で検査してからエンジンに渡す。
// MVP のカテゴリは 移動（move）・マス（tile）・資源（resource）の 3 つだけ。

import { z } from "zod";

// ---------------------------------------------------------------------------
// 定数（design.md「ルールの仕組み」の制約）
// ---------------------------------------------------------------------------

/** 1 回の効果で動かせるマス数の上限（絶対値）。 */
export const MAX_MOVE_AMOUNT = 6;
/** 1 回の効果で増減・譲渡できるコイン枚数の上限（絶対値）。 */
export const MAX_COIN_AMOUNT = 3;
/** 同時に有効にできるプレイヤーのルールの数（初期ルール R1〜R3 は含めない。state.ts の BASE_RULES を参照）。 */
export const MAX_ACTIVE_RULES = 8;
/** 提案文の最大文字数。 */
export const MAX_RULE_TEXT_LENGTH = 140;
/** 1 つのルールが持てる効果の数の上限。 */
export const MAX_EFFECTS_PER_RULE = 3;
/** 盤面のマス数。マス番号は 0〜29。 */
export const BOARD_SIZE = 30;
/** ゲームの最大ラウンド数（憲法）。 */
export const MAX_ROUNDS = 12;

/** カテゴリごとの優先度。大きいほど先に処理する。 */
export const CATEGORY_PRIORITY = {
  resource: 50,
  move: 30,
  tile: 20,
} as const;

// ---------------------------------------------------------------------------
// 基本の列挙
// ---------------------------------------------------------------------------

export const categorySchema = z.enum(["move", "tile", "resource"]);
export type Category = z.infer<typeof categorySchema>;

export const triggerSchema = z.enum(["on_roll", "on_land", "on_turn_start", "on_round_start"]);
export type Trigger = z.infer<typeof triggerSchema>;

export const tileColorSchema = z.enum(["red", "blue", "yellow", "green"]);
export type TileColor = z.infer<typeof tileColorSchema>;

/**
 * 効果の対象プレイヤー。特定のプレイヤーを名指しすることはできない（憲法）。
 * - self: トリガーを起こしたプレイヤー（手番のプレイヤー）
 * - player_behind / player_ahead: self のすぐ後ろ・すぐ前にいるプレイヤー
 * - first_place / last_place: 最も進んでいる・最も遅れているプレイヤー
 * - all: 全員、others: self 以外の全員
 */
export const targetSchema = z.enum([
  "self",
  "player_behind",
  "player_ahead",
  "first_place",
  "last_place",
  "all",
  "others",
]);
export type Target = z.infer<typeof targetSchema>;

/** 手番のプレイヤーを基準にした対象。on_round_start では手番がいないので使えない。 */
const SELF_RELATIVE_TARGETS: readonly Target[] = [
  "self",
  "player_behind",
  "player_ahead",
  "others",
];

// ---------------------------------------------------------------------------
// 条件
// ---------------------------------------------------------------------------

const intSchema = z.number().int();

/** 数値の比較。指定したものすべてを満たすとき真。 */
export const numberComparisonSchema = z
  .strictObject({
    eq: intSchema.optional(),
    gte: intSchema.optional(),
    lte: intSchema.optional(),
    in: z.array(intSchema).min(1).max(10).optional(),
  })
  .refine((c) => Object.values(c).some((v) => v !== undefined), {
    message: "比較条件を 1 つ以上指定してください",
  });
export type NumberComparison = z.infer<typeof numberComparisonSchema>;

/** 数値そのもの（＝ eq と同じ）か比較オブジェクト。 */
const numberConditionSchema = z.union([intSchema, numberComparisonSchema]);

/**
 * ルールの発動条件。指定したキーをすべて満たすとき真（AND）。
 * キーは design.md の例（`"tile.color": "red"`）に合わせたドット区切り。
 * ゲーム外の情報（天気・実名など）を表すキーは存在しないので、スキーマの段階で弾かれる。
 */
export const conditionSchema = z.strictObject({
  /** self が止まった（いる）マスの色。 */
  "tile.color": tileColorSchema.optional(),
  /** サイコロの出目（1〜6）。 */
  "roll.value": numberConditionSchema.optional(),
  /** サイコロの出目の偶奇。 */
  "roll.parity": z.enum(["even", "odd"]).optional(),
  /** self の順位。first / last、または 1 始まりの順位。 */
  "player.rank": z.union([z.enum(["first", "last"]), intSchema.min(1).max(6)]).optional(),
  /** self の所持コイン。 */
  "player.coins": numberConditionSchema.optional(),
  /** self の位置（マス番号）。 */
  "player.position": numberConditionSchema.optional(),
  /** 現在のラウンド（1 始まり）。 */
  round: numberConditionSchema.optional(),
});
export type Condition = z.infer<typeof conditionSchema>;

/** 手番のプレイヤーやサイコロを前提にする条件キー。 */
const SELF_CONDITION_KEYS = [
  "tile.color",
  "player.rank",
  "player.coins",
  "player.position",
] as const;
const ROLL_CONDITION_KEYS = ["roll.value", "roll.parity"] as const;

// ---------------------------------------------------------------------------
// 効果
// ---------------------------------------------------------------------------

const moveAmountSchema = intSchema
  .min(-MAX_MOVE_AMOUNT, `移動は ±${MAX_MOVE_AMOUNT} マスまでです`)
  .max(MAX_MOVE_AMOUNT, `移動は ±${MAX_MOVE_AMOUNT} マスまでです`)
  .refine((n) => n !== 0, { message: "0 マスの移動は指定できません" });

const coinAmountSchema = intSchema
  .min(-MAX_COIN_AMOUNT, `コインは ±${MAX_COIN_AMOUNT} 枚までです`)
  .max(MAX_COIN_AMOUNT, `コインは ±${MAX_COIN_AMOUNT} 枚までです`)
  .refine((n) => n !== 0, { message: "0 枚の増減は指定できません" });

const tileIndexSchema = intSchema.min(0).max(BOARD_SIZE - 1);

/** 前進（正）・後退（負）。 */
export const moveEffectSchema = z.strictObject({
  action: z.literal("move"),
  target: targetSchema,
  amount: moveAmountSchema,
});

/** self と target の位置を入れ替える。 */
export const swapPositionEffectSchema = z.strictObject({
  action: z.literal("swap_position"),
  target: z.enum(["player_behind", "player_ahead", "first_place", "last_place"]),
});

/** 指定したマス、または指定した色の次（前）のマスへ飛ぶ。 */
export const warpEffectSchema = z.strictObject({
  action: z.literal("warp"),
  target: targetSchema,
  to: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("tile"), index: tileIndexSchema }),
    z.strictObject({ kind: z.literal("next_color"), color: tileColorSchema }),
    z.strictObject({ kind: z.literal("prev_color"), color: tileColorSchema }),
  ]),
});

/**
 * サイコロの出目を変える（on_roll 専用）。
 * - add: value を足す（±6）
 * - set: 出目を value にする（1〜6）
 * - half: 半分にする（round で切り捨て・切り上げ）
 * - double: 2 倍にする
 */
export const modifyRollEffectSchema = z.discriminatedUnion("operation", [
  z.strictObject({
    action: z.literal("modify_roll"),
    operation: z.literal("add"),
    value: moveAmountSchema,
  }),
  z.strictObject({
    action: z.literal("modify_roll"),
    operation: z.literal("set"),
    value: intSchema.min(1).max(6),
  }),
  z.strictObject({
    action: z.literal("modify_roll"),
    operation: z.literal("half"),
    round: z.enum(["down", "up"]),
  }),
  z.strictObject({ action: z.literal("modify_roll"), operation: z.literal("double") }),
]);

/** もう 1 回サイコロを振り、その目だけ追加で進む（on_roll 専用）。 */
export const extraRollEffectSchema = z.strictObject({
  action: z.literal("extra_roll"),
});

/** マスの色を変える。tile は "current"（self がいるマス）かマス番号。 */
export const setTileColorEffectSchema = z.strictObject({
  action: z.literal("set_tile_color"),
  tile: z.union([z.literal("current"), tileIndexSchema]),
  color: tileColorSchema,
});

/** コインを増減する。 */
export const addCoinEffectSchema = z.strictObject({
  action: z.literal("add_coin"),
  target: targetSchema,
  amount: coinAmountSchema,
});

/** from から to へコインを渡す。持っている分しか渡せない（エンジン側で処理する）。 */
export const transferCoinEffectSchema = z
  .strictObject({
    action: z.literal("transfer_coin"),
    from: targetSchema,
    to: targetSchema,
    amount: intSchema
      .min(1, "譲渡は 1 枚以上です")
      .max(MAX_COIN_AMOUNT, `コインは ±${MAX_COIN_AMOUNT} 枚までです`),
  })
  .refine((e) => e.from !== e.to, { message: "同じ対象どうしでは譲渡できません", path: ["to"] });

// modify_roll は operation で分かれるため、discriminatedUnion の入れ子を避けて union にする。
export const effectSchema = z.union([
  moveEffectSchema,
  swapPositionEffectSchema,
  warpEffectSchema,
  modifyRollEffectSchema,
  extraRollEffectSchema,
  setTileColorEffectSchema,
  addCoinEffectSchema,
  transferCoinEffectSchema,
]);
export type Effect = z.infer<typeof effectSchema>;
export type EffectAction = Effect["action"];

/** カテゴリごとに使える効果。 */
export const CATEGORY_ACTIONS: Record<Category, readonly EffectAction[]> = {
  move: ["move", "swap_position", "warp", "modify_roll", "extra_roll"],
  tile: ["set_tile_color"],
  resource: ["add_coin", "transfer_coin"],
};

/** サイコロを振った直後にしか意味のない効果。 */
const ROLL_ONLY_ACTIONS: readonly EffectAction[] = ["modify_roll", "extra_roll"];

// ---------------------------------------------------------------------------
// 期間とルール本体
// ---------------------------------------------------------------------------

/** permanent（廃止されるまで）か、可決後に有効になってからのラウンド数。 */
export const durationSchema = z.union([
  z.literal("permanent"),
  z.strictObject({ rounds: intSchema.min(1).max(MAX_ROUNDS) }),
]);
export type Duration = z.infer<typeof durationSchema>;

export const ruleIdSchema = z
  .string()
  .regex(/^R[1-9][0-9]{0,2}$/, "ルール ID は R4 のような形式です");
export const playerIdSchema = z
  .string()
  .regex(/^player_[1-6]$/, "プレイヤー ID は player_1〜player_6 です");
export type RuleId = z.infer<typeof ruleIdSchema>;
export type PlayerId = z.infer<typeof playerIdSchema>;

export const ruleSchema = z.strictObject({
  id: ruleIdSchema,
  author: playerIdSchema,
  text: z
    .string()
    .trim()
    .min(1, "ルール文が空です")
    .max(MAX_RULE_TEXT_LENGTH, `ルール文は ${MAX_RULE_TEXT_LENGTH} 文字までです`),
  category: categorySchema,
  trigger: triggerSchema,
  condition: conditionSchema.optional(),
  effect: z
    .array(effectSchema)
    .min(1, "効果が 1 つもありません")
    .max(MAX_EFFECTS_PER_RULE, `効果は ${MAX_EFFECTS_PER_RULE} つまでです`),
  priority: intSchema,
  duration: durationSchema,
});
export type Rule = z.infer<typeof ruleSchema>;

// ---------------------------------------------------------------------------
// 検証
// ---------------------------------------------------------------------------

export interface RuleIssue {
  /** 問題のある場所（例: ["effect", 0, "amount"]）。ルール全体なら空配列。 */
  path: (string | number)[];
  message: string;
}

export type ValidateResult<T> = { ok: true; value: T } | { ok: false; issues: RuleIssue[] };

function zodIssues(error: z.ZodError): RuleIssue[] {
  return error.issues.map((i) => ({
    path: i.path.map((p) => (typeof p === "number" ? p : String(p))),
    message: i.message,
  }));
}

/** スキーマでは表しにくい、項目どうしの組み合わせの制約を検査する。 */
function semanticIssues(rule: Rule): RuleIssue[] {
  const issues: RuleIssue[] = [];

  const expectedPriority = CATEGORY_PRIORITY[rule.category];
  if (rule.priority !== expectedPriority) {
    issues.push({
      path: ["priority"],
      message: `カテゴリ ${rule.category} の優先度は ${expectedPriority} です`,
    });
  }

  const allowed = CATEGORY_ACTIONS[rule.category];
  const noActor = rule.trigger === "on_round_start";

  rule.effect.forEach((effect, i) => {
    if (!allowed.includes(effect.action)) {
      issues.push({
        path: ["effect", i, "action"],
        message: `効果 ${effect.action} はカテゴリ ${rule.category} では使えません`,
      });
    }
    if (ROLL_ONLY_ACTIONS.includes(effect.action) && rule.trigger !== "on_roll") {
      issues.push({
        path: ["effect", i, "action"],
        message: `効果 ${effect.action} はトリガー on_roll でしか使えません`,
      });
    }
    if (noActor) {
      const targets: [string, Target][] = [];
      if ("target" in effect) targets.push(["target", effect.target]);
      if (effect.action === "transfer_coin") {
        targets.push(["from", effect.from], ["to", effect.to]);
      }
      for (const [key, t] of targets) {
        if (SELF_RELATIVE_TARGETS.includes(t)) {
          issues.push({
            path: ["effect", i, key],
            message: `on_round_start には手番のプレイヤーがいないので、対象 ${t} は使えません`,
          });
        }
      }
      if (effect.action === "swap_position") {
        issues.push({
          path: ["effect", i, "action"],
          message: "on_round_start には手番のプレイヤーがいないので、位置交換は使えません",
        });
      }
      if (effect.action === "set_tile_color" && effect.tile === "current") {
        issues.push({
          path: ["effect", i, "tile"],
          message: "on_round_start には手番のプレイヤーがいないので、current は使えません",
        });
      }
    }
  });

  if (rule.condition) {
    if (noActor) {
      for (const key of SELF_CONDITION_KEYS) {
        if (rule.condition[key] !== undefined) {
          issues.push({
            path: ["condition", key],
            message: `on_round_start には手番のプレイヤーがいないので、条件 ${key} は使えません`,
          });
        }
      }
    }
    if (rule.trigger !== "on_roll" && rule.trigger !== "on_land") {
      for (const key of ROLL_CONDITION_KEYS) {
        if (rule.condition[key] !== undefined) {
          issues.push({
            path: ["condition", key],
            message: `条件 ${key} はトリガー on_roll か on_land でしか使えません`,
          });
        }
      }
    }
  }

  return issues;
}

/**
 * 1 つのルールを検証する。入力は信用しない値（Claude の出力など）を想定し unknown で受ける。
 * スキーマに合わない場合はスキーマの問題だけを返し、合う場合は組み合わせの制約も検査する。
 */
export function validateRule(input: unknown): ValidateResult<Rule> {
  const parsed = ruleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, issues: zodIssues(parsed.error) };
  }
  const issues = semanticIssues(parsed.data);
  return issues.length > 0 ? { ok: false, issues } : { ok: true, value: parsed.data };
}

/**
 * 同時に有効なルールの集合を検証する（個々のルールの検証に加え、件数上限と ID の重複）。
 * 廃止セット提案などで 9 つ目を足す処理は T06 で扱う。
 */
export function validateRuleSet(input: unknown): ValidateResult<Rule[]> {
  if (!Array.isArray(input)) {
    return { ok: false, issues: [{ path: [], message: "ルールの一覧は配列である必要があります" }] };
  }
  const issues: RuleIssue[] = [];
  if (input.length > MAX_ACTIVE_RULES) {
    issues.push({
      path: [],
      message: `同時に有効なルールは ${MAX_ACTIVE_RULES} つまでです（現在 ${input.length} つ）`,
    });
  }
  const rules: Rule[] = [];
  const seen = new Set<string>();
  input.forEach((item, i) => {
    const r = validateRule(item);
    if (!r.ok) {
      issues.push(...r.issues.map((issue) => ({ ...issue, path: [i, ...issue.path] })));
      return;
    }
    if (seen.has(r.value.id)) {
      issues.push({ path: [i, "id"], message: `ルール ID ${r.value.id} が重複しています` });
    }
    seen.add(r.value.id);
    rules.push(r.value);
  });
  return issues.length > 0 ? { ok: false, issues } : { ok: true, value: rules };
}
