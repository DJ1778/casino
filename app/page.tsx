import { redirect } from "next/navigation";
import Lounge from "@/components/Lounge";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const u = await currentUser();
  if (!u) redirect("/login");
  return <Lounge name={u.name} />;
}
