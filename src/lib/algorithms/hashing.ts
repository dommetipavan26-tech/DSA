export type HashMode =
  | "chaining"
  | "linear"
  | "quadratic"
  | "double"
  | "rehashing"
  | "extendible";
export type HashFn = "division" | "midsquare" | "multiplication";

export const HASH_KEY_MIN = -1_000_000;
export const HASH_KEY_MAX = 1_000_000;

export function computeHash(key: number, size: number, fn: HashFn): number {
  const safeSize = Math.max(1, Math.trunc(size));
  if (!Number.isFinite(key)) return 0;
  const k = Math.trunc(Math.abs(key));

  if (fn === "midsquare") {
    const bk = BigInt(k);
    const sq = (bk * bk).toString();
    const midStr =
      sq.length >= 2
        ? sq.slice(Math.floor(sq.length / 2) - 1, Math.floor(sq.length / 2) + 1)
        : sq;
    const mid = Number.parseInt(midStr, 10);
    return Number.isFinite(mid) ? mid % safeSize : 0;
  }
  if (fn === "multiplication") {
    const A = 0.6180339887;
    const frac = (k * A) % 1;
    const slot = Math.floor(safeSize * frac);
    return Number.isFinite(slot) ? Math.max(0, Math.min(safeSize - 1, slot)) : 0;
  }
  return k % safeSize;
}

export function nextPrime(n: number): number {
  let c = Math.max(2, Math.trunc(n));
  const isP = (x: number) => {
    for (let i = 2; i * i <= x; i++) if (x % i === 0) return false;
    return x > 1;
  };
  while (!isP(c)) c++;
  return c;
}

export function buildSeparateChaining(keys: number[], size: number, hashFn: HashFn) {
  const buckets: number[][] = Array.from({ length: size }, () => []);
  const logs: string[] = [];
  for (const rawKey of keys) {
    const k = Math.trunc(rawKey);
    const idx = computeHash(k, size, hashFn);
    const bucket = buckets[idx];
    if (!bucket) continue;
    if (!bucket.includes(k)) {
      const coll = bucket.length > 0;
      bucket.push(k);
      logs.push(
        coll
          ? `Key ${k}: h=${idx} COLLISION -> appended to chain`
          : `Key ${k}: placed in bucket [${idx}]`
      );
    }
  }
  return { buckets, logs };
}
