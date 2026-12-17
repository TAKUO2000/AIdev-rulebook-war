// Cloudflare Workers ＋ Hono のエントリーポイント。
// 無料枠（CPU 10ms/回）を意識し、重い計算はここに置かない（Claude の応答待ちは CPU 時間に数えない）。
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { ENGINE_VERSION, validateRuleSet, type RuleIssue } from "@rulebook-war/engine";
import { ClaudeCallError, type FetchLike } from "./interpret/anthropic";
import { interpretRequestSchema } from "./interpret/schema";
import { interpretProposal } from "./interpret/service";

/** Workers の環境変数。ANTHROPIC_API_KEY は Secret。キーが無い場合はモックで動かす。 */
export type Env = {
  ANTHROPIC_API_KEY?: string;
  /** 変換に使うモデルを変えたいときだけ設定する。 */
  ANTHROPIC_MODEL?: string;
};

/** テストで外部 API 呼び出しを差し替えるための依存。 */
export interface AppDeps {
  fetch?: FetchLike;
  timeoutMs?: number;
}

/** リクエスト本文の上限（有効ルール 8 つ分を十分に収められる大きさ）。 */
const MAX_BODY_BYTES = 32 * 1024;

interface ErrorBody {
  error: { code: string; message: string; issues?: RuleIssue[] };
}

function errorBody(code: string, message: string, issues?: RuleIssue[]): ErrorBody {
  return { error: { code, message, ...(issues ? { issues } : {}) } };
}

export function createApp(deps: AppDeps = {}) {
  const app = new Hono<{ Bindings: Env }>();

  app.get("/api/health", (c) => c.json({ ok: true, engineVersion: ENGINE_VERSION }));

  /**
   * 提案文をルール DSL に解釈する。
   * 成功時は 200 で InterpretResponse（status: ok / rejected）を返す。
   * 入力の誤りは 400、Claude API の失敗は 502、タイムアウトは 504（提案は取り下げ・コイン返却）。
   */
  app.post(
    "/api/rules/interpret",
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) => c.json(errorBody("payload_too_large", "リクエストが大きすぎます"), 413),
    }),
    async (c) => {
      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        return c.json(errorBody("invalid_json", "JSON として読めませんでした"), 400);
      }

      const parsed = interpretRequestSchema.safeParse(body);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((i) => ({
          path: i.path.map((p) => (typeof p === "number" ? p : String(p))),
          message: i.message,
        }));
        return c.json(errorBody("invalid_request", "入力が正しくありません", issues), 400);
      }
      const req = parsed.data;

      const rules = validateRuleSet(req.activeRules);
      if (!rules.ok) {
        const issues = rules.issues.map((i) => ({ ...i, path: ["activeRules", ...i.path] }));
        return c.json(errorBody("invalid_request", "有効ルールが正しくありません", issues), 400);
      }
      if (rules.value.some((r) => r.id === req.ruleId)) {
        return c.json(
          errorBody("invalid_request", "ルール ID が既存のルールと重複しています", [
            { path: ["ruleId"], message: `${req.ruleId} は既に使われています` },
          ]),
          400,
        );
      }

      try {
        const result = await interpretProposal(
          { ...req, activeRules: rules.value },
          {
            claude: {
              apiKey: c.env?.ANTHROPIC_API_KEY,
              model: c.env?.ANTHROPIC_MODEL,
              fetch: deps.fetch,
              timeoutMs: deps.timeoutMs,
            },
          },
        );
        return c.json(result, 200);
      } catch (e) {
        if (e instanceof ClaudeCallError) {
          // 秘密や入力文を含めないよう、種類とメッセージだけをログに出す。
          console.warn(`interpret failed: ${e.kind}: ${e.message}`);
          return e.kind === "timeout"
            ? c.json(errorBody("timeout", "解釈に時間がかかりすぎました"), 504)
            : c.json(errorBody("upstream_error", "解釈に失敗しました"), 502);
        }
        throw e;
      }
    },
  );

  app.onError((_err, c) =>
    c.json(errorBody("internal_error", "サーバーでエラーが起きました"), 500),
  );

  return app;
}

const app = createApp();

export default app;
