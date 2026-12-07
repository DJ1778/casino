"use client";
import { useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/sound";
import SlotFrame, { type Helpers, type SlotCommonProps, type SlotRes } from "./SlotFrame";
import { SEA_NAMES, SeaSym } from "./art";

const COLS = 5, ROWS = 3;
type Cell = { s: string; v?: number };
type Spin = { grid: Cell[]; wins: { line: number; s: string; len: number; pay: number }[]; lineWin: number; collect: number; divers: number; level: number; mult: number; retrigger: boolean; win: number; scatters: number; free: boolean };
const LINES = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 2, 1, 0, 1]];
const RANDOM = "OBRFAKQJTFAKQJT".split("");
const START: Cell[] = "AKQJTFOBRXQJTKA".split("").map((s) => (s === "F" ? { s, v: 5 } : { s }));
const LEVEL_X = [1, 2, 3, 10];

export default function DeepSea(props: SlotCommonProps) {
  const [grid, setGrid] = useState<Cell[]>(START);
  const [spinning, setSpinning] = useState<boolean[]>([false, false, false, false, false]);
  const [blur, setBlur] = useState<Cell[]>(START);
  const [lines, setLines] = useState<number[]>([]);
  const [hl, setHl] = useState<Set<number>>(new Set());
  const [fs, setFs] = useState<{ left: number; level: number; collected: number } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);

  async function spinTo(g: Cell[], h: Helpers) {
    setLines([]); setHl(new Set());
    if (h.skipping()) { setGrid(g); setSpinning([false, false, false, false, false]); return; }
    setSpinning([true, true, true, true, true]);
    timer.current = setInterval(() => setBlur(Array.from({ length: 15 }, () => ({ s: RANDOM[Math.floor(Math.random() * RANDOM.length)] }))), 70);
    await h.pause(380);
    for (let c = 0; c < COLS; c++) {
      await h.pause(170);
      setGrid((cur) => cur.map((x, i) => (i % COLS === c ? g[i] : x)));
      setSpinning((s) => s.map((v, j) => (j === c ? false : v))); sfx("tick");
    }
    clearInterval(timer.current);
    setGrid(g); setSpinning([false, false, false, false, false]);
  }

  async function animate(r: SlotRes, h: Helpers) {
    const spins = r.spins as Spin[];
    let running = 0, left = r.freeAwarded, collected = 0;
    for (let k = 0; k < spins.length; k++) {
      const sp = spins[k];
      if (sp.free && k === 1) {
        setHl(new Set(spins[0].grid.map((c, i) => (c.s === "X" ? i : -1)).filter((i) => i >= 0)));
        sfx("scatter"); await h.pause(900);
        await h.fsIntro(r.freeAwarded, "フリースピン");
      }
      if (sp.free) { left--; setFs({ left: Math.max(0, left), level: sp.level, collected }); }
      await spinTo(sp.grid, h);
      if (sp.wins.length) {
        setLines(sp.wins.map((w) => w.line));
        setHl(new Set(sp.wins.flatMap((w) => LINES[w.line].slice(0, w.len).map((r2, c) => r2 * COLS + c))));
        sfx("gem"); running += sp.lineWin; h.setWon(Math.round(running * 100) / 100);
        await h.pause(900);
      }
      if (sp.collect > 0) {
        setLines([]);
        setHl(new Set(sp.grid.map((c, i) => (c.s === "D" || c.s === "F" ? i : -1)).filter((i) => i >= 0)));
        sfx("cashout");
        await h.banner(`ダイバーが回収 ${sp.collect.toLocaleString()}×${sp.mult > 1 ? `（×${sp.mult}）` : ""}`, 1200);
        running += sp.collect; h.setWon(Math.round(Math.min(running, r.maxWin) * 100) / 100);
      }
      if (sp.free && sp.divers) {
        collected += sp.divers;
        setFs({ left: Math.max(0, left), level: sp.level, collected });
      }
      if (sp.retrigger) { left += 10; setFs({ left, level: sp.level, collected }); sfx("bigwin"); await h.banner(`+10回 ・ 倍率×${LEVEL_X[sp.level]}`, 1200); }
      running = spins.slice(0, k + 1).reduce((a, s) => a + s.win, 0);
      h.setWon(Math.round(Math.min(running, r.maxWin) * 100) / 100);
      if (running >= r.maxWin) break;
    }
    setFs(null);
  }

  return (
    <SlotFrame {...props} id="deep-sea-haul" theme={`th-sea ${fs ? "th-free" : ""}`} music={{ base: "sea-base", free: "sea-free" }}
      logo={<><span className="logo-ico"><SeaSym s="F" /></span><span>DEEP SEA</span><em>HAUL</em></>}
      strip={fs ? `残り${fs.left}回 ・ ダイバー ${fs.collected % 4}/4 ・ 倍率×${LEVEL_X[fs.level]}` : "10ライン ・ 宝箱3個でフリースピン ・ フリースピン中はダイバーが魚の賞金を回収"}
      animate={animate}
      board={<div className="reels5">
        {grid.map((c, i) => {
          const spin = spinning[i % COLS];
          const cell = spin ? blur[i] : c;
          return <div key={i} className={`wb-cell reel-cell ${spin ? "blur" : ""} ${hl.has(i) ? "hit" : ""}`}><SeaSym s={cell.s} v={spin ? undefined : cell.v} /></div>;
        })}
        <svg className="paylines" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden>
          {lines.map((li, k) => <polyline key={k} points={LINES[li].map((r2, c) => `${c * 20 + 10},${r2 * 20 + 10}`).join(" ")} />)}
        </svg>
      </div>}
      sym={(s) => <SeaSym s={s} />} names={SEA_NAMES}
      info="10ラインで左から3個以上そろうと当たり（数字はベットに対する倍率）。宝箱3／4／5個でフリースピン10／15／20回。フリースピン中はダイバー（ワイルド）が出て、画面の魚の賞金をすべて回収します（ダイバーの人数分）。ダイバーを4人集めるごとに+10回、回収倍率が×2→×3→×10に上がります。最大勝利は20,000倍。"
    />
  );
}
