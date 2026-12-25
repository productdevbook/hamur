import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2152 } from "../shared/diagnostics/server/HAMUR_E2152.ts"
import { isRefusedMethod, notImplemented } from "../shared/refused-method.ts"
import { requireNode } from "../shared/runtimes.ts"
import type { AppHandler } from "./bun.ts"
import { isText, finish, platformCalls } from "./lambda-shared.ts"

export interface CloudFrontHeaders {
  [name: string]: Array<{ key?: string; value: string }> | undefined
}

/** `Records[0].cf.request` of a viewer-request or origin-request event; `body` is there only when the trigger has Include Body. */
export interface CloudFrontRequest {
  clientIp?: string
  method?: string
  uri?: string
  querystring?: string
  headers?: CloudFrontHeaders
  body?: { inputTruncated?: boolean; action?: "read-only" | "replace"; encoding?: "base64" | "text"; data?: string }
}

export interface CloudFrontEvent {
  Records?: Array<{ cf?: { config?: { eventType?: string }; request?: CloudFrontRequest } }>
}

export interface CloudFrontResult {
  status: string
  statusDescription: string
  headers: Record<string, Array<{ key: string; value: string }>>
  body?: string
  bodyEncoding?: "text" | "base64"
}

/** The size of a generated response, headers and body, from the quotas page: 1 MB for an origin-request trigger, 40 KB for a viewer-request one. */
export const ORIGIN_REQUEST_LIMIT = 1024 * 1024
export const VIEWER_REQUEST_LIMIT = 40 * 1024
export const TOO_LARGE = "Response too large for Lambda@Edge"

const NO_BODY = new Set(["GET", "HEAD"])
const DISALLOWED = new Set([
  "connection",
  "expect",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "proxy-connection",
  "trailer",
  "upgrade",
  "x-accel-buffering",
  "x-accel-charset",
  "x-accel-limit-rate",
  "x-accel-redirect",
  "x-amzn-auth",
  "x-amzn-cf-billing",
  "x-amzn-cf-id",
  "x-amzn-cf-xff",
  "x-amzn-errortype",
  "x-amzn-fle-profile",
  "x-amzn-header-count",
  "x-amzn-header-order",
  "x-amzn-lambda-integration-tag",
  "x-amzn-requestid",
  "x-cache",
  "x-forwarded-proto",
  "x-real-ip",
  "cloudfront-viewer-cert-pem",
  "client-cert",
  "client-cert-chain",
])
const DISALLOWED_PREFIX = ["x-amz-cf-", "x-edge-"]
const READ_ONLY = new Set(["content-length", "transfer-encoding", "via", "cdn-loop"])
const REASONS: Record<number, string> = {
  200: "OK",
  201: "Created",
  202: "Accepted",
  204: "No Content",
  206: "Partial Content",
  301: "Moved Permanently",
  302: "Found",
  303: "See Other",
  304: "Not Modified",
  307: "Temporary Redirect",
  308: "Permanent Redirect",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  409: "Conflict",
  410: "Gone",
  413: "Payload Too Large",
  422: "Unprocessable Entity",
  429: "Too Many Requests",
  500: "Internal Server Error",
  501: "Not Implemented",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
}

const encoder = new TextEncoder()

function toBase64(bytes: Uint8Array): string {
  let binary = ""
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return btoa(binary)
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
}

const titleCase = (name: string): string =>
  name.replace(/(^|-)([a-z])/g, (_, dash: string, letter: string) => dash + letter.toUpperCase())

function cloudFrontRequest(event: CloudFrontEvent): CloudFrontRequest {
  const request = event.Records?.[0]?.cf?.request
  if (!request)
    throw new DiagnosticError(HAMUR_E2152, {
      event: "Lambda@Edge event",
      expected: "a CloudFront origin-request event with Records[0].cf.request",
    })
  return request
}

