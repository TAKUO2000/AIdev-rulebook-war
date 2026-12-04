import { defineConfig } from "vitest/config";

// ルートから全ワークスペースのテストをまとめて実行する。
export default defineConfig({
  test: {
    projects: ["packages/*", "apps/*"],
  },
});
