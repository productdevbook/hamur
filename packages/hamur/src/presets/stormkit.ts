import { isRefusedMethod, notImplemented } from "../shared/refused-method.ts"
import type { AppHandler } from "./bun.ts"
import { isText, platformCalls } from "./lambda-shared.ts"
import { HOST_HEADER } from "./node.ts"

/** The fields of Stormkit's request event (`@stormkit/serverless` 2.7.4, `global.d.ts`, `RequestEvent`) that the converter reads. */
export interface StormkitEvent {
  url?: string
  path?: string
  method?: string
  body?: string | null
  headers?: Record<string, string | string[] | undefined> | null
  remoteAddress?: string
}

export interface StormkitResult {
  statusCode: number
  headers: Record<string, string | string[]>
  body?: string
  buffer?: string
}

type Callback = (error: Error | null, result: StormkitResult) => void

const NO_BODY = new Set(["GET", "HEAD"])

function requestOf(event: StormkitEvent): Request {
  const headers = new Headers()
  for (const [name, value] of Object.entries(event.headers ?? {})) {
    for (const one of Array.isArray(value) ? value : [value]) {
      if (!one) continue
      try {
        headers.append(name, one)
      } catch {
        // a name or value the Fetch API refuses is dropped, as a gateway would
      }
    }
  }
  const host = headers.get("host")
  const protocol = headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "http" ? "http" : "https"
  const target = event.url || event.path || "/"
  const url = `${protocol}://${host && HOST_HEADER.test(host) ? host : "localhost"}${target.startsWith("/") ? target : `/${target}`}`
  const method = (event.method || "GET").toUpperCase()
  return new Request(url, { method, headers, ...(!NO_BODY.has(method) && event.body ? { body: event.body } : {}) })
}

async function resultOf(response: Response): Promise<StormkitResult> {
  const headers: Record<string, string | string[]> = {}
  for (const [name, value] of response.headers) if (name !== "set-cookie") headers[name] = value
  const cookies = response.headers.getSetCookie()
  if (cookies.length) headers["set-cookie"] = cookies
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (!bytes.length) return { statusCode: response.status, headers, body: "" }
  return isText(response.headers)
    ? { statusCode: response.status, headers, body: new TextDecoder().decode(bytes) }
    : { statusCode: response.status, headers, buffer: Buffer.from(bytes).toString("base64") }
}

const tooLarge = (): StormkitResult => ({
  statusCode: 413,
  headers: { "content-type": "text/plain; charset=utf-8" },
  body: "Payload Too Large",
})

/** The stormkit entry: `{ handler }`, which the generated server entry exports as `handler`: `(event, context, callback?)` answering `{ statusCode, headers, body | buffer }`, the Lambda-style function `@stormkit/serverless` wraps an app into. */
export default function serve(handler: AppHandler, options: { maxRequestBodySize?: number } = {}) {
  const limit = options.maxRequestBodySize
  return {
    handler: async (
      event: StormkitEvent,
      context?: { callbackWaitsForEmptyEventLoop?: boolean },
      callback?: Callback,
    ): Promise<StormkitResult> => {
      if (context) context.callbackWaitsForEmptyEventLoop = false
      let result: StormkitResult
      if (isRefusedMethod(event.method || "GET")) result = await resultOf(notImplemented())
      else if (limit !== undefined && Buffer.byteLength(event.body ?? "") > limit) result = tooLarge()
      else {
        const call = platformCalls(handler, requestOf(event), event.remoteAddress)
        result = await resultOf(await call.response)
        await call.settle()
      }
      callback?.(null, result)
      return result
    },
  }
}
