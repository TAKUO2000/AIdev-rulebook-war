// タイトル画面（仮）。T11 ではテーマの確認用に、配色・フォント・主ボタンだけを並べる。
// 人数・名前入力への遷移は T18 で作る。
import { ENGINE_VERSION } from "@rulebook-war/engine";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText } from "../src/components/AppText";
import {
  colors,
  minTouchSize,
  primaryButtonHeight,
  radii,
  screenPaddingHorizontal,
  spacing,
  tileColors,
} from "../src/theme";
import type { TileColor } from "../src/theme";

const TILE_ORDER: readonly TileColor[] = ["red", "blue", "yellow", "green"];

export default function TitleScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.hero}>
        <View
          style={styles.tiles}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {TILE_ORDER.map((c) => (
            <View key={c} style={[styles.tile, { backgroundColor: tileColors[c] }]} />
          ))}
        </View>
        <AppText variant="display" accessibilityRole="header">
          ルールブック戦争
        </AppText>
        <AppText variant="body" color={colors.textMuted} style={styles.center}>
          ルールを書き換えて勝て。{"\n"}みんなで遊ぶすごろく対戦。
        </AppText>
      </View>

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: true }}
          disabled
          style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryButtonPressed]}
        >
          <AppText variant="button" color={colors.onAccent}>
            ローカル対戦をはじめる
          </AppText>
        </Pressable>
        <AppText variant="label" color={colors.textMuted} style={styles.center}>
          準備中（engine {ENGINE_VERSION}）
        </AppText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: screenPaddingHorizontal,
    paddingBottom: spacing.xxxl,
    justifyContent: "space-between",
  },
  hero: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
  },
  tiles: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  tile: {
    width: 28,
    height: 28,
    borderRadius: radii.sm,
  },
  center: {
    textAlign: "center",
  },
  footer: {
    gap: spacing.md,
  },
  primaryButton: {
    height: primaryButtonHeight,
    minHeight: minTouchSize,
    borderRadius: radii.xl,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonPressed: {
    backgroundColor: colors.accentPressed,
  },
});
