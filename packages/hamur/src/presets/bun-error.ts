import { createError } from "../app/error.ts"
import type { Logger } from "../log/logger.ts"
import { errorDocument } from "../runtime/error-page.ts"
import { useLogger } from "../server/event.ts"
import { errorJson, prefersHtml } from "../server/handler.ts"

/** The request a thrown object escaped from; Bun's `error` handler gets the error alone. */
const requests = new WeakMap<object, Request>()

/** Runs `work`; what it throws is tied to `request` so `serveError` can log and answer for it. */
export async function noting<T>(request: Request, work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    if (typeof error === "object" && error !== null) requests.set(error, request)
    throw error
  }
}

/**
 * The `error` option of `Bun.serve`: what escapes the app handler is logged and answered with Hamur's 500, the HTML page or
 * the JSON the request prefers, never Bun's own text and never with the message or stack of the throw.
 */
export function serveError(logger: () => Logger = useLogger): (error: unknown) => Response {
  return (thrown) => {
    const request = typeof thrown === "object" && thrown !== null ? requests.get(thrown) : undefined
    const path = request ? new URL(request.url).pathname : undefined
    logger()
      .child({ name: "hamur" })
      .error(thrown, undefined, {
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
}
