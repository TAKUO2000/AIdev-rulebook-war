// 配色。docs/design.md の「配色」と docs/mock/*.dc.html で使っている色をそのまま定義する。
// 画面のコードでは色コードを直接書かず、ここの名前で参照する。

/** 画面の基本色。 */
export const colors = {
  /** 地（画面の背景） */
  background: "#12132B",
  /** 面（カード・盤面の背景） */
  surface: "#1D1F45",
  /** 一段明るい面（実況の吹き出しなど） */
  surfaceRaised: "#262A5C",
  /** チップ（フェーズ表示など）の背景 */
  chip: "#2A2D63",
  /** 線（カードの枠） */
  border: "#2E3166",
  /** 弱い線・未選択のバーなど */
  borderStrong: "#4A4E8C",
  /** 文字 */
  text: "#F4F1E8",
  /** 補助文字 */
  textMuted: "#A9AACF",
  /** アクセント黄（主ボタン・強調・コイン） */
  accent: "#FFD23F",
  /** アクセント黄の押下・ホバー時 */
  accentPressed: "#FFE27A",
  /** アクセント黄の上に載せる文字 */
  onAccent: "#12132B",
  /** 否決・拒否権など、否定的な状態の文字 */
  danger: "#FF8A7D",
} as const;

/** マスの 4 色。キーはルール DSL の `tile.color` の値に合わせる。 */
export const tileColors = {
  red: "#FF6B5B",
  blue: "#4F8CFF",
  yellow: "#FFD23F",
  green: "#3DD9C1",
} as const;

export type TileColor = keyof typeof tileColors;

/** ゴールのマスの色。 */
export const goalTileColor = colors.text;

/** マスの上に載せる文字の色（マスの番号など）。 */
export const onTileColor = colors.background;

/**
 * プレイヤーのコマの色。参加順に割り当てる（MVP は 2〜4 人）。
 * モックの「たくむ・みさき・けんた・ゆい」の順。
 */
export const playerColors = ["#FFFFFF", "#FF9F43", "#7CF29A", "#C4B5FD"] as const;

/** 参加順（0 始まり）からコマの色を返す。人数を超えたら先頭から使い回す。 */
export function playerColor(index: number): string {
  if (!Number.isInteger(index) || index < 0) {
    throw new RangeError(`プレイヤーの番号は 0 以上の整数である必要があります: ${index}`);
  }
  // 剰余は必ず配列の範囲に収まる。
  return playerColors[index % playerColors.length] as string;
}
