import { getContainer } from "@/server/container";
import { NotFoundError } from "@/server/errors";
import { withSession } from "@/server/http/session-route";

/** GET /api/app/bio/qr?format=png|svg&download=1: the signed-in person's bio page as a QR code. */
export const GET = withSession(async (request, actor) => {
  const { bio, qr } = getContainer();
  const { profile } = await bio.getEditor(actor);
  if (!profile) throw new NotFoundError("Create your page first");
  const params = request.nextUrl.searchParams;
  const format = params.get("format") === "svg" ? "svg" : "png";
  const image = await qr.render(profile.pageUrl, format, { size: 1024 });
  return new Response(image.body as BodyInit, {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "private, no-store",
      ...(params.get("download") === "1"
        ? { "Content-Disposition": `attachment; filename="${profile.handle}-qr.${format}"` }
        : {}),
    },
  });
});
