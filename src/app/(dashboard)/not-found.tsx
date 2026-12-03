import Link from "next/link";
import { PageMessage } from "@/components/states";
import { Button } from "@/components/ui/button";

export default function DashboardNotFound() {
  return (
    <PageMessage
      title="Nothing lives here"
      actions={
        <>
          <Button asChild>
            <Link href="/dashboard/links">All links</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/dashboard">Overview</Link>
          </Button>
        </>
      }
    >
      <p>
        This link was deleted, or it belongs to a workspace you are not showing. If it is a team&apos;s link,
        switch to that team in the workspace menu and open it again.
      </p>
    </PageMessage>
  );
}
