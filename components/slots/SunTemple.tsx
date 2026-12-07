"use client";
import { useState } from "react";
import { sfx } from "@/lib/sound";
import SlotFrame, { type Helpers, type SlotCommonProps, type SlotRes } from "./SlotFrame";
import { TEMPLE_NAMES, TempleSym } from "./art";

type Step = { reels: string[][]; wins: { s: string; len: number; ways: number; pay: number; cells: [number, number][] }[]; mult: number };
type Spin = { steps: Step[]; win: number; scatters: number; free: boolean; ways: number };
const START = [["A", "K", "Q"], ["R", "S", "E", "J"], ["T", "A"], ["K", "Q", "J", "T", "R"], ["S", "E", "A"], ["K", "R", "Q", "J"]];

export default function SunTemple(props: SlotCommonProps) {
  const [reels, setReels] = useState<string[][]>(START);
  const [gen, setGen] = useState(0);
  const [hl, setHl] = useState<Set<string>>(new Set());
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [ways, setWays] = useState(START.reduce((a, r) => a * r.length, 1));
  const [fs, setFs] = useState<{ left: number; mult: number } | null>(null);
  const show = (r: string[][]) => { setReels(r); setHl(new Set()); setGone(new Set()); setGen((x) => x + 1); };

  async function animate(r: SlotRes, h: Helpers) {
    const spins = r.spins as Spin[];
    let running = 0, left = r.freeAwarded;
    for (let k = 0; k < spins.length; k++) {
      const sp = spins[k];
      if (sp.free && k === 1) {
        const last = spins[0].steps[spins[0].steps.length - 1].reels;
        setHl(new Set(last.flatMap((col, c) => col.map((x, rr) => (x === "X" ? `${c}:${rr}` : "")).filter(Boolean))));
        sfx("scatter"); await h.pause(900);
        await h.fsIntro(r.freeAwarded, "フリースピン");
      }
      if (sp.free) { left--; setFs({ left: Math.max(0, left), mult: sp.steps[0].mult }); }
      setWays(sp.ways);
      if (h.skipping()) show(sp.steps[sp.steps.length - 1].reels);
      else {
        show(sp.steps[0].reels); sfx("drop");
        await h.pause(sp.free ? 450 : 560);
        for (let i = 0; i < sp.steps.length - 1; i++) {
          const st = sp.steps[i];
          const cells = new Set(st.wins.flatMap((w) => w.cells.map(([c, rr]) => `${c}:${rr}`)));
          setHl(cells); sfx("gem");
          running += st.wins.reduce((a, w) => a + w.pay, 0) * (sp.free ? st.mult : 1);
          h.setWon(Math.round(Math.min(running, r.maxWin) * 100) / 100);
          if (sp.free) setFs({ left: Math.max(0, left), mult: st.mult + 1 });
          await h.pause(700);
          setGone(cells); await h.pause(220);
          show(sp.steps[i + 1].reels); sfx("drop");
          await h.pause(420);
        }
      }
      running = spins.slice(0, k + 1).reduce((a, s) => a + s.win, 0);
      h.setWon(Math.round(Math.min(running, r.maxWin) * 100) / 100);
      if (sp.free && sp.scatters >= 3) { left += 5; setFs((f) => f && { ...f, left }); sfx("scatter"); await h.banner("+5 フリースピン"); }
      if (running >= r.maxWin) break;
    }
    setFs(null);
  }

  return (
    <SlotFrame {...props} id="sun-temple" theme={`th-temple ${fs ? "th-free" : ""}`} music={{ base: "temple-base", free: "temple-free" }}
      logo={<><span className="logo-ico"><TempleSym s="S" /></span><span>SUN TEMPLE</span><em>MEGAWAYS</em></>}
      strip={fs ? `残りフリースピン ${fs.left}回 ・ 倍率 ×${fs.mult}（連鎖ごとに+1）` : `${ways.toLocaleString()}通り ・ ピラミッド4個でフリースピン12回`}
      animate={animate}
      board={<div className="mega">
        {reels.map((col, c) => (
          <div key={`${gen}-${c}`} className="mega-col" style={{ ["--h" as string]: col.length, animationDelay: `${c * 50}ms` }}>
            {col.map((s, rr) => <div key={rr} className={`wb-cell mega-cell ${hl.has(`${c}:${rr}`) ? "hit" : ""} ${gone.has(`${c}:${rr}`) ? "gone" : ""}`}><TempleSym s={s} /></div>)}
          </div>
        ))}
      </div>}
      sym={(s) => <TempleSym s={s} />} names={TEMPLE_NAMES}
      info="6リールの段数が毎回2〜7段で変わり、最大117,649通り。左端のリールから隣り合うリールに同じ絵柄が続くと当たり（配当は表の倍率×当たりの通り数）。当たった絵柄は消えて上から落ちてきます（連鎖）。ワイルドは2〜5リールに出ます。ピラミッド4個以上でフリースピン12回（5個以上で+2回ずつ）、フリースピン中に3個で+5回。フリースピン中は連鎖するたびに倍率が+1され、最後まで持ち越し。最大勝利は30,000倍。"
    />
  );
}
