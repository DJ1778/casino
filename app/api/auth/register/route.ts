import bcrypt from "bcryptjs";
import { z } from "zod";
import { createSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, route } from "@/lib/http";
import { startingWallets } from "@/lib/wallet";

const body = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().min(1).max(20),
  password: z.string().min(8).max(200),
});

export const POST = route(async (req) => {
  const { email, name, password } = body.parse(await req.json());
  if (await prisma.user.findUnique({ where: { email } })) throw new ApiError(409, "このメールアドレスはすでに登録されています。");
  const user = await prisma.user.create({
    data: { email, name, passwordHash: await bcrypt.hash(password, 10), wallets: { create: startingWallets() } },
  });
  await createSession(user.id);
  return { ok: true };
});
