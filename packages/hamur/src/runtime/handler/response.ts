import type { RouteRule } from "../../config/types.ts"
import type { Logger } from "../../log/logger.ts"
import { createError, isHamurError, type HamurError } from "../../app/error.ts"
import { endRequest, watchedBody } from "../../server/after.ts"
import { declaresMore, requestBody, tooLarge } from "../../server/body.ts"
import { bodyETag, notModifiedResponse, validatorsMatch } from "../../server/cache.ts"
import { corsHeaders } from "../../server/cors.ts"
import { clearDeadline, deadlineBody, signalOwner } from "../../server/deadline.ts"
import { isDraftRequest } from "../../server/draft.ts"
import { eventInternals, type CreateEventOptions, type HamurEvent } from "../../server/event.ts"
import {
  acceptsHtml,
  isBufferedBody,
  isReadyBody,
  isSerializedJson,
  markBufferedBody,
  markReadyBody,
  markSerializedJson,
  toResponse,
} from "../../server/handler.ts"
import { sessionHeaderUse } from "../../server/session.ts"
import { isStreamBody, markStreamBody } from "../../server/telemetry/trace.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { HAMUR_W2025 } from "../../shared/diagnostics/server/HAMUR_W2025.ts"
import { hasNonce, isMiddlewareRedirect, markMiddlewareRedirect, markNonce } from "../../shared/prerender.ts"

/**
 * What the answer's headers read: `server.etag`, the security headers and the CDN cache header; it sets
 * `warnedNonceCache` once a nonce document's `cache-control` rule was warned of.
 */
export interface ResponseContext {
  dev: boolean
  server: { etag?: false | "weak" | "strong" }
  securityHeaders: Array<[string, string]>
  cdnCacheHeader: string | undefined
  log: { hamur: Pick<Logger, "warn"> }
  warnedNonceCache: boolean
}

/** The largest body `server.etag` hashes. */
const MAX_ETAG_BODY = 1024 * 1024

/** `add` appended to a `Vary` value, each name once, and nothing after `*`. */
function varyWith(existing: string | null, add: string[]): string {
  const names = (existing ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
  if (names.includes("*")) return names.join(", ")
  for (const name of add) if (!names.some((have) => have.toLowerCase() === name)) names.push(name)
  return names.join(", ")
}

export const varyAccept = (existing: string | null): string => varyWith(existing, ["accept"])

const HOP_BY_HOP = [
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]

export function fallbackTarget(fallbackProxy: string): string {
  const { origin, pathname } = new URL(fallbackProxy)
  return `${origin}${pathname.replace(/\/+$/, "")}`
}

/** README glossary: the fixed hop-by-hop names and those the message's own `Connection` lists, plus `extra`. */
function withoutHopByHop(source: Headers, extra: string[]): Headers {
  const headers = new Headers(source)
  const listed = (source.get("connection") ?? "")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean)
  for (const name of [...HOP_BY_HOP, ...listed, ...extra]) headers.delete(name)
  return headers
}

/** An answer that carries a session header is personal (`private, no-store`), and one that read a header session varies on that header. */
export function withSessionHeaderUse(response: Response, event: HamurEvent): Response {
  const { read, sent } = sessionHeaderUse(event)
  if (!read.length && !sent.length) return response
  const added: Array<[string, string]> = []
  if (sent.length) added.push(["cache-control", "private, no-store"])
  if (read.length) added.push(["vary", varyWith(response.headers.get("vary"), read)])
  return withHeaders(response, added)
}

/**
 * A `GET` or `HEAD` `200` answer that carries its own validator, or gets one from `server.etag`, answers `304` for a
 * matching `if-none-match` or `if-modified-since`. An answer that sets a cookie keeps its body.
 */
export function withETag(
  context: ResponseContext,
  response: Response,
  event: HamurEvent,
  request: Request,
): Response | Promise<Response> {
  const { server } = context
  if (
    (request.method !== "GET" && request.method !== "HEAD") ||
    response.status !== 200 ||
    response.headers.has("set-cookie")
  )
    return response
  if (!response.headers.has("etag") && !response.headers.has("last-modified")) {
    if (
      !server.etag ||
      !isBufferedBody(response) ||
      response.body === null ||
      /(^|[\s,])no-store([\s,=]|$)/i.test(response.headers.get("cache-control") ?? "") ||
      isDraftRequest(event)
    )
      return response
    return hashed(response, server.etag === "strong").then((answer) => revalidated(answer, event, request))
  }
  return revalidated(response, event, request)
}

async function hashed(response: Response, strong: boolean): Promise<Response> {
  const bytes = new Uint8Array(await response.arrayBuffer())
  const headers = new Headers(response.headers)
  if (bytes.length <= MAX_ETAG_BODY) headers.set("etag", await bodyETag(bytes, strong))
  return markBufferedBody(new Response(bytes, { status: response.status, statusText: response.statusText, headers }))
}

