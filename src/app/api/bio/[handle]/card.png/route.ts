import { getContainer } from "@/server/container";
import { NotFoundError } from "@/server/errors";
import { errorResponse } from "@/server/http/error-mapper";

/** GET /api/bio/:handle/card.png: the picture link previews show for a published bio page. */
export async function GET(_request: Request, { params }: { params: Promise<{ handle: string }> }) {
  try {
    const { bio, card } = getContainer();
    const page = await bio.getPublic((await params).handle);
    if (!page) throw new NotFoundError("Page not found");
    const image = await card.forBioPage(page);
    return new Response(image.body as BodyInit, {
      headers: { "Content-Type": image.contentType, "Cache-Control": "public, max-age=3600" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
