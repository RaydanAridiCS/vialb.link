import { getContainer } from "@/server/container";
import { NotFoundError } from "@/server/errors";
import { errorResponse } from "@/server/http/error-mapper";

/** GET /api/bio/:handle/contact/:id: the contact card of a published bio page, as a file phones can save. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ handle: string; id: string }> },
) {
  try {
    const { handle, id } = await params;
    const file = await getContainer().bio.contactFile(handle, id);
    if (!file) throw new NotFoundError("Contact not found");
    return new Response(file.body, {
      headers: {
        "Content-Type": "text/vcard; charset=utf-8",
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
