"use client";
// Web Audio で鳴らすオリジナルの BGM（音声ファイルなし）。通常時とフリースピン中で曲が変わる
import { getCtx, isMuted } from "./sound";

type Track = { bpm: number; chords: number[][]; bass: number[]; lead: number[]; drums: "pop" | "drive"; leadWave: OscillatorType };
const R = -1;
const TRACKS: Record<"base" | "free", Track> = {
  // C → Am → F → G のくり返し。8分音符 × 8 × 8小節
  base: {
    bpm: 116, leadWave: "square", drums: "pop",
    chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    bass: [36, 33, 29, 31, 36, 33, 29, 31],
    lead: [
      72, R, 76, 79, 76, R, 74, 72,   69, R, 72, 76, 74, 72, 69, R,
      65, 69, 72, R, 74, 72, 69, 67,  67, R, 71, 74, 79, R, 77, 74,
      76, R, 79, 84, 81, 79, 76, R,   72, 74, 76, R, 79, 76, 72, R,
      77, R, 76, 74, 72, R, 69, 72,   71, 72, 74, 77, 76, 74, 72, R,
    ],
  },
  // Am → F → C → G、テンポを上げて盛り上げる
  free: {
    bpm: 142, leadWave: "sawtooth", drums: "drive",
    chords: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]],
    bass: [33, 29, 36, 31, 33, 29, 36, 31],
    lead: [
      81, 76, 72, 76, 81, 84, 81, 76,  77, 72, 69, 72, 77, 81, 77, 72,
      79, 76, 72, 76, 79, 84, 79, 76,  79, 74, 71, 74, 79, 83, 86, 83,
      88, R, 86, 84, 81, R, 84, 86,    84, R, 81, 77, 76, 77, 81, R,
      84, 83, 79, 76, 79, 84, 88, R,   86, 83, 79, 74, 79, 83, 86, 91,
    ],
  },
};

let on = true;
try { on = localStorage.getItem("bl.music") !== "off"; } catch {}
let current: keyof typeof TRACKS | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0, nextAt = 0;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

export const musicOn = () => on;
export function setMusicOn(v: boolean) {
  on = v;
  try { localStorage.setItem("bl.music", v ? "on" : "off"); } catch {}
  if (!v) pauseMusic(); else if (current) playMusic(current);
}

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

function note(ctx: AudioContext, m: number, t: number, dur: number, type: OscillatorType, vol: number, cutoff = 4000) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = hz(m);
  f.type = "lowpass"; f.frequency.value = cutoff;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(master!);
  o.start(t); o.stop(t + dur + 0.05);
}
function hit(ctx: AudioContext, t: number, kind: "kick" | "snare" | "hat", vol = 1) {
  if (kind === "kick") {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.5 * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(master!); o.start(t); o.stop(t + 0.2);
    return;
  }
  noise ??= (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise;
  f.type = kind === "hat" ? "highpass" : "bandpass"; f.frequency.value = kind === "hat" ? 7000 : 1800;
  const len = kind === "hat" ? 0.04 : 0.16;
  g.gain.setValueAtTime((kind === "hat" ? 0.12 : 0.32) * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(master!); src.start(t); src.stop(t + len + 0.02);
}

function schedule() {
  const ctx = getCtx(), tr = TRACKS[current!];
  const eighth = 60 / tr.bpm / 2;
  while (nextAt < ctx.currentTime + 0.15) {
    const bar = Math.floor(step / 8) % 8, inBar = step % 8;
    const t = nextAt;
    if (inBar === 0) tr.chords[bar].forEach((m) => note(ctx, m, t, eighth * 7.5, "triangle", 0.045, 1800));
    if ([0, 3, 4, 6].includes(inBar) || (tr.drums === "drive" && inBar % 2 === 0)) note(ctx, tr.bass[bar], t, eighth * 0.9, "sawtooth", 0.09, 700);
    const lm = tr.lead[step % tr.lead.length];
    if (lm !== R) note(ctx, lm, t, eighth * 0.95, tr.leadWave, 0.05, tr.leadWave === "sawtooth" ? 2600 : 3200);
    if (inBar % 4 === 0) hit(ctx, t, "kick");
    if (tr.drums === "drive" && inBar % 4 === 2) hit(ctx, t, "kick", 0.6);
    if (inBar % 4 === 2) hit(ctx, t, "snare");
    hit(ctx, t, "hat", inBar % 2 ? 1 : 0.5);
    nextAt += eighth;
    step++;
  }
}

function pauseMusic() {
  if (timer) clearInterval(timer);
  timer = null;
  if (master) { const m = master; m.gain.setTargetAtTime(0, getCtx().currentTime, 0.08); setTimeout(() => m.disconnect(), 400); master = null; }
}

/** 曲を切り替えて再生（ミュート中や BGM オフなら何もしない） */
export function playMusic(name: keyof typeof TRACKS) {
  current = name;
  pauseMusic();
  if (!on || isMuted() || typeof window === "undefined") return;
  const ctx = getCtx();
  master = ctx.createGain();
  master.gain.value = 0.0001;
  master.gain.setTargetAtTime(0.75, ctx.currentTime, 0.25);
  master.connect(ctx.destination);
  step = 0; nextAt = ctx.currentTime + 0.08;
  timer = setInterval(schedule, 25);
}
export function stopMusic() { current = null; pauseMusic(); }
