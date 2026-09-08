import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/admin-dashboard";
import { getAdminData } from "@/lib/admin";
import { getSession } from "@/lib/session";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect("/");

  const data = await getAdminData();
  return <AdminDashboard data={data} />;
}
