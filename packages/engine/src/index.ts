// ルールエンジン。副作用のない純粋関数だけを置く。
// サーバー（Workers）と端末（Expo）の両方で動かすため、Node 専用 API は使わない。

/** エンジンのバージョン。 */
export const ENGINE_VERSION = "0.0.0";

export * from "./random";
export * from "./dsl";
export * from "./state";
