// PKチャレンジ：ゴールを5つのエリアに分け、キーパーが守るエリアは毎回あらかじめ決まっている（難易度で1〜3エリア）。
// 決めるたびに倍率が上がり、いつでも受け取れる。外したら終わり。最大5本。
import { shuffledIdx } from "../slots/common";

export const ZONES = 5, KICKS = 5;
export const LEVELS = { easy: 1, normal: 2, hard: 3 } as const;
export type Level = keyof typeof LEVELS;
const RTP = 0.97;
export const multAfter = (level: Level, goals: number) => {
  if (goals === 0) return 1;
  const p = (ZONES - LEVELS[level]) / ZONES;
  return Math.floor((RTP / p ** goals) * 100) / 100;
};
/** 5本ぶんのキーパーの守備エリアを決める */
export const keeperPlan = (next: () => number, level: Level) => Array.from({ length: KICKS }, () => shuffledIdx(next, ZONES).slice(0, LEVELS[level]));
