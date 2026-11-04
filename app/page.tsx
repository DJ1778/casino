import { redirect } from "next/navigation";
import Lounge from "@/components/Lounge";
import VerifyPending from "@/components/VerifyPending";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await currentUser();
  if (!u) redirect("/login");
  const sp = await searchParams;
  if (!u.emailVerifiedAt) return <VerifyPending email={u.email} failed={sp.verify_error === "1"} />;
  return <Lounge name={u.name} verifiedNow={sp.verified === "1"} />;
}
