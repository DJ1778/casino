import "server-only";
import { MAX_WIN_CHANCE, type SlotMeta } from "./common";
import * as deepsea from "./deepsea";
import * as dragon from "./dragon";
import * as heist from "./heist";
import * as sushi from "./sushi";
import * as temple from "./temple";
import * as world from "./world";

type Engine = { META: SlotMeta; play: (next: () => number, opts: { ante?: boolean; buy?: string | null }) => { total: number; capped: boolean; freeAwarded: number } & Record<string, unknown> };
export const SLOTS: Record<string, Engine> = Object.fromEntries([world, sushi, deepsea, heist, dragon, temple].map((m) => [m.META.id, m as unknown as Engine]));
/** 履歴やランキングで使うゲーム名（旧スロットの「スロット」も含む） */
export const SLOT_GAME_NAMES = ["スロット", ...Object.values(SLOTS).map((s) => s.META.name)];
export { MAX_WIN_CHANCE };
