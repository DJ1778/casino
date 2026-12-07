"use client";
import { useState } from "react";
import { sfx } from "@/lib/sound";
import Symbol, { FLAG_NAMES, Globe } from "../Flag";
import SlotFrame, { type SlotCommonProps, type SlotRes, shiftsAfter } from "./SlotFrame";

type Cell = { s: string; m?: number };
type Spin = { steps: { grid: Cell[]; wins: { s: string; cells: number[]; pay: number }[] }[]; base: number; bombs: number; mult: number; win: number; scatters: number; free: boolean; fsMult: number };
const COLS = 6, ROWS = 5;
const START: Cell[] = "BKETHQRCDSBKETHQRCDDCRQHTEKBQD".split("").map((s) => ({ s }));

export default function WorldBonanza(props: SlotCommonProps) {
  const [grid, setGrid] = useState<Cell[]>(START);
  const [shifts, setShifts] = useState<number[]>(new Array(30).fill(ROWS));
  const [gen, setGen] = useState(0);
  const [hl, setHl] = useState<Set<number>>(new Set());
  const [gone, setGone] = useState<Set<number>>(new Set());
  const [fs, setFs] = useState<{ left: number; mult: number; sup: boolean } | null>(null);
  const show = (g: Cell[], sh: number[]) => { setGrid(g); setShifts(sh); setHl(new Set()); setGone(new Set()); setGen((x) => x + 1); };

  async function animate(r: SlotRes, h: Parameters<React.ComponentProps<typeof SlotFrame>["animate"]>[1]) {
    const spins = r.spins as Spin[];
    const sup = r.buy === "super";
    let running = 0, fsLeft = r.freeAwarded;
    for (const sp of spins) {
      if (sp.free && fsLeft === r.freeAwarded) {
        const last = spins[0].steps[spins[0].steps.length - 1].grid;
        setHl(new Set(last.map((c, i) => (c.s === "S" ? i : -1)).filter((i) => i >= 0)));
        sfx("scatter"); await h.pause(900);
        await h.fsIntro(r.freeAwarded, sup ? "スーパーフリースピン" : "フリースピン");
      }
      if (sp.free) { fsLeft--; setFs({ left: Math.max(0, fsLeft), mult: sp.fsMult, sup }); }
      if (h.skipping()) show(sp.steps[sp.steps.length - 1].grid, new Array(30).fill(0));
      else {
        show(sp.steps[0].grid, new Array(30).fill(ROWS)); sfx("drop");
        await h.pause(sp.free ? 450 : 580);
        for (let i = 0; i < sp.steps.length - 1; i++) {
          const cells = new Set(sp.steps[i].wins.flatMap((w) => w.cells));
          setHl(cells); sfx("gem");
          running += sp.steps[i].wins.reduce((a, w) => a + w.pay, 0);
          h.setWon(Math.round(running * 100) / 100);
          await h.pause(720);
          setGone(cells); await h.pause(240);
          show(sp.steps[i + 1].grid, shiftsAfter(cells, COLS, ROWS)); sfx("drop");
          await h.pause(460);
        }
        if (sp.free && sp.scatters >= 3) { sfx("scatter"); await h.banner("+5 フリースピン"); }
        if (sp.base > 0 && sp.bombs > 0) {
          const last = sp.steps[sp.steps.length - 1].grid;
          setHl(new Set(last.map((c, i) => (c.s === "X" ? i : -1)).filter((i) => i >= 0)));
          sfx("bomb"); await h.banner(`×${sp.mult.toLocaleString()}`, 1100);
        }
      }
      running = running - sp.base + sp.win;
      h.setWon(Math.min(r.maxWin, Math.round(running * 100) / 100));
      if (running >= r.maxWin) break;
    }
    setFs(null);
  }

  return (
    <SlotFrame {...props} id="world-bonanza" theme={fs ? (fs.sup ? "wb-super" : "wb-free") : ""} music={{ base: "world-base", free: "world-free" }}
      logo={<><span className="wb-globe"><Globe /></span><span>WORLD</span><em>BONANZA</em></>}
      strip={fs ? `残りフリースピン ${fs.left}回 ・ 合計倍率 ×${fs.mult || 1}${fs.sup ? "（スーパー）" : ""}` : "同じ国旗が8個以上で当たり ・ 地球儀4個でフリースピン10回"}
      animate={animate}
      board={<div className="wb-grid g6x5">
        {grid.map((c, i) => (
          <div key={`${gen}-${i}`} className={`wb-cell ${hl.has(i) ? "hit" : ""} ${gone.has(i) ? "gone" : ""}`} style={{ ["--sh" as string]: shifts[i], animationDelay: `${(i % COLS) * 40}ms` }}>
            <Symbol s={c.s} m={c.m} />
          </div>
        ))}
      </div>}
      sym={(s) => <Symbol s={s} />} names={FLAG_NAMES}
      info="同じ国旗が盤面のどこでも8個以上で当たり（数字はベットに対する倍率）。当たりは消えて上から落ちてきます（連鎖）。地球儀4個でフリースピン10回（4／5／6個で2／5／50倍も）、フリースピン中に3個で+5回。倍率ボム（×2〜×10,000）はフリースピン中に出現し、合計倍率に加算されます。最大勝利は100,000倍。"
    />
  );
}

export function WorldBonanzaTile() {
  return (
    <div className="tile-art">
      <div className="tile-flags" aria-hidden>{["B", "K", "E", "T", "H", "Q", "R", "C"].map((s, i) => { const a = (i / 8) * Math.PI * 2 - Math.PI / 2; return <span key={s} style={{ left: `${50 + 37 * Math.cos(a) - 13}%`, top: `${34 + 26 * Math.sin(a) - 7}%` }}><Symbol s={s} /></span>; })}</div>
      <div className="tile-globe" aria-hidden><Globe /></div>
      <div className="tile-title"><span>WORLD</span><em>BONANZA</em><small>OCHINKO ORIGINALS</small></div>
    </div>
  );
}
