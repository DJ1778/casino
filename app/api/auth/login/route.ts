import bcrypt from "bcryptjs";
import { z } from "zod";
import { createSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, route } from "@/lib/http";

const body = z.object({ email: z.string().trim().toLowerCase(), password: z.string() });

export const POST = route(async (req) => {
  const { email, password } = body.parse(await req.json());
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    throw new ApiError(401, "メールアドレスかパスワードが違います。");
  await createSession(user.id);
  return { ok: true };
});
