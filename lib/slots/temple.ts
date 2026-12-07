import { type SlotMeta, MAX_WIN_CHANCE, pickWeighted, round2 } from "./common";

/*
 * Sun Temple Megaways：6リール、リールごとに2〜7段（最大117,649通り）。左から隣り合うリールに同じ絵柄で当たり。
 * 当たった絵柄は消えて上から落ちる（連鎖）。ワイルドは2〜5リール。
 * スキャッター4個以上でフリースピン12回。フリースピン中は連鎖するたびに倍率が+1（スピンをまたいで持ち越し）。
 */
export const META: SlotMeta = {
  id: "sun-temple", name: "Sun Temple Megaways", maxWin: 30000,
  buys: [{ id: "fs", label: "フリースピン", cost: 75, desc: "スキャッター4個を確定で配置" }],
};
export const REELS = 6;
type Sym = "R" | "S" | "E" | "A" | "K" | "Q" | "J" | "T" | "W" | "X";
export const PAYS: [Sym, number, number, number, number, number][] = [
  ["R", 4, 0.5, 1, 2.5, 7.5], ["S", 5, 0.4, 0.75, 2, 5], ["E", 6, 0.3, 0.5, 1.5, 4], ["A", 9, 0.2, 0.4, 0.75, 2],
  ["K", 9, 0.2, 0.4, 0.75, 2], ["Q", 11, 0.1, 0.25, 0.5, 1.5], ["J", 11, 0.1, 0.25, 0.5, 1.5], ["T", 12, 0.1, 0.2, 0.4, 1],
];
META.pays = { heads: ["3リール", "4リール", "5リール", "6リール"], rows: PAYS.map(([s, , ...v]) => ({ s, v })) };
const X_W = 1.25, W_W = 1.0;
export type Cell = { s: Sym };
let PAY_SCALE = 0.1;

function newSym(next: () => number, reel: number): Sym {
  const w: [Sym, number][] = [...PAYS.map((p) => [p[0], p[1]] as [Sym, number]), ["X", X_W]];
  if (reel >= 1 && reel <= 4) w.push(["W", W_W]);
  return pickWeighted(next(), w);
}

function evaluate(reels: Sym[][]) {
  const wins: { s: Sym; len: number; ways: number; pay: number; cells: [number, number][] }[] = [];
  for (const [s, , ...pays] of PAYS) {
    let ways = 1, len = 0;
    const cells: [number, number][] = [];
    for (let c = 0; c < REELS; c++) {
      let cnt = 0;
      reels[c].forEach((x, r) => { if (x === s || x === "W") { cnt++; cells.push([c, r]); } });
      if (!cnt) break;
      ways *= cnt; len++;
    }
    if (len >= 3) wins.push({ s, len, ways, pay: (pays[len - 3] as number) * PAY_SCALE * ways, cells: cells.filter(([c]) => c < len) });
  }
  return wins;
}

type Step = { reels: Sym[][]; wins: ReturnType<typeof evaluate>; mult: number };
type Spin = { steps: Step[]; win: number; scatters: number; free: boolean; ways: number };

function spin(next: () => number, free: boolean, multStart: number, force?: (r: Sym[][]) => void): { s: Spin; mult: number } {
  const heights = Array.from({ length: REELS }, () => 2 + Math.floor(next() * 6));
  let reels = heights.map((h, c) => Array.from({ length: h }, () => newSym(next, c)));
  force?.(reels);
  const steps: Step[] = [];
  let mult = multStart, win = 0;
  for (;;) {
    const wins = evaluate(reels);
    steps.push({ reels: reels.map((r) => [...r]), wins, mult });
    if (!wins.length) break;
    win += wins.reduce((a, w) => a + w.pay, 0) * (free ? mult : 1);
    if (free) mult++;
    const rm = new Set(wins.flatMap((w) => w.cells.map(([c, r]) => `${c}:${r}`)));
    reels = reels.map((col, c) => {
      const keep = col.filter((_, r) => !rm.has(`${c}:${r}`));
      return [...Array.from({ length: col.length - keep.length }, () => newSym(next, c)), ...keep];
    });
  }
  const scatters = reels.flat().filter((x) => x === "X").length;
  return { s: { steps, win: round2(win), scatters, free, ways: heights.reduce((a, h) => a * h, 1) }, mult };
}

export function play(next: () => number, opts: { ante?: boolean; buy?: string | null }) {
  const buy = opts.buy ?? null;
  const forced = next() < MAX_WIN_CHANCE;
  const spins: Spin[] = [];
  const base = spin(next, false, 1, buy || forced ? (reels) => {
    reels.forEach((col) => col.forEach((x, r) => { if (x === "X") col[r] = "T"; }));
    [0, 2, 3, 5].forEach((c) => (reels[c][0] = "X"));
  } : undefined);
  spins.push(base.s);
  let total = base.s.win;
  let left = base.s.scatters >= 4 ? 12 + (base.s.scatters - 4) * 2 : 0;
  const freeAwarded = left;
  let mult = 1, n = 0;
  const forcedAt = forced && left ? Math.floor(next() * 5) : -1;
  while (left > 0 && total < META.maxWin) {
    left--;
    const r = spin(next, true, mult, n === forcedAt ? (reels) => {
      // カンスト演出：全リール7段で赤い宝石とワイルドだらけ
      for (let c = 0; c < REELS; c++) reels[c] = Array.from({ length: 7 }, (_, k) => (c >= 1 && c <= 4 && k % 3 === 0 ? "W" : "R"));
    } : undefined);
    n++;
    mult = r.mult;
    if (r.s.scatters >= 3) left += 5;
    spins.push(r.s); total += r.s.win;
  }
  const capped = total >= META.maxWin;
  return { spins, total: round2(Math.min(total, META.maxWin)), capped, forced, freeAwarded };
}
export const _setScale = (k: number) => { PAY_SCALE = k; };
