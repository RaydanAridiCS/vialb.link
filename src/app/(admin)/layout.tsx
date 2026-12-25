import { ArrowLeft, Flag, Link2, ScrollText, Server, Users } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { requireAdminSession } from "@/server/auth/session";
import { getContainer } from "@/server/container";

export default async function AdminLayout({ children }: LayoutProps<"/">) {
  const { session, actor } = await requireAdminSession();
  const waiting = await getContainer().abuseReports.openCount(actor);
  return (
    <AppShell
      user={{ name: session.user.name, email: session.user.email, isAdmin: true }}
      items={[
        { href: "/admin", label: "Instance", icon: <Server />, exact: true },
        { href: "/admin/users", label: "Users", icon: <Users /> },
        { href: "/admin/links", label: "All links", icon: <Link2 /> },
        { href: "/admin/reports", label: "Reports", icon: <Flag />, waiting },
        { href: "/admin/log", label: "Admin log", icon: <ScrollText /> },
        { href: "/dashboard", label: "My dashboard", icon: <ArrowLeft />, exact: true },
      ]}
    >
      {children}
    </AppShell>
  );
}
