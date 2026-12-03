import "server-only";
import type { NextRequest } from "next/server";
import { env } from "@/lib/env";
import { actorFromSession, getSession } from "@/server/auth/session";
import type { Actor } from "@/server/domain/types";
import { ForbiddenError, UnauthorizedError } from "@/server/errors";
import { errorResponse } from "./error-mapper";

type Handler<P> = (
  request: NextRequest,
  actor: Extract<Actor, { kind: "user" }>,
  params: P,
) => Promise<Response>;

/**
 * Cookie-session route handlers used by the dashboard (GET-only downloads:
 * QR images, CSV/JSON exports). The public REST API uses `withApiKey`.
 */
export function withSession<P>(handler: Handler<P>) {
  return async (request: NextRequest, context: { params: Promise<P> }): Promise<Response> => {
    try {
      const session = await getSession();
      if (!session) throw new UnauthorizedError();
      return await handler(request, await actorFromSession(session), await context.params);
    } catch (error) {
      return errorResponse(error, { "Cache-Control": "no-store" });
    }
  };
}

/**
 * Like `withSession`, for routes that change something. Browsers send `Origin` with every POST, so a request
 * from another site (which would carry the visitor's cookies) is refused before anything is read.
 */
export function withSessionMutation<P>(handler: Handler<P>) {
  const run = withSession(handler);
  return async (request: NextRequest, context: { params: Promise<P> }): Promise<Response> => {
    if (request.headers.get("origin") !== new URL(env.SITE_URL).origin) {
      return errorResponse(new ForbiddenError("This request did not come from this site"), {
        "Cache-Control": "no-store",
      });
    }
    return run(request, context);
  };
}
