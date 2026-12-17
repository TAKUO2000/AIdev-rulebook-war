import { describe, expect, it } from "vitest";
import { buildInterpretResponse, interpretProposal } from "./service";
import { sampleOutput, sampleRequest } from "./testing";

describe("buildInterpretResponse", () => {
  it("妥当な出力から、サーバーが ID・提案者・原文・優先度を埋めたルールを返す", () => {
    const req = sampleRequest();
    const res = buildInterpretResponse(sampleOutput(), req, "claude");
    expect(res.status).toBe("ok");
    if (res.status !== "ok") return;
    expect(res.source).toBe("claude");
    expect(res.rule).toEqual({
      id: "R5",
      author: "player_1",
      text: req.text,
      category: "move",
      trigger: "on_land",
      condition: { "tile.color": "blue" },
      effect: [{ action: "move", target: "self", amount: 2 }],
      priority: 30,
      duration: "permanent",
    });
    expect(res.paraphrase).toBe("青いマスに止まったら、2 マス進む。");
  });

  it("下書きに ID や優先度など余計な項目があれば受け付けない（Claude に決めさせない）", () => {
    const out = sampleOutput();
    const rule = { ...(out["rule"] as object), id: "R1", priority: 100 };
    const res = buildInterpretResponse({ ...out, rule }, sampleRequest(), "claude");
    expect(res.status).toBe("rejected");
  });

  it("スキーマに合わない出力は rejected（言い換えを求める）", () => {
    for (const raw of [null, "text", 42, {}, { convertible: "yes" }]) {
      const res = buildInterpretResponse(raw, sampleRequest(), "claude");
      expect(res.status).toBe("rejected");
    }
  });

  it("convertible が false なら理由をそのまま返す", () => {
    const res = buildInterpretResponse(
      { convertible: false, reason: "勝利条件は変えられません" },
      sampleRequest(),
      "claude",
    );
    expect(res).toEqual({
      status: "rejected",
      source: "claude",
      reason: "勝利条件は変えられません",
      issues: [],
    });
  });

  it("convertible なのに rule や paraphrase が無ければ rejected", () => {
    expect(
      buildInterpretResponse(sampleOutput({ rule: undefined }), sampleRequest(), "claude").status,
    ).toBe("rejected");
    expect(
      buildInterpretResponse(sampleOutput({ paraphrase: undefined }), sampleRequest(), "claude")
        .status,
    ).toBe("rejected");
  });

  it("移動 ±6 を超える数値は Claude が出してもエンジンの制約で弾く", () => {
    const out = sampleOutput({
      rule: {
        category: "move",
        trigger: "on_land",
        effect: [{ action: "move", target: "self", amount: 10 }],
        duration: "permanent",
      },
    });
    expect(buildInterpretResponse(out, sampleRequest(), "claude").status).toBe("rejected");
  });

  it("組み合わせの制約違反（on_land で modify_roll）は問題リスト付きで rejected", () => {
    const out = sampleOutput({
      rule: {
        category: "move",
        trigger: "on_land",
        effect: [{ action: "modify_roll", operation: "double" }],
        duration: "permanent",
      },
    });
    const res = buildInterpretResponse(out, sampleRequest(), "claude");
    expect(res.status).toBe("rejected");
    if (res.status !== "rejected") return;
    expect(res.issues.some((i) => i.message.includes("on_roll"))).toBe(true);
  });

  it("質問の選択肢のうち検証に通らないものは捨て、2 つ未満になった質問は出さない", () => {
    const ok = (amount: number) => ({
      label: `${amount} マス`,
      paraphrase: `${amount} マス進む。`,
      rule: {
        category: "move",
        trigger: "on_land",
        effect: [{ action: "move", target: "self", amount }],
        duration: "permanent",
      },
    });
    const bad = {
      ...ok(1),
      label: "上限超え",
      rule: { ...ok(1).rule, effect: [{ action: "add_coin", target: "self", amount: 1 }] },
    };
    const out = sampleOutput({
      questions: [
        { question: "何マス進みますか？", options: [ok(1), ok(2), bad] },
        { question: "残り 1 つになる質問", options: [ok(3), bad] },
      ],
    });
    const res = buildInterpretResponse(out, sampleRequest(), "claude");
    expect(res.status).toBe("ok");
    if (res.status !== "ok") return;
    expect(res.questions).toHaveLength(1);
    expect(res.questions[0]?.options.map((o) => o.label)).toEqual(["1 マス", "2 マス"]);
    expect(res.questions[0]?.options[0]?.rule.id).toBe("R5");
  });

  it("Claude の指摘（issues）はそのまま返す", () => {
    const issues = [{ severity: "warning", message: "R4 と同時に発動します" }];
    const res = buildInterpretResponse(sampleOutput({ issues }), sampleRequest(), "claude");
    expect(res.status === "ok" && res.issues).toEqual(issues);
  });
});

describe("interpretProposal", () => {
  it("API キーが無ければモックで解釈し、外部には通信しない", async () => {
    const res = await interpretProposal(sampleRequest({ text: "赤マスで後ろの人と交換" }), {
      claude: {
        fetch: () => {
          throw new Error("呼ばれてはいけない");
        },
      },
    });
    expect(res.status).toBe("ok");
    expect(res.source).toBe("mock");
  });
});
