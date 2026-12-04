// Cloudflare Workers ＋ Hono のエントリーポイント（雛形）。
// 無料枠（CPU 10ms/回）を意識し、重い計算はここに置かない。
import { Hono } from "hono";
import { ENGINE_VERSION } from "@rulebook-war/engine";

/** Workers の環境変数。キーが無い場合はモックで動かす（T07 で実装）。 */
export type Env = {
  ANTHROPIC_API_KEY?: string;
};

const app = new Hono<{ Bindings: Env }>();

app.get("/api/health", (c) => c.json({ ok: true, engineVersion: ENGINE_VERSION }));

export default app;
