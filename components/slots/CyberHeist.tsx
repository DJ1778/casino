"use client";
import { useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/sound";
import SlotFrame, { type Helpers, type SlotCommonProps, type SlotRes } from "./SlotFrame";
import { HEIST_NAMES, HeistSym } from "./art";

const COLS = 5, ROWS = 4;
type Cell = { s: string; m?: number; sticky?: boolean };
type Spin = { grid: Cell[]; wins: { s: string; reels: number; ways: number; mult: number; pay: number; cells: number[] }[]; win: number; scatters: number; free: boolean };
const RANDOM = "VGCKabcdabcd".split("");
const START: Cell[] = "VGCKaabcdVGCKabcdVGC".split("").map((s) => ({ s }));

export default function CyberHeist(props: SlotCommonProps) {
  const [grid, setGrid] = useState<Cell[]>(START);
  const [blur, setBlur] = useState<Cell[]>(START);
  const [spinning, setSpinning] = useState<boolean[]>(new Array(COLS).fill(false));
  const [hl, setHl] = useState<Set<number>>(new Set());
  const [fs, setFs] = useState<{ left: number; mega: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);

  async function spinTo(g: Cell[], h: Helpers) {
    setHl(new Set());
    if (h.skipping()) { setGrid(g); setSpinning(new Array(COLS).fill(false)); return; }
    setSpinning(new Array(COLS).fill(true));
    timer.current = setInterval(() => setBlur(Array.from({ length: 20 }, () => ({ s: RANDOM[Math.floor(Math.random() * RANDOM.length)] }))), 60);
    await h.pause(320);
    for (let c = 0; c < COLS; c++) {
      await h.pause(150);
      setGrid((cur) => cur.map((x, i) => (i % COLS === c ? g[i] : x)));
      setSpinning((s) => s.map((v, j) => (j === c ? false : v))); sfx("tick");
    }
    clearInterval(timer.current);
    setGrid(g); setSpinning(new Array(COLS).fill(false));
  }

  async function animate(r: SlotRes, h: Helpers) {
    const spins = r.spins as Spin[];
    let running = 0, left = r.freeAwarded;
    const mega = r.mode === "mega";
    for (let k = 0; k < spins.length; k++) {
      const sp = spins[k];
      if (sp.free && k === 1) {
        setHl(new Set(spins[0].grid.map((c, i) => (c.s === "S" ? i : -1)).filter((i) => i >= 0)));
        sfx("scatter"); await h.pause(900);
        await h.fsIntro(r.freeAwarded, mega ? "メガハイスト" : "ハイストスピン");
      }
      if (sp.free) { left--; setFs({ left: Math.max(0, left), mega }); }
      // 固定ワイルドは回さずにその場に残す
      await spinTo(sp.grid, h);
      if (sp.wins.length) {
        setHl(new Set(sp.wins.flatMap((w) => w.cells)));
        const top = sp.wins.reduce((a, w) => (w.pay > a.pay ? w : a), sp.wins[0]);
        sfx(top.mult > 1 ? "bomb" : "gem");
        running += sp.win; h.setWon(Math.round(Math.min(running, r.maxWin) * 100) / 100);
        if (top.mult > 1) await h.banner(`ワイルド ×${top.mult}`, 900); else await h.pause(800);
      }
      if (sp.free && sp.scatters >= 3) { left += 5; setFs({ left, mega }); sfx("scatter"); await h.banner("+5 スピン"); }
      running = spins.slice(0, k + 1).reduce((a, s) => a + s.win, 0);
      h.setWon(Math.round(Math.min(running, r.maxWin) * 100) / 100);
      if (running >= r.maxWin) break;
    }
    setFs(null);
  }

  return (
    <SlotFrame {...props} id="cyber-heist" theme={`th-heist ${fs ? "th-free" : ""}`} music={{ base: "heist-base", free: "heist-free" }}
      logo={<><span className="logo-ico"><HeistSym s="V" /></span><span>CYBER</span><em>HEIST</em></>}
      strip={fs ? `${fs.mega ? "メガハイスト" : "ハイストスピン"} 残り${fs.left}回 ・ ワイルドは固定${fs.mega ? "・倍率が毎回+1" : ""}` : "1024通り ・ 倍率ワイルド ・ スキャッター3個でハイスト、4個でメガハイスト"}
      animate={animate}
      board={<div className="reels5 r4">
        {grid.map((c, i) => {
          const spin = spinning[i % COLS] && !c.sticky;
          const cell = spin ? blur[i] : c;
          return <div key={i} className={`wb-cell reel-cell ${spin ? "blur" : ""} ${hl.has(i) ? "hit" : ""}`}><HeistSym s={cell.s} m={spin ? undefined : cell.m} sticky={!spin && cell.sticky} /></div>;
        })}
      </div>}
      sym={(s) => <HeistSym s={s} />} names={HEIST_NAMES}
      info="左端のリールから隣り合うリールに同じ絵柄が続くと当たり（1024通り）。配当は表の倍率×当たりの通り数です。ワイルドは2〜4リールに出て倍率を持ち、当たりに絡んだワイルドの倍率は足し算されます。スキャッター3個でハイストスピン10回（ワイルドがその場に固定）、4個以上でメガハイスト10回（固定ワイルドの倍率がスピンごとに+1）。フリースピン中にスキャッター3個で+5回。ボーナスハント（ベット×3）でボーナスが約7倍出やすくなります。最大勝利は50,000倍。"
    />
  );
}
