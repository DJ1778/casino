"use client";
import { useSyncExternalStore } from "react";

// アニメーションのオン／オフ（端末ごとに保存）。初期値は OS の「動きを減らす」設定に従う
let on = true;
const subs = new Set<() => void>();
if (typeof window !== "undefined") {
  try {
    const v = localStorage.getItem("bl.motion");
    on = v ? v === "on" : !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {}
  document.documentElement.dataset.motion = on ? "on" : "off";
}
export const motionOn = () => on;
export function setMotion(v: boolean) {
  on = v;
  try { localStorage.setItem("bl.motion", v ? "on" : "off"); } catch {}
  document.documentElement.dataset.motion = v ? "on" : "off";
  subs.forEach((f) => f());
}
export function useMotion() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => on, () => true);
}
/** アニメーションがオンのときだけ待つ */
export const pause = (ms: number) => (on ? new Promise<void>((ok) => setTimeout(ok, ms)) : Promise.resolve());
