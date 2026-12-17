// Anthropic Messages API を fetch で呼ぶ最小限のクライアント。
// SDK は使わない（Workers のバンドルを小さく保ち、依存を増やさないため）。
// API キーはログやエラーメッセージに絶対に含めない。

import {
  INTERPRET_SYSTEM_PROMPT,
  INTERPRET_TOOL_NAME,
  buildInterpretUserMessage,
  interpretTool,
  type InterpretPromptInput,
} from "../prompts/interpret";

export const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
export const ANTHROPIC_VERSION = "2023-06-01";
/** 変換に使う既定のモデル。環境変数 ANTHROPIC_MODEL で上書きできる。 */
export const DEFAULT_INTERPRET_MODEL = "claude-sonnet-5-5";
/** 応答待ちの上限。超えたら提案は取り下げ（コイン返却）として扱う。 */
export const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_TOKENS = 2048;

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/** Claude 呼び出しの失敗。kind で端末への返し方を決める。 */
export class ClaudeCallError extends Error {
  constructor(
    readonly kind: "timeout" | "upstream" | "no_tool_use",
    message: string,
  ) {
    super(message);
    this.name = "ClaudeCallError";
  }
}

export interface ClaudeClientOptions {
  apiKey: string;
  model?: string | undefined;
  fetch?: FetchLike | undefined;
  timeoutMs?: number | undefined;
}

interface ToolUseBlock {
  type: "tool_use";
  name: string;
  input: unknown;
}

function isToolUseBlock(block: unknown): block is ToolUseBlock {
  return (
    typeof block === "object" &&
    block !== null &&
    (block as { type?: unknown }).type === "tool_use" &&
    typeof (block as { name?: unknown }).name === "string"
  );
}

/**
 * 提案を Claude に渡し、submit_interpretation ツールの input をそのまま（未検証で）返す。
 * 返り値は信用しない値なので、呼び出し側で必ず zod で検証すること。
 */
export async function callInterpretTool(
  input: InterpretPromptInput,
  options: ClaudeClientOptions,
): Promise<unknown> {
  const doFetch: FetchLike = options.fetch ?? ((url, init) => fetch(url, init));
  const body = {
    model: options.model ?? DEFAULT_INTERPRET_MODEL,
    max_tokens: MAX_TOKENS,
    system: INTERPRET_SYSTEM_PROMPT,
    tools: [interpretTool()],
    tool_choice: { type: "tool", name: INTERPRET_TOOL_NAME },
    messages: [{ role: "user", content: buildInterpretUserMessage(input) }],
  };

  let res: Response;
  try {
    res = await doFetch(ANTHROPIC_API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": options.apiKey,
        "anthropic-version": ANTHROPIC_VERSION,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      throw new ClaudeCallError("timeout", "Claude API の応答がタイムアウトしました");
    }
    throw new ClaudeCallError("upstream", "Claude API に接続できませんでした");
  }

  if (!res.ok) {
    // 応答本文には入力の一部が含まれることがあるので、ステータスだけを残す。
    throw new ClaudeCallError("upstream", `Claude API がエラーを返しました（HTTP ${res.status}）`);
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new ClaudeCallError("upstream", "Claude API の応答を JSON として読めませんでした");
  }

  const content = (json as { content?: unknown }).content;
  const block = Array.isArray(content)
    ? content.find((b) => isToolUseBlock(b) && b.name === INTERPRET_TOOL_NAME)
    : undefined;
  if (!isToolUseBlock(block)) {
    throw new ClaudeCallError("no_tool_use", "Claude API の応答に変換結果がありませんでした");
  }
  return block.input;
}
