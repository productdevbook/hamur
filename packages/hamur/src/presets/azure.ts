import { isRefusedMethod, notImplemented } from "../shared/refused-method.ts"
import { requireNode } from "../shared/runtimes.ts"
import type { AppHandler } from "./bun.ts"
import { parseCookies } from "../shared/cookie.ts"
import { platformCalls } from "./lambda-shared.ts"

/** The members of `@azure/functions` v4's `HttpRequest` that the converter reads. */
export interface AzureHttpRequest {
  url: string
  method: string
  headers: Iterable<[string, string]> & { get(name: string): string | null }
  arrayBuffer(): Promise<ArrayBuffer>
}

/** `Cookie` of `@azure/functions` v4: `expires` is a `Date`, `maxAge` seconds. */
export interface AzureCookie {
  name: string
  value: string
  domain?: string
  path?: string
  expires?: Date
  secure?: boolean
  httpOnly?: boolean
  sameSite?: "Strict" | "Lax" | "None"
  maxAge?: number
}

/** `HttpResponseInit` of `@azure/functions` v4, the fields the converter writes. */
export interface AzureHttpResponse {
  status: number
  headers: Record<string, string>
  cookies?: AzureCookie[]
  body?: ArrayBuffer
}

const NO_BODY = new Set(["GET", "HEAD"])
const SAME_SITE = new Map<string, AzureCookie["sameSite"]>([
  ["strict", "Strict"],
  ["lax", "Lax"],
  ["none", "None"],
])

/** SWA adds this header to a request it rewrites to the API; it holds the path the browser asked for. */
const ORIGINAL_URL = "x-ms-original-url"

/** The `Request` of an Azure request; `swa` takes the path from `x-ms-original-url`, which only Static Web Apps' gateway sets. */
export async function toRequest(request: AzureHttpRequest, swa = false): Promise<Request> {
  const headers = new Headers()
  for (const [name, value] of request.headers) {
    try {
      headers.append(name, value)
    } catch {
      // a name or value the Fetch API refuses is dropped, as a gateway would
    }
  }
  const url = new URL(request.url)
  const original = swa ? request.headers.get(ORIGINAL_URL) : null
  if (original) {
    try {
      const target = new URL(original, url)
      url.pathname = target.pathname
      url.search = target.search
    } catch {
      // a header that is no URL leaves the function's own
    }
  }
  const method = request.method.toUpperCase()
  const init: RequestInit = { method, headers }
  if (!NO_BODY.has(method)) {
    const body = await request.arrayBuffer()
    if (body.byteLength) init.body = body
  }
  return new Request(url, init)
}

/**
 * A `Set-Cookie` line as a `Cookie`; an attribute the type has no field for (`Partitioned`, `Priority`) is dropped.
 * The value is the one `getCookie` reads, since the Functions host percent-encodes what it is given.
 */
export function toCookie(line: string): AzureCookie | undefined {
  const [pair = "", ...attributes] = line.split(";")
  const [found] = Object.entries(parseCookies(pair))
  if (!found) return undefined
  const cookie: AzureCookie = { name: found[0], value: found[1] }
  for (const attribute of attributes) {
    const split = attribute.indexOf("=")
    const key = (split === -1 ? attribute : attribute.slice(0, split)).trim().toLowerCase()
    const value = split === -1 ? "" : attribute.slice(split + 1).trim()
    if (key === "domain") cookie.domain = value
    else if (key === "path") cookie.path = value
    else if (key === "expires" && !Number.isNaN(Date.parse(value))) cookie.expires = new Date(value)
    else if (key === "max-age" && /^-?\d+$/.test(value)) cookie.maxAge = Number(value)
    else if (key === "secure") cookie.secure = true
    else if (key === "httponly") cookie.httpOnly = true
    else if (key === "samesite" && SAME_SITE.has(value.toLowerCase()))
      cookie.sameSite = SAME_SITE.get(value.toLowerCase())
  }
  return cookie
}

/** The answer as `HttpResponseInit`: `set-cookie` lines go to `cookies`, the body as an `ArrayBuffer`. */
export async function fromResponse(response: Response): Promise<AzureHttpResponse> {
  const headers: Record<string, string> = {}
  for (const [name, value] of response.headers) if (name !== "set-cookie") headers[name] = value
  const cookies = response.headers.getSetCookie().flatMap((line) => toCookie(line) ?? [])
  const body = await response.arrayBuffer()
  return {
    status: response.status,
    headers,
    ...(cookies.length ? { cookies } : {}),
    ...(body.byteLength ? { body } : {}),
  }
}

/** The azure-swa and azure-functions entry: `{ handler }`, the handler of `app.http`; it serves no public file and opens no listener. */
export default function serve(handler: AppHandler, options: { azure?: { swa?: boolean } } = {}) {
  requireNode()
  const swa = options.azure?.swa === true
  return {
    handler: async (request: AzureHttpRequest, _context?: unknown): Promise<AzureHttpResponse> => {
      if (isRefusedMethod(request.method)) return fromResponse(notImplemented())
      const call = platformCalls(handler, await toRequest(request, swa), undefined)
      const result = await fromResponse(await call.response)
      await call.settle()
      return result
    },
  }
}
