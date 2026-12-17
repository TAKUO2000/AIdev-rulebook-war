import { describe, expect, it } from "vitest";
import app, { createApp, type Env } from "./index";
import type { FetchLike } from "./interpret/anthropic";
import { SAMPLE_RULE, anthropicResponse, sampleOutput } from "./interpret/testing";

describe("GET /api/health", () => {
  it("ok とエンジンのバージョンを返す", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, engineVersion: "0.0.0" });
  });

  it("存在しないパスは 404", async () => {
    const res = await app.request("/api/unknown");
    expect(res.status).toBe(404);
  });
});

// テスト用のダミー値。本物のキーではない。
const DUMMY_KEY = "test-dummy-key";

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    text: "青いマスに止まったら 2 マス進む",
    ruleId: "R5",
    author: "player_1",
    activeRules: [SAMPLE_RULE],
    players: [
      { id: "player_1", name: "テスト1" },
      { id: "player_2", name: "テスト2" },
    ],
    ...overrides,
  };
}

function post(body: unknown, env: Env = {}, target = app) {
  return target.request(
    "/api/rules/interpret",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    },
    env,
  );
}

interface ErrorJson {
  error: { code: string; message: string; issues?: { path: unknown[]; message: string }[] };
}

describe("POST /api/rules/interpret（モック）", () => {
  it("API キーが無ければモックで解釈して 200 を返す", async () => {
    const res = await post(validBody({ text: "赤いマスで後ろの人と交換" }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json["status"]).toBe("ok");
    expect(json["source"]).toBe("mock");
    expect(json["rule"]).toMatchObject({ id: "R5", author: "player_1", priority: 30 });
  });

  it("変換できない提案は 200 で status: rejected", async () => {
    const res = await post(validBody({ text: "5 ラウンド目に 1 位なら勝ち" }));
    expect(res.status).toBe(200);
    expect(((await res.json()) as Record<string, unknown>)["status"]).toBe("rejected");
  });
});

describe("POST /api/rules/interpret（入力の検証）", () => {
  const cases: [string, unknown][] = [
    ["提案文が 141 文字", validBody({ text: "あ".repeat(141) })],
    ["提案文が空白だけ", validBody({ text: "   " })],
    ["プレイヤーが 1 人", validBody({ players: [{ id: "player_1", name: "テスト1" }] })],
    [
      "プレイヤーが 5 人",
      validBody({
        players: [1, 2, 3, 4, 5].map((n) => ({ id: `player_${n}`, name: `テスト${n}` })),
      }),
    ],
    [
      "プレイヤー ID の重複",
      validBody({
        players: [
          { id: "player_1", name: "テスト1" },
          { id: "player_1", name: "テスト2" },
        ],
      }),
    ],
    ["提案者がプレイヤーにいない", validBody({ author: "player_3" })],
    ["プレイヤー名が 11 文字", validBody({ players: [{ id: "player_1", name: "あ".repeat(11) }] })],
    ["ルール ID の形式", validBody({ ruleId: "rule-5" })],
    ["ルール ID が既存と重複", validBody({ ruleId: "R4" })],
    ["有効ルールが壊れている", validBody({ activeRules: [{ ...SAMPLE_RULE, priority: 99 }] })],
    ["有効ルールが 9 つ", validBody({ activeRules: Array.from({ length: 9 }, () => SAMPLE_RULE) })],
    ["知らない項目がある", { ...validBody(), extra: true }],
    ["配列", []],
  ];

  it.each(cases)("%s は 400", async (_name, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(((await res.json()) as ErrorJson).error.code).toBe("invalid_request");
  });

  it("JSON として読めなければ 400", async () => {
    const res = await post("{not json");
    expect(res.status).toBe(400);
    expect(((await res.json()) as ErrorJson).error.code).toBe("invalid_json");
  });

  it("本文が大きすぎれば 413", async () => {
    const res = await post(validBody({ text: "あ".repeat(40_000) }));
    expect(res.status).toBe(413);
  });

  it("GET は受け付けない", async () => {
    const res = await app.request("/api/rules/interpret");
    expect(res.status).toBe(404);
  });
});

describe("POST /api/rules/interpret（Claude API）", () => {
  const env: Env = { ANTHROPIC_API_KEY: DUMMY_KEY };

  it("キーがあれば Claude を呼び、source: claude で返す", async () => {
    let called = 0;
    const fetch: FetchLike = () => {
      called++;
      return Promise.resolve(anthropicResponse(sampleOutput()));
    };
    const res = await post(validBody(), env, createApp({ fetch }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(called).toBe(1);
    expect(json["source"]).toBe("claude");
    expect(json["rule"]).toMatchObject({ id: "R5", effect: [{ action: "move", amount: 2 }] });
  });

  it("入力が不正なら Claude を呼ばない", async () => {
    let called = 0;
    const fetch: FetchLike = () => {
      called++;
      return Promise.resolve(anthropicResponse(sampleOutput()));
    };
    await post(validBody({ text: "" }), env, createApp({ fetch }));
    expect(called).toBe(0);
  });

  it("Claude API のエラーは 502。応答にキーを含めない", async () => {
    const fetch: FetchLike = () => Promise.resolve(new Response("overloaded", { status: 529 }));
    const res = await post(validBody(), env, createApp({ fetch }));
    expect(res.status).toBe(502);
    const text = await res.text();
    expect(text).not.toContain(DUMMY_KEY);
    expect((JSON.parse(text) as ErrorJson).error.code).toBe("upstream_error");
  });

  it("タイムアウトは 504（端末は提案を取り下げてコインを返す）", async () => {
    const fetch: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          reject(init.signal?.reason instanceof Error ? init.signal.reason : new Error("abort"));
        });
      });
    const res = await post(validBody(), env, createApp({ fetch, timeoutMs: 10 }));
    expect(res.status).toBe(504);
    expect(((await res.json()) as ErrorJson).error.code).toBe("timeout");
  });

  it("Claude の出力が制約違反なら 200 で status: rejected", async () => {
    const fetch: FetchLike = () =>
      Promise.resolve(
        anthropicResponse(
          sampleOutput({
            rule: {
              category: "resource",
              trigger: "on_land",
              effect: [{ action: "add_coin", target: "self", amount: 99 }],
              duration: "permanent",
            },
          }),
        ),
      );
    const res = await post(validBody(), env, createApp({ fetch }));
    expect(res.status).toBe(200);
    expect(((await res.json()) as Record<string, unknown>)["status"]).toBe("rejected");
  });
});
