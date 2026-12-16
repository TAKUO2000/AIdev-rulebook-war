# 作業ログ

新しい記録を上に追加する。

## 2026-12-17 T03 ゲーム状態と初期盤面

- `packages/engine/src/random.ts` にシード付き乱数 `createSeededRng`（mulberry32）・`shuffle`・`rollDie` を、`state.ts` に盤面・プレイヤー・ルールブック・イベントログ・ゲーム状態の型と `createInitialState`・`proposerOf`・`rulesInEffect` を追加。テスト 24 件追加（全体 62 件）。
- 初期ルール R1〜R3 は DSL で表さず `BASE_RULES` として別に持ち、有効ルール 8 つの上限に数えない形にした。プレイヤーのルールは R4 から採番。
- 判断を仰ぎたい点：盤面は 4 色を 7〜8 枚ずつにそろえてシャッフル（完全ランダムではない）／スタートはマス 0・ゴールはマス 29／名前は 10 文字まで・重複不可（仕様に記載なし）。イベントの種類は T04 で増減する見込み。

## 2026-12-05 T02 ルール DSL の型とスキーマ

- `packages/engine/src/dsl.ts` に DSL の zod スキーマと型を定義。トリガー 4 種、条件（`tile.color`・`roll.value`・`player.rank` などドット区切りの AND）、効果 8 種（move / swap_position / warp / modify_roll / extra_roll / set_tile_color / add_coin / transfer_coin）、対象（self・player_behind・first_place など。名指しは不可）、優先度、期間。
- `validateRule`（スキーマ＋カテゴリと効果・トリガーと対象の組み合わせ・優先度の検査）と `validateRuleSet`（8 つまで・ID 重複）を追加。テスト 31 件。依存に zod を追加。
- 仕様の判断を仰ぎたい点：ワープの移動距離は ±6 の制限外にした／優先度はカテゴリ固定値と一致必須にした／「2 回振る」は追加でもう 1 回振って進む解釈にした。詳細は PR 本文。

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
