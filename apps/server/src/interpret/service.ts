// 提案文を解釈し、端末に返すレスポンスを組み立てる。
// Claude（またはモック）の出力は信用せず、zod とエンジンの validateRule で検査してから返す。

import { CATEGORY_PRIORITY, validateRule, type Rule, type RuleIssue } from "@rulebook-war/engine";
import { callInterpretTool, type ClaudeClientOptions } from "./anthropic";
import { mockInterpretation } from "./mock";
import {
  interpretationOutputSchema,
  type InterpretIssue,
  type InterpretQuestion,
  type InterpretRequest,
  type InterpretResponse,
  type InterpretSource,
  type RuleDraft,
} from "./schema";

/** 検証済みの入力（activeRules も validateRuleSet を通したもの）。 */
export interface ValidatedInterpretRequest extends Omit<InterpretRequest, "activeRules"> {
  activeRules: Rule[];
}

export interface InterpretDeps {
  /** 未設定ならモックで解釈する。 */
  claude?: Omit<ClaudeClientOptions, "apiKey"> & { apiKey?: string | undefined };
}

/** Claude の出力が壊れていたときに提案者へ見せる理由。 */
const INVALID_OUTPUT_REASON =
  "ルールの形にうまく変換できませんでした。もう少し具体的に書き直してください。";

function formatEngineIssue(issue: RuleIssue): InterpretIssue {
  const where = issue.path.length > 0 ? `（${issue.path.join(".")}）` : "";
  return { severity: "error", message: `${issue.message}${where}` };
}

/** 下書きに、サーバーが決める項目（ID・提案者・原文・優先度）を埋めてエンジンの検証にかける。 */
function completeRule(
  draft: RuleDraft,
  req: ValidatedInterpretRequest,
): { ok: true; rule: Rule } | { ok: false; issues: InterpretIssue[] } {
  const candidate = {
    id: req.ruleId,
    author: req.author,
    text: req.text,
    category: draft.category,
    trigger: draft.trigger,
    ...(draft.condition !== undefined ? { condition: draft.condition } : {}),
    effect: draft.effect,
    priority: CATEGORY_PRIORITY[draft.category],
    duration: draft.duration,
  };
  const result = validateRule(candidate);
  return result.ok
    ? { ok: true, rule: result.value }
    : { ok: false, issues: result.issues.map(formatEngineIssue) };
}

/**
 * Claude（またはモック）の生の出力を検証し、端末に返す形にする。
 * 純粋関数なので、Claude を呼ばずにテストできる。
 */
export function buildInterpretResponse(
  raw: unknown,
  req: ValidatedInterpretRequest,
  source: InterpretSource,
): InterpretResponse {
  const parsed = interpretationOutputSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "rejected", source, reason: INVALID_OUTPUT_REASON, issues: [] };
  }
  const out = parsed.data;

  if (!out.convertible) {
    return {
      status: "rejected",
      source,
      reason: out.reason ?? INVALID_OUTPUT_REASON,
      issues: out.issues,
    };
  }
  if (!out.rule || !out.paraphrase) {
    return { status: "rejected", source, reason: INVALID_OUTPUT_REASON, issues: out.issues };
  }

  const main = completeRule(out.rule, req);
  if (!main.ok) {
    return {
      status: "rejected",
      source,
      reason: "ルールの制約を満たさない内容になりました。数値や対象を見直して書き直してください。",
      issues: [...out.issues, ...main.issues],
    };
  }

  // 選択肢のうち、検証に通らないものは捨てる。2 つ未満になった質問は出さない。
  const questions: InterpretQuestion[] = [];
  for (const q of out.questions) {
    const options = q.options.flatMap((o) => {
      const r = completeRule(o.rule, req);
      return r.ok ? [{ label: o.label, paraphrase: o.paraphrase, rule: r.rule }] : [];
    });
    if (options.length >= 2) questions.push({ question: q.question, options });
  }

  return {
    status: "ok",
    source,
    rule: main.rule,
    paraphrase: out.paraphrase,
    issues: out.issues,
    questions,
  };
}

/** 提案を解釈する。API キーがあれば Claude を呼び、無ければモックで解釈する。 */
export async function interpretProposal(
  req: ValidatedInterpretRequest,
  deps: InterpretDeps = {},
): Promise<InterpretResponse> {
  const apiKey = deps.claude?.apiKey;
  if (!apiKey) {
    return buildInterpretResponse(mockInterpretation(req.text), req, "mock");
  }
  const raw = await callInterpretTool(
    {
      text: req.text,
      author: req.author,
      players: req.players,
      activeRules: req.activeRules,
    },
    { ...deps.claude, apiKey },
  );
  return buildInterpretResponse(raw, req, "claude");
}
