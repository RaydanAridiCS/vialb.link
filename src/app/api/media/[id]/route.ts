import type { NextRequest } from "next/server";
import { z } from "zod";
import { getContainer } from "@/server/container";
import { NotFoundError } from "@/server/errors";
import { errorResponse } from "@/server/http/error-mapper";

/** A picture never runs or loads anything, even when someone opens it as a page. */
const CSP = "default-src 'none'; sandbox";

/** GET /api/media/:id: an uploaded picture. Public, because it is shown on public pages. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) throw new NotFoundError("Picture not found");
    const { media, data } = await getContainer().media.open(id);
    const etag = `"${media.contentHash}"`;
    const headers = {
      "Content-Security-Policy": CSP,
      "X-Content-Type-Options": "nosniff",
      // A day, not forever: pictures of banned people must disappear.
      "Cache-Control": "public, max-age=86400",
      ETag: etag,
    };
    if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
    return new Response(new Uint8Array(data), {
      headers: {
        ...headers,
        "Content-Type": media.contentType,
        "Content-Length": String(media.byteSize),
        "Content-Disposition": "inline",
      },
    });
  } catch (error) {
    return errorResponse(error, { "Content-Security-Policy": CSP, "Cache-Control": "no-store" });
  }
}
