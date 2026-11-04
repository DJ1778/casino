"use client";
import { useRef, useState } from "react";
import { motionOn } from "@/lib/motion";
import { sfx } from "@/lib/sound";

/**
 * 手札ごとに「何枚まで見せるか」を管理し、配る順番どおりに1枚ずつ増やす。
 * アニメーションがオフなら一度に全部見せる。
 */
export function useDealSeq(stepMs = 420) {
  const [shown, setShown] = useState<Record<string, number>>({});
  const [dealing, setDealing] = useState(false);
  const busy = useRef(false);

  async function play(start: Record<string, number>, steps: string[]) {
    if (!motionOn() || steps.length === 0) {
      const end = { ...start };
      steps.forEach((h) => (end[h] = (end[h] ?? 0) + 1));
      setShown(end);
      if (steps.length) sfx("card");
      return;
    }
    busy.current = true;
    setDealing(true);
    const cur = { ...start };
    setShown({ ...cur });
    for (const h of steps) {
      await new Promise((ok) => setTimeout(ok, stepMs));
      cur[h] = (cur[h] ?? 0) + 1;
      setShown({ ...cur });
      sfx("card");
    }
    await new Promise((ok) => setTimeout(ok, 380));
    setDealing(false);
    busy.current = false;
  }

  return { shown, setShown, play, dealing };
}
