# 作業ログ

新しい記録を上に追加する。

## 2026-12-04 T01 追記（2 回目の実行）

- 同じ時刻に夜間の自動開発が 2 回動き、2 回目は T01 を重複して実装しかけた。既に PR #1 が開いていたため、自分の実装は破棄し、PR #1 のブランチで PLAN.md に PR 番号を追記するだけにした。
- PR #1 のブランチでローカルの lint・型チェック・テストが通ることを再確認した。
- 人間への確認事項：スケジュールされた実行が同時に 2 つ走っていないか、設定を確認してほしい。

## 2026-12-04 T01 モノレポの雛形

- pnpm workspaces で `packages/engine`・`apps/server`（Hono）・`apps/mobile`（置き場所のみ）を作成。TypeScript strict、Vitest（ルートから projects で一括実行）、ESLint（typescript-eslint strict）、Prettier、GitHub Actions の CI を追加。
- engine に注入乱数の `rollDie`、server に `GET /api/health` を置き、テスト 4 件で動作確認。`pnpm check` で lint・型チェック・テストが通る。
- 残課題：TypeScript 7 は typescript-eslint が未対応のため 6.0 系に固定。Expo 本体は重いので T11 で追加する。wrangler は未導入（ローカル起動が必要になった時点で追加）。

## 2026-12-04 セットアップ

- リポジトリ作成。設計（docs/design.md）、計画（docs/PLAN.md）、画面モック（docs/mock/）、開発ルール（CLAUDE.md）を配置。
- 次は T01（モノレポの雛形）から。