/** The `Request` of an event, the client address, and whether CloudFront cut the body short (`inputTruncated`). */
export function toRequest(event: CloudFrontEvent): { request: Request; address?: string; truncated: boolean } {
  const source = cloudFrontRequest(event)
  const headers = new Headers()
  for (const [name, entries] of Object.entries(source.headers ?? {})) {
    for (const entry of entries ?? []) {
      try {
        headers.append(entry.key || name, entry.value)
      } catch {
        // a name or value the Fetch API refuses is dropped, as the edge would
      }
    }
  }
  const method = (source.method ?? "GET").toUpperCase()
  const path = source.uri || "/"
  const query = source.querystring ? `?${source.querystring.replace(/^\?/, "")}` : ""
  const url = `https://${headers.get("host") ?? "localhost"}${path.startsWith("/") ? path : `/${path}`}${query}`
  const init: RequestInit = { method, headers }
  const body = source.body
  if (!NO_BODY.has(method) && body?.data) init.body = body.encoding === "text" ? body.data : fromBase64(body.data)
  return { request: new Request(url, init), address: source.clientIp, truncated: body?.inputTruncated === true }
}

function resultOf(
  status: number,
  headers: Headers,
  body: string,
  bodyEncoding: "text" | "base64" | undefined,
): CloudFrontResult {
  const out: CloudFrontResult["headers"] = {}
  const add = (name: string, value: string) => {
    if (DISALLOWED.has(name) || READ_ONLY.has(name) || DISALLOWED_PREFIX.some((prefix) => name.startsWith(prefix)))
      return
    ;(out[name] ??= []).push({ key: titleCase(name), value })
  }
  for (const [name, value] of headers) if (name !== "set-cookie") add(name, value)
  for (const cookie of headers.getSetCookie()) add("set-cookie", cookie)
  return {
    status: String(status),
    statusDescription: REASONS[status] ?? "",
    headers: out,
    ...(body ? { body, bodyEncoding } : {}),
  }
}

const sizeOf = (result: CloudFrontResult): number =>
  encoder.encode(result.body ?? "").length +
  Object.values(result.headers).reduce(
    (sum, entries) => sum + entries.reduce((inner, { key, value }) => inner + key.length + value.length, 0),
    0,
  )

/** The answer in CloudFront's shape. Over `limit` it is a 502 with `TOO_LARGE`, as is a status outside 200–599 (CloudFront refuses it) and a 204 never carries a body (CloudFront answers 502 for it). */
export async function fromResponse(
  response: Response,
  limit: number = ORIGIN_REQUEST_LIMIT,
): Promise<CloudFrontResult> {
  const bytes = response.status === 204 ? new Uint8Array() : new Uint8Array(await response.arrayBuffer())
  let body = ""
  let bodyEncoding: "text" | "base64" | undefined
  if (bytes.length) {
    bodyEncoding = "base64"
    if (isText(response.headers)) {
      try {
        body = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
        bodyEncoding = "text"
      } catch {
        body = ""
      }
    }
    if (!body) body = toBase64(bytes)
  }
  if (response.status < 200 || response.status > 599) return failure(502, "Response status is outside 200-599")
  const result = resultOf(response.status, response.headers, body, bodyEncoding)
  return sizeOf(result) > limit ? failure(502, TOO_LARGE) : result
}

function failure(status: number, message: string): CloudFrontResult {
  return resultOf(status, new Headers({ "content-type": "text/plain; charset=utf-8" }), message, "text")
}

/** The lambda-edge preset entry: `{ handler }`, an origin-request or viewer-request trigger; it serves no public file, opens no listener and imports no `node:` module. */
export default function serve(handler: AppHandler) {
  requireNode()
  return {
    handler: async (event: CloudFrontEvent): Promise<CloudFrontResult> => {
      if (isRefusedMethod(cloudFrontRequest(event).method ?? "GET")) return fromResponse(notImplemented())
      const { request, address, truncated } = toRequest(event)
      const limit =
        event.Records?.[0]?.cf?.config?.eventType === "viewer-request" ? VIEWER_REQUEST_LIMIT : ORIGIN_REQUEST_LIMIT
      if (truncated) return failure(413, "Request body too large for Lambda@Edge")
      const call = platformCalls(handler, request, address)
      return finish(
        call.response.then((response) => fromResponse(response, limit)),
        call.settle,
      )
    },
  }
}
