// シード付き乱数。同じシードなら同じ盤面・同じ出目になり、試合を再現できる。
// エンジンの関数は乱数を引数で受け取る（注入）。ここはその乱数を作る側の道具。

/** 乱数源。0 以上 1 未満の数を返す。エンジン内では Math.random を直接呼ばず、必ずこれを注入する。 */
export type Rng = () => number;

/** シードとして受け付ける最大値（32 ビット符号なし整数）。 */
export const MAX_SEED = 0xffffffff;

/**
 * シード付きの乱数源を作る（mulberry32）。
 * 暗号用途には使えないが、ゲームの再現性には十分で、Workers でも端末でも同じ結果になる。
 * 返す関数は内部状態を持つので、同じ列を得たいときは同じシードで作り直す。
 */
export function createSeededRng(seed: number): Rng {
  if (!Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) {
    throw new RangeError(`シードは 0〜${MAX_SEED} の整数である必要があります: ${seed}`);
  }
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 注入された乱数を検査して返す。範囲外の値はエラーにする。 */
export function nextRandom(rng: Rng): number {
  const r = rng();
  if (!(r >= 0 && r < 1)) {
    throw new RangeError(`乱数は 0 以上 1 未満である必要があります: ${r}`);
  }
  return r;
}

/** 0 以上 n 未満の整数を返す。 */
export function randomInt(rng: Rng, n: number): number {
  return Math.floor(nextRandom(rng) * n);
}

/** 1〜6 のサイコロを注入された乱数で振る。 */
export function rollDie(rng: Rng): number {
  return randomInt(rng, 6) + 1;
}

/** 配列をシャッフルした新しい配列を返す（Fisher–Yates）。元の配列は変えない。 */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    const tmp = result[i] as T;
    result[i] = result[j] as T;
    result[j] = tmp;
  }
  return result;
}
