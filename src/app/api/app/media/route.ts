import { LIMITS } from "@/lib/constants";
import { isMediaPurpose } from "@/lib/media";
import { getContainer } from "@/server/container";
import { ValidationError } from "@/server/errors";
import { readLimitedBody } from "@/server/http/read-body";
import { withSessionMutation } from "@/server/http/session-route";
import { tooBig } from "@/server/services/media.service";

/** POST /api/app/media?purpose=preview: the request body is the picture itself. Answers with its id and address. */
export const POST = withSessionMutation<Record<string, never>>(async (request, actor) => {
  const purpose = request.nextUrl.searchParams.get("purpose");
  if (!isMediaPurpose(purpose)) throw new ValidationError("Unknown kind of picture");
  const file = await readLimitedBody(request, LIMITS.mediaUploadMaxBytes);
  if (!file) throw tooBig();
  const saved = await getContainer().media.upload(actor, purpose, file);
  return Response.json(saved, { status: 201, headers: { "Cache-Control": "no-store" } });
});