function revalidated(answer: Response, event: HamurEvent, request: Request): Response {
  if (!validatorsMatch(request.headers, answer.headers)) return answer
  void answer.body?.cancel().catch(() => {})
  const notModified = notModifiedResponse(answer.headers, event)
  for (const [name, value] of answer.headers)
    if (!notModified.headers.has(name) && !/^(content-|accept-ranges$|transfer-encoding$)/.test(name))
      notModified.headers.set(name, value)
  return notModified
}

export function ruleHeaders(rule: RouteRule): Array<[string, string | false]> {
  return [
    ...Object.entries(rule.headers ?? {}),
    ...(rule.noindex ? ([["x-robots-tag", "noindex"]] as Array<[string, string]>) : []),
  ]
}

/** A rule's `vary` comes first, as when it replaced the header, and the names the answer already had (a module's door) follow, each once. */
export function mergedVary(
  response: Response,
  added: Array<[string, string | false]>,
): Array<[string, string | false]> {
  let vary = response.headers.get("vary")
  const split = (text: string | null) =>
    (text ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
  return added.map(([name, value]): [string, string | false] => {
    if (name.toLowerCase() !== "vary" || value === false) return [name, value]
    const names: string[] = []
    for (const part of [...split(value), ...split(vary)])
      if (!names.some((have) => have.toLowerCase() === part.toLowerCase())) names.push(part)
    vary = names.includes("*") ? "*" : names.join(", ")
    return [name, vary]
  })
}

/** `false` removes the header. */
export function withHeaders(response: Response, added: Array<[string, string | false]>): Response {
  if (!added.length) return response
  const apply = (headers: Headers) => {
    for (const [name, value] of added) {
      if (value === false) headers.delete(name)
      else headers.set(name, value)
    }
  }
  try {
    apply(response.headers)
    return response
  } catch {
    const copy = new Response(response.body, response)
    apply(copy.headers)
    if (isSerializedJson(response)) markSerializedJson(copy)
    if (isReadyBody(response)) markReadyBody(copy)
    return isStreamBody(response) ? markStreamBody(copy) : copy
  }
}

/** The CORS headers on the event over those of an answer Hamur did not make, whose own `Vary` names stay. */
const withCorsHeaders = (response: Response, event: HamurEvent): Response =>
  withHeaders(response, mergedVary(response, corsHeaders(event.response.headers)))

/** An answer no handler gave, with what the steps set on the event as a handler's own `Response` gets it, and the CORS headers over its own. */
export const withStepHeaders = (response: Response, event: HamurEvent): Response =>
  withCorsHeaders(toResponse(response, event), event)

/** What a request step set on the event after `next`, on the answer `next` gave. */
export function withAddedHeaders(
  response: Response,
  event: HamurEvent,
  before: ReadonlyArray<[string, string]>,
): Response {
  const added = [...event.response.headers].filter(
    ([name, value]) => !before.some((pair) => pair[0] === name && pair[1] === value),
  )
  const cookies = added.filter(([name]) => name === "set-cookie").map(([, value]) => value)
  const answer = withHeaders(
    response,
    added.filter(([name]) => name !== "set-cookie"),
  )
  if (!cookies.length) return answer
  try {
    for (const cookie of cookies) answer.headers.append("set-cookie", cookie)
    return answer
  } catch {}
  const copy = new Response(answer.body, answer)
  for (const cookie of cookies) copy.headers.append("set-cookie", cookie)
  if (isSerializedJson(answer)) markSerializedJson(copy)
  if (isReadyBody(answer)) markReadyBody(copy)
  return isStreamBody(answer) ? markStreamBody(copy) : copy
}

/** Each security header the answer does not already carry. */
export function withSecurityHeaders(context: ResponseContext, response: Response): Response {
  const { securityHeaders } = context
  return withHeaders(
    response,
    securityHeaders.filter(([name]) => !response.headers.has(name)),
  )
}

/** A nonce document stays `no-store` over a rule's `headers`, so no shared cache hands one nonce to everyone. */
export function withNoStore(context: ResponseContext, response: Response, rule: RouteRule, pathname: string): Response {
  const { dev, log, cdnCacheHeader } = context
  if (dev && !context.warnedNonceCache && typeof rule.headers?.["cache-control"] === "string") {
    context.warnedNonceCache = true
    log.hamur.warn(diagnostic(HAMUR_W2025, { path: pathname }))
  }
  return markNonce(
    withHeaders(response, [
      ["cache-control", "no-store"],
      ...(cdnCacheHeader ? ([[cdnCacheHeader, false]] as Array<[string, false]>) : []),
    ]),
  )
}

/** The body goes upstream under a `bodyLimit` rule's limit (`server.maxBodySize` limits reads, not a forwarded body) and the call under the deadline. */
export async function proxy(event: HamurEvent, target: string, url: URL, limit = Infinity): Promise<Response> {
  const { request } = event
  const to = new URL(target, url)
  if (!target.includes("?")) to.search = url.search
  const headers = withoutHopByHop(request.headers, ["host", "accept-encoding"])
  const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null
  if (hasBody && declaresMore(event, limit)) throw tooLarge()
  const { signal } = signalOwner(event)
  let upstream: Response
  try {
    upstream = await globalThis.fetch(
      new Request(to, {
        method: request.method,
        headers,
        redirect: "manual",
        signal,
        ...(hasBody ? { body: requestBody(event, limit), duplex: "half" } : {}),
      } as RequestInit),
    )
  } catch (error) {
    // bun rejects with the body's own error, node's fetch with it as the cause
    const cause = isHamurError(error)
      ? error
      : isHamurError((error as { cause?: unknown } | null)?.cause)
        ? (error as { cause: HamurError }).cause
        : undefined
    if (cause) throw cause
    if (signal.aborted) throw signal.reason
    throw createError({ status: 502, cause: error })
  }
  // fetch already decoded the body, so the upstream encoding and length no longer describe it
  const answer = withoutHopByHop(upstream.headers, ["content-encoding", "content-length"])
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: answer })
}

