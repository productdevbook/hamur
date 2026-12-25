import type { IncomingMessage } from "node:http"
import { isRefusedMethod, notImplemented } from "../shared/refused-method.ts"
import type { AppHandler } from "./bun.ts"
import { finish, platformCalls } from "./lambda-shared.ts"
import { HOST_HEADER, toRequest } from "./node.ts"

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.split(",")[0]?.trim()

/** The URL origin the visitor used: EdgeOne forwards it in `x-forwarded-host` or `eo-pages-host`, and `host` is its internal origin. */
export function publicOrigin(req: IncomingMessage): string | undefined {
  const forwarded = first(req.headers["x-forwarded-host"]) || first(req.headers["eo-pages-host"])
  if (!forwarded || !HOST_HEADER.test(forwarded)) return undefined
  return `${first(req.headers["x-forwarded-proto"]) === "http" ? "http" : "https"}://${forwarded}`
}

const tooLarge = () =>
  new Response("Payload Too Large", {
    status: 413,
    headers: { "content-type": "text/plain; charset=utf-8", connection: "close" },
  })

/** `body`, which ends once `settle` has: EdgeOne reads it after the handler returned and gives the function no `waitUntil`, so the open answer keeps it running. */
function heldOpen(body: ReadableStream<Uint8Array>, settle: () => Promise<void>): ReadableStream<Uint8Array> {
  const reader = body.getReader()
  return new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        const { done, value } = await reader.read().catch(async (error) => {
          await settle().catch(() => {})
          throw error
        })
        if (!done) return controller.enqueue(value)
        await settle()
        controller.close()
      },
      async cancel(reason) {
        await finish(reader.cancel(reason), settle)
      },
    },
    { highWaterMark: 0 },
  )
}

/** The edgeone-pages entry: `{ handler }`, the default export of `handler.js`: `async (req: IncomingMessage) => Response`; it serves no public file and opens no listener. */
export default function serve(handler: AppHandler, options: { maxRequestBodySize?: number } = {}) {
  const limit = options.maxRequestBodySize
  return {
    handler: async (req: IncomingMessage): Promise<Response> => {
      if (isRefusedMethod(req.method ?? "GET")) return notImplemented()
      if (limit !== undefined && Number(req.headers["content-length"]) > limit) return tooLarge()
      const controller = new AbortController()
      let exceeded!: () => void
      const overflow = new Promise<undefined>((resolve) => (exceeded = () => resolve(undefined)))
      const request = toRequest(
        req,
        controller.signal,
        limit === undefined ? undefined : { limit, onExceed: exceeded },
        publicOrigin(req),
      )
      const call = platformCalls(handler, request, undefined)
      try {
        let response = await Promise.race([call.response, overflow])
        if (!response) {
          controller.abort()
          response = tooLarge()
        }
        if (response.body) return new Response(heldOpen(response.body, call.settle), response)
        await call.settle()
        return response
      } catch (error) {
        await call.settle().catch(() => {})
        throw error
      }
    },
  }
}
