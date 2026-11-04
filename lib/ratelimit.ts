import "server-only";
import { prisma } from "./db";
import { ApiError } from "./http";

/** key の直近 windowMs 内の記録が max 以上なら 429 を投げる */
export async function assertUnder(key: string, max: number, windowMs: number, message: string) {
  const n = await prisma.rateEvent.count({ where: { key, createdAt: { gte: new Date(Date.now() - windowMs) } } });
  if (n >= max) throw new ApiError(429, message);
}

export async function record(...keys: string[]) {
  await prisma.rateEvent.createMany({ data: keys.map((key) => ({ key })) });
  // たまに古い記録を掃除
  if (Math.random() < 0.02) await prisma.rateEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 864e5) } } });
}

export async function clear(key: string) {
  await prisma.rateEvent.deleteMany({ where: { key } });
}

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

export const MIN = 60_000;
