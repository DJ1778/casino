// バーチャルサッカー：チームの強さから得点の期待値を決め、ポアソン分布で試合をシミュレーションする。
// オッズは 0.95 ÷ 確率（還元率95%）。
export const TEAMS = [
  { id: "BRA", name: "ブラジル", r: 1950, c: ["#ffdf00", "#009c3b"] }, { id: "ARG", name: "アルゼンチン", r: 1960, c: ["#75aadb", "#ffffff"] },
  { id: "FRA", name: "フランス", r: 1940, c: ["#0055a4", "#ef4135"] }, { id: "ENG", name: "イングランド", r: 1900, c: ["#ffffff", "#ce1124"] },
  { id: "ESP", name: "スペイン", r: 1910, c: ["#aa151b", "#f1bf00"] }, { id: "GER", name: "ドイツ", r: 1870, c: ["#111111", "#dd0000"] },
  { id: "POR", name: "ポルトガル", r: 1880, c: ["#006600", "#ff0000"] }, { id: "NED", name: "オランダ", r: 1860, c: ["#ff7f00", "#21468b"] },
  { id: "ITA", name: "イタリア", r: 1840, c: ["#0064aa", "#ffffff"] }, { id: "CRO", name: "クロアチア", r: 1800, c: ["#ff0000", "#ffffff"] },
  { id: "JPN", name: "日本", r: 1790, c: ["#1a2a6c", "#ffffff"] }, { id: "MAR", name: "モロッコ", r: 1790, c: ["#c1272d", "#006233"] },
  { id: "USA", name: "アメリカ", r: 1760, c: ["#ffffff", "#3c3b6e"] }, { id: "MEX", name: "メキシコ", r: 1750, c: ["#006847", "#ce1126"] },
  { id: "KOR", name: "韓国", r: 1730, c: ["#cd2e3a", "#0047a0"] }, { id: "AUS", name: "オーストラリア", r: 1700, c: ["#ffcd00", "#00843d"] },
] as const;
export type TeamId = (typeof TEAMS)[number]["id"];
export const team = (id: string) => TEAMS.find((t) => t.id === id);

export function lambdas(h: string, a: string) {
  const H = team(h)!, A = team(a)!;
  return { lh: 1.25 * 10 ** ((H.r - A.r) / 700) + 0.12, la: 1.25 * 10 ** ((A.r - H.r) / 700) };
}
const pois = (l: number, k: number) => { let p = Math.exp(-l); for (let i = 1; i <= k; i++) p *= l / i; return p; };
export function odds(h: string, a: string) {
  const { lh, la } = lambdas(h, a);
  let pH = 0, pD = 0, pA = 0;
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const p = pois(lh, i) * pois(la, j); if (i > j) pH += p; else if (i === j) pD += p; else pA += p; }
  const o = (p: number) => Math.max(1.01, Math.floor((0.95 / p) * 100) / 100);
  return { home: o(pH), draw: o(pD), away: o(pA) };
}
function samplePois(f: number, l: number) {
  let k = 0, p = Math.exp(-l), c = p;
  while (f > c && k < 15) { k++; p *= l / k; c += p; }
  return k;
}
export function simulate(next: () => number, h: string, a: string) {
  const { lh, la } = lambdas(h, a);
  const gh = samplePois(next(), lh), ga = samplePois(next(), la);
  const goals = [...Array(gh).fill(h), ...Array(ga).fill(a)].map((t) => ({ team: t as string, min: 1 + Math.floor(next() * 90) })).sort((x, y) => x.min - y.min);
  // 実況用のチャンス（得点にならなかった場面）
  const chances = Array.from({ length: 4 + Math.floor(next() * 4) }, () => ({ team: next() < lh / (lh + la) ? h : a, min: 1 + Math.floor(next() * 90) }));
  return { gh, ga, goals, chances };
}
/** 試合の組み合わせ（表示用。毎回ランダム、賭けた試合の結果は公平な乱数で決まる） */
export function fixtures(n = 4) {
  const ids = TEAMS.map((t) => t.id as string).sort(() => Math.random() - 0.5);
  return Array.from({ length: n }, (_, i) => ({ home: ids[i * 2], away: ids[i * 2 + 1], odds: odds(ids[i * 2], ids[i * 2 + 1]) }));
}
