// ルールエンジン。副作用のない純粋関数だけを置く。
// サーバー（Workers）と端末（Expo）の両方で動かすため、Node 専用 API は使わない。

/** 乱数源。エンジン内では Math.random を直接呼ばず、必ずこれを注入する。 */
export type Rng = () => number;

/** エンジンのバージョン。雛形段階の動作確認用。 */
export const ENGINE_VERSION = "0.0.0";

/** 1〜6 のサイコロを注入された乱数で振る。 */
export function rollDie(rng: Rng): number {
  const r = rng();
  if (!(r >= 0 && r < 1)) {
    throw new RangeError(`乱数は 0 以上 1 未満である必要があります: ${r}`);
  }
  return Math.floor(r * 6) + 1;
}

export * from "./dsl";
