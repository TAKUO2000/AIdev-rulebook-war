import { describe, expect, it } from "vitest";
import app from "./index";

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
