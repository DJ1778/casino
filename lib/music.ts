"use client";
// BGM の再生制御。音源と楽譜は music-engine.ts。通常時とフリースピン中で曲が変わる
import { type Bus, type TrackName, makeBus, scheduleStep, stepSeconds } from "./music-engine";
import { getCtx, isMuted } from "./sound";

let on = true;
try { on = localStorage.getItem("bl.music") !== "off"; } catch {}
let current: TrackName | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0, nextAt = 0;
let out: GainNode | null = null;
let bus: Bus | null = null;

export const musicOn = () => on;
export function setMusicOn(v: boolean) {
  on = v;
  try { localStorage.setItem("bl.music", v ? "on" : "off"); } catch {}
  if (!v) fadeOut(); else if (current) playMusic(current);
}

function fadeOut() {
  if (timer) clearInterval(timer);
  timer = null;
  if (out) {
    const o = out;
    o.gain.setTargetAtTime(0.0001, getCtx().currentTime, 0.15);
    setTimeout(() => o.disconnect(), 900);
    out = null; bus = null;
  }
}

/** 曲を切り替えて再生（ミュート中や BGM オフなら何もしない） */
export function playMusic(name: TrackName) {
  current = name;
  fadeOut();
  if (!on || isMuted() || typeof window === "undefined") return;
  const ctx = getCtx();
  out = ctx.createGain();
  out.gain.value = 0.0001;
  out.gain.setTargetAtTime(0.8, ctx.currentTime, 0.4);
  out.connect(ctx.destination);
  bus = makeBus(ctx, out);
  step = 0; nextAt = ctx.currentTime + 0.1;
  const b = bus, n = name;
  timer = setInterval(() => {
    while (nextAt < ctx.currentTime + 0.2) { scheduleStep(b, n, step, nextAt); nextAt += stepSeconds(n); step++; }
  }, 30);
}
export function stopMusic() { current = null; fadeOut(); }
