import { createError } from "../app/error.ts"
import type { Logger } from "../log/logger.ts"
import { errorDocument } from "../runtime/error-page.ts"
import { useLogger } from "../server/event.ts"
import { errorJson, prefersHtml } from "../server/handler.ts"

/**
 * The answer to what escapes the app handler on `Bun.serve`: it is logged and answered with Hamur's 500, the HTML page or the
 * JSON the request prefers, never Bun's own text and never with the message or stack of the throw. Bun's `error` option
 * gives the error alone.
 */
export function serveError(thrown: unknown, request?: Request, logger: Logger = useLogger()): Response {
  const path = request ? new URL(request.url).pathname : undefined
  logger.child({ name: "hamur" }).error(thrown, undefined, {
    phase: "request",
    status: 500,
    ...(request && path !== undefined ? { method: request.method, path } : {}),
  })
  const error = createError({ status: 500 })
  if (!request || !prefersHtml(request)) return errorJson(error)
  return new Response(errorDocument({ ...error.toJSON(), url: path ?? "" }), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  })
}
