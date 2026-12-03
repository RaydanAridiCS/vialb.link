import { getContainer } from "@/server/container";
import { withSession } from "@/server/http/session-route";

/** GET /api/app/bio/subscribers.csv: everyone who signed up on the signed-in person's bio page. */
export const GET = withSession(async (_request, actor) => {
  const csv = await getContainer().bioAudience.exportCsv(actor);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="sign-ups.csv"',
      "Cache-Control": "private, no-store",
    },
  });
});
