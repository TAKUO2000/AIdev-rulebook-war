# rulebook-war 開発ルール

Claude API を使ったスマホ向け対戦パーティーゲーム「ルールブック戦争」のリポジトリ。
仕様は `docs/design.md`、作業順は `docs/PLAN.md`、画面モックは `docs/mock/`。

## 言語

コードのコメント、ドキュメント、コミットメッセージ、PR のタイトルと本文、作業報告はすべて日本語で書く。識別子や製品名は英語でよい。

## 夜間の自動開発の進め方

1. `main` を最新にし、`docs/PLAN.md` と `docs/LOG.md` の直近の記録を読む。
2. 依存が満たされた最初の未完了タスクを **1 つだけ** 選ぶ。既に同じタスクの PR が開いていたら、そのブランチで続きを進める（新しい PR は作らない）。
3. `feat/T00-短い説明` のブランチを切って実装する。
4. lint・型チェック・テストをすべて通す。通らないまま PR を出さない。
5. `docs/PLAN.md` のチェックを更新し、`docs/LOG.md` の先頭に「日付・タスク ID・やったこと・残った課題」を 3〜5 行で追記する。
6. PR を作る。本文には、何をしたか、どう確かめたか、レビューで見てほしい点を書く。**マージはしない**（人間がレビューしてマージする）。
7. 1 回の実行で終わらない大きさなら、区切りのよいところまで進めて PR を出し、PLAN.md に続きのメモを残す。

## やってはいけないこと

- PR のマージ、`main` への直接 push、force push。
- 本番へのデプロイ（`wrangler deploy`、EAS Build / Submit、ストア操作）。
- API キーなどの秘密情報をコミットすること。Claude API はキーが無くてもモックで動くように作る。
- `docs/design.md` の仕様を勝手に変えること。仕様に疑問があれば PR 本文と LOG.md に書いて判断を仰ぐ。

## 技術方針

- pnpm workspaces のモノレポ。TypeScript strict。テストは Vitest。
- `packages/engine`：副作用のない純粋関数で書く。乱数は注入する。サーバーと端末の両方で動くよう、Node 専用 API を使わない。
- `apps/server`：Cloudflare Workers ＋ Hono。Workers の無料枠（CPU 10ms/回）を意識し、重い計算を置かない。
- `apps/mobile`：Expo（expo-router）。見た目は `docs/mock/` に合わせる。
- 依存パッケージは必要最小限にする。
