// フォントと文字の大きさ。見出しは Dela Gothic One、本文は M PLUS Rounded 1c（docs/design.md）。
// React Native では fontWeight で自前フォントの太さを切り替えられないため、太さごとに別の名前で読み込む。
// ここの名前は src/theme/fontAssets.ts で読み込むときの名前と一致させること。

export const fontFamilies = {
  /** 見出し（タイトル・大きな数字） */
  heading: "DelaGothicOne_400Regular",
  /** 本文 */
  body: "MPLUSRounded1c_400Regular",
  /** 本文の太字（ラベル・ボタン） */
  bodyBold: "MPLUSRounded1c_700Bold",
  /** 本文の極太（強調・主ボタン） */
  bodyExtraBold: "MPLUSRounded1c_800ExtraBold",
} as const;

export type FontFamily = (typeof fontFamilies)[keyof typeof fontFamilies];

/** 文字スタイル。モックで使っている大きさ（10〜34px）をまとめたもの。 */
export const textStyles = {
  /** タイトル画面などの大見出し */
  display: { fontFamily: fontFamilies.heading, fontSize: 34, lineHeight: 44 },
  /** 画面の見出し */
  title: { fontFamily: fontFamilies.heading, fontSize: 22, lineHeight: 30 },
  /** ヘッダーのアプリ名 */
  heading: { fontFamily: fontFamilies.heading, fontSize: 18, lineHeight: 26 },
  /** 主ボタンの文字 */
  button: { fontFamily: fontFamilies.bodyExtraBold, fontSize: 17, lineHeight: 24 },
  /** 本文の大きめ（ルール文など） */
  bodyLarge: { fontFamily: fontFamilies.bodyBold, fontSize: 14, lineHeight: 22 },
  /** 本文 */
  body: { fontFamily: fontFamilies.body, fontSize: 13, lineHeight: 21 },
  /** 補足 */
  caption: { fontFamily: fontFamilies.body, fontSize: 12, lineHeight: 18 },
  /** チップ・小さなラベル */
  label: { fontFamily: fontFamilies.bodyBold, fontSize: 11, lineHeight: 16 },
  /** マスの番号 */
  tile: { fontFamily: fontFamilies.bodyExtraBold, fontSize: 10, lineHeight: 14 },
} as const;

export type TextVariant = keyof typeof textStyles;
