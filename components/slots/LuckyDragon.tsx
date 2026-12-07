"use client";
import { useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/sound";
import SlotFrame, { type Helpers, type SlotCommonProps, type SlotRes } from "./SlotFrame";
import { DRAGON_NAMES, DragonSym } from "./art";

const COLS = 5;
type Cell = { s: string; v?: number; jp?: string };
const LINES = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 2, 1, 0, 1]];
const RANDOM = "DILFAKQJAKQJ".split("");
const START: Cell[] = "AKQJDILFOAKQJWF".split("").map((s) => (s === "O" ? { s, v: 5 } : { s }));
const JP = { MINI: 15, MINOR: 40, MAJOR: 300, GRAND: 2500 };

export default function LuckyDragon(props: SlotCommonProps) {
  const [grid, setGrid] = useState<Cell[]>(START);
  const [blur, setBlur] = useState<Cell[]>(START);
  const [spinning, setSpinning] = useState<boolean[]>(new Array(COLS).fill(false));
  const [lines, setLines] = useState<number[]>([]);
  const [hl, setHl] = useState<Set<number>>(new Set());
  const [hold, setHold] = useState<{ board: (Cell | null)[]; left: number; fresh: Set<number> } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);

  async function animate(r: SlotRes, h: Helpers) {
    setLines([]); setHl(new Set()); setHold(null);
    const g = r.grid as Cell[];
    if (!h.skipping()) {
      setSpinning(new Array(COLS).fill(true));
      timer.current = setInterval(() => setBlur(Array.from({ length: 15 }, () => ({ s: RANDOM[Math.floor(Math.random() * RANDOM.length)] }))), 60);
      await h.pause(360);
      for (let c = 0; c < COLS; c++) {
        await h.pause(160);
        setGrid((cur) => cur.map((x, i) => (i % COLS === c ? g[i] : x)));
        setSpinning((s) => s.map((v, j) => (j === c ? false : v)));
        sfx(g.some((x, i) => i % COLS === c && x.s === "O") ? "gem" : "tick");
      }
      clearInterval(timer.current);
    }
    setGrid(g); setSpinning(new Array(COLS).fill(false));
    const wins = r.wins as { line: number; len: number }[];
    if (wins.length) {
      setLines(wins.map((w) => w.line));
      setHl(new Set(wins.flatMap((w) => LINES[w.line].slice(0, w.len).map((row, c) => row * COLS + c))));
      sfx("win"); h.setWon(r.lineWin); await h.pause(900);
    }
    const rounds = r.rounds as { add: { i: number; c: Cell }[]; left: number }[];
    if (r.freeAwarded) {
      setLines([]);
      setHl(new Set(g.map((c, i) => (c.s === "O" ? i : -1)).filter((i) => i >= 0)));
      sfx("scatter"); await h.pause(800);
      await h.fsIntro(3, "ホールド＆ウィン リスピン");
      const board: (Cell | null)[] = g.map((c) => (c.s === "O" ? c : null));
      setHold({ board: [...board], left: 3, fresh: new Set() });
      let sum = board.reduce((a, c) => a + (c?.v ?? 0), 0);
      h.setWon(r.lineWin + sum);
      for (const rd of rounds) {
        await h.pause(650);
        rd.add.forEach(({ i, c }) => (board[i] = c));
        sum = board.reduce((a, c) => a + (c?.v ?? 0), 0);
        setHold({ board: [...board], left: rd.left, fresh: new Set(rd.add.map((a) => a.i)) });
        if (rd.add.length) { sfx(rd.add.some((a) => a.c.jp) ? "bomb" : "gem"); h.setWon(r.lineWin + sum); await h.pause(500); } else sfx("tick");
      }
      if (r.grand) { sfx("bigwin"); await h.banner(`GRAND ${JP.GRAND.toLocaleString()}×`, 1400); }
      h.setWon(Math.min(r.maxWin, r.total));
      await h.pause(600);
      setHold(null);
    }
  }

  const cells = hold ? hold.board : grid;
  return (
    <SlotFrame {...props} id="lucky-dragon" theme={`th-dragon ${hold ? "th-free" : ""}`} music={{ base: "dragon-base", free: "dragon-free" }}
      logo={<><span className="logo-ico"><DragonSym s="D" /></span><span>LUCKY</span><em>DRAGON</em></>}
      strip={hold ? `ホールド＆ウィン ・ 残りリスピン ${"●".repeat(hold.left)}${"○".repeat(3 - hold.left)}` : "10ライン ・ 金貨6枚でホールド＆ウィン ・ 15マス全部埋めると GRAND"}
      animate={animate}
      board={<div className="dragon-wrap">
        <div className="jp-bar">{Object.entries(JP).map(([k, v]) => <span key={k} className={`jp jp-${k}`}><b>{k}</b><i className="num">{v.toLocaleString()}×</i></span>)}</div>
        <div className={`reels5 ${hold ? "hold" : ""}`}>
          {cells.map((c, i) => {
            const spin = !hold && spinning[i % COLS];
            const cell = spin ? blur[i] : c;
            return (
              <div key={i} className={`wb-cell reel-cell ${spin ? "blur" : ""} ${hl.has(i) ? "hit" : ""} ${hold && !c ? "empty" : ""} ${hold?.fresh.has(i) ? "fresh" : ""}`}>
                {cell && <DragonSym s={cell.s} v={spin ? undefined : cell.v} jp={spin ? undefined : cell.jp} />}
              </div>
            );
          })}
          {!hold && <svg className="paylines" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden>
            {lines.map((li, k) => <polyline key={k} points={LINES[li].map((r2, c) => `${c * 20 + 10},${r2 * 20 + 10}`).join(" ")} />)}
          </svg>}
        </div>
      </div>}
      sym={(s) => <DragonSym s={s} />} names={DRAGON_NAMES}
      info="10ラインで左から3個以上そろうと当たり（数字はベットに対する倍率）。ワイルドはほかの絵柄の代わりになります。金貨が6枚以上でホールド＆ウィンに突入：金貨はその場に固定され、リスピン3回。新しい金貨が出るたびに残り回数が3回に戻ります。金貨には賞金かジャックポット（MINI 15× ／ MINOR 40× ／ MAJOR 300×）が付き、15マスすべて埋めると GRAND 2,500×。最大勝利は5,000倍。"
    />
  );
}
