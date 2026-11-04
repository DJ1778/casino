import "server-only";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data, (_k, v) => (typeof v === "bigint" ? v.toString() : v)), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function route(fn: (req: Request) => Promise<unknown>) {
  return async (req: Request) => {
    try {
      return json(await fn(req));
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.message }, e.status);
      if (e instanceof ZodError) return json({ error: "入力内容が正しくありません。" }, 400);
      console.error(e);
      return json({ error: "サーバーでエラーが起きました。もう一度お試しください。" }, 500);
    }
  };
}
