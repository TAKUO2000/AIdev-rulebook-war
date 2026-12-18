// テーマの文字スタイルを当てた Text。画面では React Native の Text の代わりにこれを使う。
import { Text } from "react-native";
import type { TextProps } from "react-native";
import { colors, textStyles } from "../theme";
import type { TextVariant } from "../theme";

type Props = TextProps & {
  /** 文字スタイル（既定は本文） */
  variant?: TextVariant;
  /** 文字色（既定はテーマの文字色） */
  color?: string;
};

export function AppText({ variant = "body", color = colors.text, style, ...rest }: Props) {
  return <Text {...rest} style={[textStyles[variant], { color }, style]} />;
}
