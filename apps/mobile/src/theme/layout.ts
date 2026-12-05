// 余白・角丸・タップ領域。docs/mock/*.dc.html の値に合わせる。

/** 余白（px）。 */
export const spacing = {
  xs: 4,
  sm: 6,
  md: 10,
  lg: 14,
  xl: 16,
  xxl: 20,
  xxxl: 24,
} as const;

/** 角丸（px）。 */
export const radii = {
  sm: 10,
  md: 12,
  lg: 14,
  xl: 16,
  xxl: 20,
  /** チップ・丸いバッジ */
  pill: 999,
} as const;

/** 画面の左右の余白（モックは 16px）。 */
export const screenPaddingHorizontal = spacing.xl;

/** タップできる要素の最小の高さ（アクセシビリティの目安 44px）。 */
export const minTouchSize = 44;

/** 画面下の主ボタンの高さ（モックは 56px）。 */
export const primaryButtonHeight = 56;
