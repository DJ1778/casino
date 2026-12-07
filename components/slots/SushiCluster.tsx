"use client";
import { useState } from "react";
import { sfx } from "@/lib/sound";
import SlotFrame, { type Helpers, type SlotCommonProps, type SlotRes, shiftsAfter } from "./SlotFrame";
import { SUSHI_NAMES, SushiSym } from "./art";

const COLS = 7, ROWS = 7, N = 49;
type Step = { grid: string[]; spots: number[]; wins: { s: string; cells: number[]; pay: number; mult: number }[] };
type Spin = { steps: Step[]; win: number; scatters: number; free: boolean };
const FS_BY: Record<number, number> = { 3: 10, 4: 12, 5: 15, 6: 20, 7: 30 };
const START = Array.from({ length: N }, (_, i) => (i === 20 ? "C" : "MSETKIW"[(i * 3 + Math.floor(i / 7)) % 7])); // 7×7=49マス
const spotMult = (lv: number) => (lv >= 2 ? 2 ** (lv - 1) : 0);

export default function SushiCluster(props: SlotCommonProps) {
  const [grid, setGrid] = useState<string[]>(START);
  const [spots, setSpots] = useState<number[]>(new Array(N).fill(0));
  const [shifts, setShifts] = useState<number[]>(new Array(N).fill(ROWS));
  const [gen, setGen] = useState(0);
  const [hl, setHl] = useState<Set<number>>(new Set());
  const [gone, setGone] = useState<Set<number>>(new Set());
  const [fs, setFs] = useState<{ left: number } | null>(null);
  const show = (g: string[], sp: number[], sh: number[]) => { setGrid(g); setSpots(sp); setShifts(sh); setHl(new Set()); setGone(new Set()); setGen((x) => x + 1); };

  async function animate(r: SlotRes, h: Helpers) {
    const spins = r.spins as Spin[];
    let running = 0, left = r.freeAwarded;
    for (let k = 0; k < spins.length; k++) {
      const sp = spins[k];
      if (sp.free && k === 1) {
        const last = spins[0].steps[spins[0].steps.length - 1].grid;
        setHl(new Set(last.map((s, i) => (s === "C" ? i : -1)).filter((i) => i >= 0)));
        sfx("scatter"); await h.pause(900);
        await h.fsIntro(r.freeAwarded, r.buy === "super" ? "スーパーフリースピン" : "フリースピン");
      }
      if (sp.free) { left--; setFs({ left: Math.max(0, left) }); }
      if (k === r.golden) { sfx("bomb"); await h.banner("ゴールデンボード 全マス×128", 1300); }
      if (h.skipping()) { const last = sp.steps[sp.steps.length - 1]; show(last.grid, last.spots, new Array(N).fill(0)); }
      else {
        show(sp.steps[0].grid, sp.steps[0].spots, new Array(N).fill(ROWS)); sfx("drop");
        await h.pause(sp.free ? 420 : 560);
        for (let i = 0; i < sp.steps.length - 1; i++) {
          const st = sp.steps[i];
          const cells = new Set(st.wins.flatMap((w) => w.cells));
          setHl(cells); sfx(st.wins.some((w) => w.mult > 1) ? "bomb" : "gem");
          running += st.wins.reduce((a, w) => a + w.pay * w.mult, 0);
          h.setWon(Math.round(Math.min(running, r.maxWin) * 100) / 100);
          await h.pause(700);
          setGone(cells); await h.pause(230);
          show(sp.steps[i + 1].grid, sp.steps[i + 1].spots, shiftsAfter(cells, COLS, ROWS)); sfx("drop");
          await h.pause(440);
        }
      }
      running = spins.slice(0, k + 1).reduce((a, s) => a + s.win, 0);
      h.setWon(Math.round(Math.min(running, r.maxWin) * 100) / 100);
      if (sp.free && sp.scatters >= 3) { left += FS_BY[Math.min(7, sp.scatters)] ?? 0; setFs({ left }); sfx("scatter"); await h.banner(`+${FS_BY[Math.min(7, sp.scatters)]} フリースピン`); }
      if (running >= r.maxWin) break;
    }
    setFs(null);
  }

  return (
    <SlotFrame {...props} id="sushi-cluster" theme={`th-sushi ${fs ? "th-free" : ""}`} music={{ base: "sushi-base", free: "sushi-free" }}
      logo={<><span className="logo-ico"><SushiSym s="M" /></span><span>SUSHI</span><em>CLUSTER</em></>}
      strip={fs ? `残りフリースピン ${fs.left}回 ・ 倍率スポットは持ち越し` : "縦横に5個以上つながると当たり ・ 招き猫3個でフリースピン"}
      animate={animate}
      board={<div className="wb-grid g7x7">
        {grid.map((s, i) => {
          const lv = spots[i], m = spotMult(lv);
          return (
            <div key={`${gen}-${i}`} className={`wb-cell ${lv === 1 ? "spot1" : lv >= 2 ? "spotm" : ""} ${hl.has(i) ? "hit" : ""} ${gone.has(i) ? "gone" : ""}`}
              style={{ ["--sh" as string]: shifts[i], animationDelay: `${(i % COLS) * 30}ms` }}>
              <SushiSym s={s} />{m > 0 && <b className="spotx num">×{m}</b>}
            </div>
          );
        })}
      </div>}
      sym={(s) => <SushiSym s={s} />} names={SUSHI_NAMES}
      info="同じお寿司が縦横に5個以上つながると当たり（数字はベットに対する倍率、上の見出しはつながった数）。当たったマスには印が付き、印のマスで再び当たると倍率スポット（×2）になり、当たるたびに×4、×8…×128まで倍になります。クラスターの配当×クラスター内の倍率の合計が払い戻されます。通常時は1スピンごとにリセット、フリースピン中は最後まで持ち越し。招き猫3／4／5／6／7個でフリースピン10／12／15／20／30回。最大勝利は25,000倍。"
    />
  );
}
