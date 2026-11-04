import { consumeVerification } from "@/lib/verify";

// メールのリンクから開かれる。結果に応じて画面へリダイレクト
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const ok = token.length > 10 && (await consumeVerification(token));
  return Response.redirect(new URL(ok ? "/?verified=1" : "/?verify_error=1", req.url), 303);
}
