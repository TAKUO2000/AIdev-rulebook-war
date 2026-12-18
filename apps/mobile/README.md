# apps/mobile

Expo（expo-router）のアプリ。見た目は `docs/mock/` に合わせる。

## 起動

```sh
pnpm install
pnpm --filter @rulebook-war/mobile start   # Expo Go か開発ビルドで開く
```

秘密情報（API キーなど）はアプリに入れない。Claude API は必ずサーバー（`apps/server`）経由で呼ぶ。`EXPO_PUBLIC_` で始まる環境変数は公開される前提で使う。

## 構成

- `app/`：画面（expo-router のファイルベースルーティング）。`_layout.tsx` でフォントを読み込む。
- `src/theme/`：テーマ。画面のコードでは色コードやフォント名を直接書かず、ここから読み込む。
  - `colors.ts`：配色（地・面・線・文字・アクセント）、マスの 4 色（キーはルール DSL の色名）、コマの色
  - `typography.ts`：フォント（見出し Dela Gothic One、本文 M PLUS Rounded 1c）と文字スタイル
  - `layout.ts`：余白・角丸・タップ領域・主ボタンの高さ
  - `fontAssets.ts`：フォントのファイル。日本語フォントは重いので、使う太さ（400・700・800）だけを読み込む
- `src/components/AppText.tsx`：テーマの文字スタイルを当てた Text

テーマの色の組み合わせは、WCAG のコントラスト比をテスト（`src/theme/theme.test.ts`）で確かめている。