/** `afterSend`: a preset that writes the answer itself (node) calls `end` once it is sent, and the request span ends then. */
export type Platform = Pick<CreateEventOptions, "upgrade" | "waitUntil" | "address" | "native"> & {
  env?: unknown
  ctx?: HamurEvent["runtime"]["ctx"]
  caches?: HamurEvent["runtime"]["caches"]
  afterSend?: (end: () => void) => void
  disableTimeout?: (request: Request) => void
  earlyHints?: (link: string[]) => void
  fallthrough?: boolean
}

/** A `HEAD` answer has `GET`'s status and headers and no body; a streamed body is cancelled, not read. */
export function withoutBodyForHead(request: Request, response: Response): Response {
  if (request.method !== "HEAD" || response.body === null) return response
  void response.body.cancel().catch(() => {})
  return new Response(null, { status: response.status, statusText: response.statusText, headers: response.headers })
}

/** In `hamur dev`, a JSON answer to `?pretty` or an `Accept` naming `text/html` is indented 2 spaces; text that is not JSON is left as it is. */
export async function prettyJson(response: Response, request: Request): Promise<Response> {
  if (
    !isSerializedJson(response) ||
    !/^application\/json\b/i.test(response.headers.get("content-type") ?? "") ||
    response.body === null
  )
    return response
  if (!new URL(request.url).searchParams.has("pretty") && !acceptsHtml(request)) return response
  const text = await response.text()
  const headers = new Headers(response.headers)
  headers.delete("content-length")
  let body = text
  try {
    body = JSON.stringify(JSON.parse(text), null, 2)
  } catch {}
  return new Response(body, { status: response.status, statusText: response.statusText, headers })
}

/**
 * Reports the end of the request to its after tasks and disposers: the client leaving (`signal`), node's `afterSend`,
 * the last chunk of a stream body, else a macrotask after the answer, whose body is sent as it is.
 */
export function afterSent(event: HamurEvent, request: Request, response: Response, platform: Platform): Response {
  const { signal } = request
  const abort = () => left()
  const finish = (reason?: unknown) => {
    signal.removeEventListener("abort", abort)
    endRequest(event, reason)
  }
  const left = (reason?: unknown) => finish(signal.aborted ? signal.reason : (reason ?? AbortSignal.abort().reason))
  const ended = () => (signal.aborted ? left() : finish())
  if (signal.aborted) {
    left()
    return response
  }
  signal.addEventListener("abort", abort, { once: true })
  if (platform.afterSend) {
    platform.afterSend(ended)
    return response
  }
  if (isStreamBody(response) && response.body !== null && response.status !== 101)
    return rebodied(response, watchedBody(response.body, ended, left))
  setTimeout(ended, 0)
  return response
}

/** The answer with `body` in place of its own, keeping its marks. */
export function rebodied(response: Response, body: ReadableStream<Uint8Array>): Response {
  const copy = new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  })
  if (isStreamBody(response)) markStreamBody(copy)
  if (hasNonce(response)) markNonce(copy)
  if (isMiddlewareRedirect(response)) markMiddlewareRedirect(copy)
  return copy
}

/** A body still sending at the deadline is errored and closed; an answer without one ends the deadline. */
export function timedBody(event: HamurEvent, response: Response): Response {
  if (response.body === null || response.status === 101 || eventInternals(event).deadline!.passed) {
    clearDeadline(event)
    return response
  }
  return rebodied(response, deadlineBody(event, response.body))
}
