import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import type { Tx } from "./db";
import { floatsFromBytes, hmacMessage } from "./fair-shared";

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const newServerSeed = () => randomBytes(32).toString("hex");
export const newClientSeed = () => randomBytes(8).toString("hex");

export type Fair = { floats: number[]; nonce: number; seedHash: string; clientSeed: string };

/** ノンスを1つ進めて、そのベット用の乱数列を返す */
export async function nextFloats(tx: Tx, userId: string, count: number): Promise<Fair> {
  const s = await tx.seed.upsert({
    where: { userId },
    create: { userId, serverSeed: newServerSeed(), clientSeed: newClientSeed(), nonce: 1 },
    update: { nonce: { increment: 1 } },
  });
  const nonce = s.nonce - 1;
  const floats: number[] = [];
  for (let round = 0; floats.length < count; round++)
    floats.push(...floatsFromBytes(createHmac("sha256", s.serverSeed).update(hmacMessage(s.clientSeed, nonce, round)).digest()));
  return { floats: floats.slice(0, count), nonce, seedHash: sha256(s.serverSeed), clientSeed: s.clientSeed };
}

export type FairStream = { next: () => number; nonce: number; seedHash: string };

/** ノンスを1つ進めて、必要なだけ乱数を取り出せるストリームを返す（スロットのように使う数が決まっていないゲーム用） */
export async function nextStream(tx: Tx, userId: string): Promise<FairStream> {
  const s = await tx.seed.upsert({
    where: { userId },
    create: { userId, serverSeed: newServerSeed(), clientSeed: newClientSeed(), nonce: 1 },
    update: { nonce: { increment: 1 } },
  });
  const nonce = s.nonce - 1;
  let buf: number[] = [], round = 0;
  return {
    nonce,
    seedHash: sha256(s.serverSeed),
    next() {
      if (!buf.length) buf = floatsFromBytes(createHmac("sha256", s.serverSeed).update(hmacMessage(s.clientSeed, nonce, round++)).digest());
      return buf.shift()!;
    },
  };
}
