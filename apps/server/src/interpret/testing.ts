// テスト用の共通データ。本物のプレイヤー名は使わない（docs/security-guidelines.md）。

import type { Rule } from "@rulebook-war/engine";
import type { ValidatedInterpretRequest } from "./service";

export const SAMPLE_RULE: Rule = {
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

export function sampleRequest(
  overrides: Partial<ValidatedInterpretRequest> = {},
): ValidatedInterpretRequest {
  return {
    text: "青いマスに止まったら 2 マス進む",
    ruleId: "R5",
    author: "player_1",
    activeRules: [SAMPLE_RULE],
    players: [
      { id: "player_1", name: "テスト1" },
      { id: "player_2", name: "テスト2" },
      { id: "player_3", name: "テスト3" },
    ],
    ...overrides,
  };
}

/** Claude のツール出力として妥当な例（青マスで 2 マス進む）。 */
export function sampleOutput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    convertible: true,
    rule: {
      category: "move",
      trigger: "on_land",
      condition: { "tile.color": "blue" },
      effect: [{ action: "move", target: "self", amount: 2 }],
      duration: "permanent",
    },
    paraphrase: "青いマスに止まったら、2 マス進む。",
    issues: [],
    questions: [],
    ...overrides,
  };
}

/** Anthropic Messages API の応答の形（tool_use ブロック 1 つ）。 */
export function anthropicResponse(input: unknown, status = 200): Response {
  return new Response(
    JSON.stringify({
      id: "msg_test",
      type: "message",
      role: "assistant",
      content: [{ type: "tool_use", id: "toolu_test", name: "submit_interpretation", input }],
      stop_reason: "tool_use",
    }),
    { status, headers: { "content-type": "application/json" } },
  );
}
