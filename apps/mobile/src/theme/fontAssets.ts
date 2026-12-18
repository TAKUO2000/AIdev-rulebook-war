// フォントのファイル。expo-font の useFonts に渡す。
// 日本語フォントは 1 ファイル 2〜4MB あるため、パッケージの index（全太さを含む）ではなく、
// モックで使う太さ（400・700・800）だけを個別に読み込む。
import { DelaGothicOne_400Regular } from "@expo-google-fonts/dela-gothic-one/400Regular";
import { MPLUSRounded1c_400Regular } from "@expo-google-fonts/m-plus-rounded-1c/400Regular";
import { MPLUSRounded1c_700Bold } from "@expo-google-fonts/m-plus-rounded-1c/700Bold";
import { MPLUSRounded1c_800ExtraBold } from "@expo-google-fonts/m-plus-rounded-1c/800ExtraBold";
import type { FontFamily } from "./typography";

export const fontAssets: Record<FontFamily, number> = {
  DelaGothicOne_400Regular,
  MPLUSRounded1c_400Regular,
  MPLUSRounded1c_700Bold,
  MPLUSRounded1c_800ExtraBold,
};
