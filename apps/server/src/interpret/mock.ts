// API キーが無いときに Claude の代わりに返すモック応答。
// 開発・テスト・画面づくり（T14 など）で、確認画面の各パターンを再現できるようにする。
// 本物の変換ではなく、提案文のキーワードだけで決まった形の結果を返す。

import type { TileColor } from "@rulebook-war/engine";
import type { InterpretationOutput, RuleDraft } from "./schema";

const COLOR_WORDS: [TileColor, string, string][] = [
  ["red", "赤", "赤"],
  ["blue", "青", "青"],
  ["yellow", "黄", "黄"],
  ["green", "緑", "緑"],
];

function findColor(text: string): { color: TileColor; label: string } | null {
  for (const [color, word, label] of COLOR_WORDS) {
    if (text.includes(word)) return { color, label };
  }
  return null;
}

const NEGATIVE_WORDS = ["戻", "下が", "後退", "失", "減", "払", "没収"];
const REJECT_WORDS = ["勝ち", "勝利", "負け", "天気", "投票", "拒否権"];

/**
 * 提案文のキーワードからモックの解釈結果を作る。
 * - 「勝ち」「天気」「投票」「拒否権」など → 変換不可（MVP の対象外・憲法違反の例）
 * - 「1 位」 → 提案者への質問つき（止まった人が 1 位のときか、その時点の 1 位の人か）
 * - 「交換」 → 止まったら後ろの人と位置を交換
 * - 「コイン」 → 止まったらコインを 1 枚増減
 * - それ以外 → 止まったら 1 マス進む（戻る）
 * 色の名前があれば、そのマスに止まったときだけ発動する。
 */
export function mockInterpretation(text: string): InterpretationOutput {
  if (REJECT_WORDS.some((w) => text.includes(w))) {
    return {
      convertible: false,
      reason:
        "（モック）勝利条件・投票・拒否権・ゲーム外の情報に関わるルールは、今のバージョンでは作れません。",
      issues: [],
      questions: [],
    };
  }

  const color = findColor(text);
  const negative = NEGATIVE_WORDS.some((w) => text.includes(w));
  const where = color ? `${color.label}マスに止まったら` : "マスに止まったら";
  const condition = color ? { "tile.color": color.color } : undefined;
  const base = { trigger: "on_land", duration: "permanent" } as const;
  const withCondition = (draft: Omit<RuleDraft, "condition">): RuleDraft =>
    condition ? { ...draft, condition } : draft;

  if (/[1１一]位/.test(text)) {
    const selfIsFirst: RuleDraft = {
      ...base,
      category: "resource",
      condition: { ...condition, "player.rank": "first" },
      effect: [{ action: "add_coin", target: "self", amount: 1 }],
    };
    const firstPlace: RuleDraft = withCondition({
      ...base,
      category: "resource",
      effect: [{ action: "add_coin", target: "first_place", amount: 1 }],
    });
    return {
      convertible: true,
      rule: selfIsFirst,
      paraphrase: `（モック）1 位の人が${where}、コインを 1 枚もらう。`,
      issues: [],
      questions: [
        {
          question: "コインをもらうのは誰ですか？",
          options: [
            {
              label: "止まった人が 1 位のときだけ",
              paraphrase: `（モック）1 位の人が${where}、その人がコインを 1 枚もらう。`,
              rule: selfIsFirst,
            },
            {
              label: "誰かが止まったら 1 位の人",
              paraphrase: `（モック）誰かが${where}、その時点の 1 位の人がコインを 1 枚もらう。`,
              rule: firstPlace,
            },
          ],
        },
      ],
    };
  }

  if (text.includes("交換")) {
    return {
      convertible: true,
      rule: withCondition({
        ...base,
        category: "move",
        effect: [{ action: "swap_position", target: "player_behind" }],
      }),
      paraphrase: `（モック）${where}、すぐ後ろの人と位置を交換する。`,
      issues: [],
      questions: [],
    };
  }

  if (text.includes("コイン")) {
    const amount = negative ? -1 : 1;
    return {
      convertible: true,
      rule: withCondition({
        ...base,
        category: "resource",
        effect: [{ action: "add_coin", target: "self", amount }],
      }),
      paraphrase: `（モック）${where}、コインを 1 枚${negative ? "失う" : "もらう"}。`,
      issues: [],
      questions: [],
    };
  }

  const amount = negative ? -1 : 1;
  return {
    convertible: true,
    rule: withCondition({
      ...base,
      category: "move",
      effect: [{ action: "move", target: "self", amount }],
    }),
    paraphrase: `（モック）${where}、1 マス${negative ? "戻る" : "進む"}。`,
    issues: color
      ? []
      : [
          {
            severity: "warning",
            message: "（モック）すべてのマスで発動するので、毎ターン必ず発動します。",
          },
        ],
    questions: [],
  };
}
