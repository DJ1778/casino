"use client";
// 音声ファイルを使わず Web Audio で鳴らす短い効果音。ブラウザの仕様上、最初のクリック以降に鳴る。
type Kind = "bet" | "win" | "bigwin" | "lose" | "tick" | "gem" | "boom" | "card" | "cashout" | "scatter" | "drop" | "bomb";
let ctx: AudioContext | null = null;
let muted = false;
try { muted = localStorage.getItem("bl.muted") === "1"; } catch {}

export const isMuted = () => muted;
/** BGM などほかのモジュールと AudioContext を共有する */
export function getCtx() { ctx ??= new AudioContext(); if (ctx.state === "suspended") void ctx.resume(); return ctx; }
export function setMuted(m: boolean) { muted = m; try { localStorage.setItem("bl.muted", m ? "1" : "0"); } catch {} }

function tone(freq: number, at: number, dur: number, type: OscillatorType = "sine", gain = 0.12, slideTo?: number) {
  const c = ctx!;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime + at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + at + dur);
  g.gain.setValueAtTime(0.0001, c.currentTime + at);
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + at);
  o.stop(c.currentTime + at + dur + 0.02);
}

export function sfx(kind: Kind) {
  if (muted || typeof window === "undefined") return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    switch (kind) {
      case "bet": tone(420, 0, 0.09, "sine", 0.09, 300); break;
      case "tick": tone(1600, 0, 0.035, "sine", 0.04); break;
      case "card": tone(900, 0, 0.04, "triangle", 0.05, 500); break;
      case "gem": tone(880, 0, 0.09, "sine", 0.1); tone(1320, 0.06, 0.12, "sine", 0.08); break;
      case "win": tone(660, 0, 0.1, "triangle"); tone(990, 0.09, 0.16, "triangle"); break;
      case "cashout": tone(523, 0, 0.08, "triangle"); tone(784, 0.07, 0.08, "triangle"); tone(1046, 0.14, 0.18, "triangle"); break;
      case "bigwin": [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.07, 0.2, "triangle", 0.1)); break;
      case "lose": tone(330, 0, 0.16, "sine", 0.07, 220); tone(247, 0.12, 0.25, "sine", 0.06, 180); break;
      case "scatter": [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.06, 0.25, "sine", 0.09)); break;
      case "drop": tone(180, 0, 0.06, "triangle", 0.05, 120); break;
      case "bomb": tone(110, 0, 0.3, "sine", 0.18, 45); [1046, 1318, 1568].forEach((f, i) => tone(f, 0.08 + i * 0.05, 0.2, "triangle", 0.08)); break;
      case "boom": tone(140, 0, 0.45, "sine", 0.22, 35); tone(70, 0, 0.5, "triangle", 0.12, 30); break;
    }
  } catch {}
}

/** 損益に応じた結果音 */
export function sfxResult(stake: bigint | string, payout: bigint | string) {
  const s = BigInt(stake), p = BigInt(payout);
  sfx(p >= s * 10n ? "bigwin" : p > s ? "win" : p < s ? "lose" : "tick");
}
