import type { RequestInput } from "../shared/request-input.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2433, HAMUR_E2434 } from "../shared/diagnostics/texts/server.ts"
import { reasonPhrase, statusText, type HamurError } from "../app/error.ts"
import type { RequestNotes } from "../runtime/handler/notes.ts"
import { heldHeaders, writtenHeaders, type HamurEvent } from "./event.ts"
import { isHtmlString } from "./html.ts"
import { whenReady, type MaybePromise } from "../shared/ready.ts"
import { isStreamBody, markStreamBody } from "./telemetry/trace.ts"

export type HandlerFunction<T = unknown> = (event: HamurEvent) => T | Promise<T>

export interface HandlerMeta {
  summary?: string
  description?: string
  tags?: string[]
  operationId?: string
  deprecated?: boolean
  hidden?: boolean
  security?: Array<Record<string, string[]>>
  externalDocs?: { url: string; description?: string }
  requestBody?: Record<string, unknown>
  responses?: Record<string, Record<string, unknown>>
  [extension: `x-${string}`]: unknown
}

export interface HandlerObject<T = unknown> {
  handler: HandlerFunction<T>
  /** Runs before `handler`; a value other than `undefined` ends the request with it. */
  onRequest?: (event: HamurEvent) => unknown
  /** Runs with the final response; a returned `Response` replaces it. */
  onBeforeResponse?: (event: HamurEvent, response: Response) => Response | void | Promise<Response | void>
}

const BRAND = Symbol.for("hamur.handler")

export interface EventHandler<T = unknown> extends HandlerObject<T> {
  readonly [BRAND]: true
}

type Part = "params" | "query" | "headers" | "body"

export interface ValidationIssue {
  in: Part
  path: (string | number)[]
  message: string
}

export function eventHandler<T>(input: HandlerFunction<T> | HandlerObject<T>): EventHandler<T> {
  if (isEventHandler(input)) return input as EventHandler<T>
  const definition = typeof input === "function" ? { handler: input } : { ...input }
  if (typeof definition.handler !== "function") throw new DiagnosticError(HAMUR_E2433, {})
  return Object.assign(definition, { [BRAND]: true as const })
}

export function isEventHandler(value: unknown): value is EventHandler {
  return typeof value === "object" && value !== null && (value as { [BRAND]?: boolean })[BRAND] === true
}

/** An `eventHandler` result or a plain function as a handler. */
export function toEventHandler(value: unknown, file: string): EventHandler {
  if (isEventHandler(value)) return value
  if (typeof value === "function") return eventHandler(value as HandlerFunction)
  throw new DiagnosticError(HAMUR_E2434, { file })
}

export const JSON_TYPE = "application/json; charset=utf-8"
export const HTML_TYPE = "text/html; charset=utf-8"
const BYTES_TYPE = "application/octet-stream"
export const NULL_BODY_STATUS = new Set([101, 204, 205, 304])

/** What Hamur knows of the body of an answer it built. */
interface BodyMarks {
  buffered?: boolean
  json?: boolean
  ready?: boolean
  held?: string | Uint8Array
}

const marks = /* @__PURE__ */ new WeakMap<Response, BodyMarks>()

function marksOf(response: Response): BodyMarks {
  let known = marks.get(response)
  if (!known) marks.set(response, (known = {}))
  return known
}

/** True for an answer `toResponse` built from a string, bytes, a blob or a JSON value; a stream or a `Response` a handler returned is not. */
export function isBufferedBody(response: Response): boolean {
  return marks.get(response)?.buffered === true
}

/** True for an answer whose JSON body Hamur serialized from a returned value; a `Response` a handler built is not. */
export function isSerializedJson(response: Response): boolean {
  return marks.get(response)?.json === true
}

export function markSerializedJson<R extends Response>(response: R): R {
  marksOf(response).json = true
  return response
}

export function markBufferedBody<R extends Response>(response: R): R {
  marksOf(response).buffered = true
  return response
}

/** The marks of an answer just built from the JSON `text` of a returned value, written at once. */
export function markJsonText<R extends Response>(response: R, text: string): R {
  marks.set(response, { buffered: true, json: true, held: text })
  return response
}

/** True for an answer whose whole body was in memory when it was built but which `toResponse` did not build, such as a page sent whole. */
export function isReadyBody(response: Response): boolean {
  return marks.get(response)?.ready === true
}

export function markReadyBody<R extends Response>(response: R): R {
  marksOf(response).ready = true
  return response
}

/** Notes the text or bytes `response` was built from, for `heldBody`; the bytes are Hamur's own, so nothing writes to them later. */
export function holdBody<R extends Response>(response: R, body: string | Uint8Array): R {
  marksOf(response).held = body
  return response
}

/** The text or bytes `holdBody` noted for `response`, also after its body was read; it does not touch `body`, for which Bun builds a stream. */
export function builtFrom(response: Response): string | Uint8Array | undefined {
  return marks.get(response)?.held
}

/** What an answer Hamur built has as its body, while nothing read or locked that body: a reader of the whole body takes it in place of the stream. */
export function heldBody(response: Response): string | Uint8Array | undefined {
  const held = builtFrom(response)
  if (held === undefined || response.bodyUsed) return undefined
  return response.body?.locked === false ? held : undefined
}

/**
 * Reads `stream` until it ends or one `setImmediate` callback has run. Ended: every chunk in order. Not ended, or failed
 * within the turn: a stream that gives the chunks read so far, then goes on with the same reader (or its failure).
 */
export async function drainIfReady(
  stream: ReadableStream<Uint8Array>,
): Promise<{ chunks: Uint8Array[] } | { stream: ReadableStream<Uint8Array> }> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let next: ReturnType<typeof reader.read> | undefined = reader.read()
  const ended = await new Promise<boolean>((resolve) => {
    let over = false
    const settle = (whole: boolean) => {
      over = true
      clearImmediate(turn)
      resolve(whole)
    }
    const turn = setImmediate(settle, false)
    const step = (read: Awaited<ReturnType<typeof reader.read>>) => {
      if (over) return
      if (read.done) return settle(true)
      chunks.push(read.value)
      next = reader.read()
      next.then(step, failed)
    }
    // `next` holds the rejection; the stream below gives it after the chunks read so far
    const failed = () => settle(false)
    next!.then(step, failed)
  })
  if (ended) return { chunks }
  let at = 0
  return {
    stream: new ReadableStream<Uint8Array>({
      async pull(controller) {
        if (at < chunks.length) return controller.enqueue(chunks[at++]!)
        const read = await (next ?? reader.read())
        next = undefined
        if (read.done) controller.close()
        else controller.enqueue(read.value)
      },
      cancel: (reason) => reader.cancel(reason),
    }),
  }
}

/** Each name of both `Vary` values once, and `*` alone where one has it. */
function bothVary(first: string | null, second: string): string {
  const names = new Map<string, string>()
  for (const part of `${first ?? ""},${second}`.split(",")) {
    const name = part.trim()
    if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name)
  }
  return names.has("*") ? "*" : [...names.values()].join(", ")
}

/** The event's headers on a handler's own `Response`, whose own win but for `Vary`, which both add to; set in place, as a copy through `.body` drops the content type Bun infers from a string, `URLSearchParams`, `FormData` or `Blob` body. */
export function withWrittenHeaders(response: Response, extra: Headers | undefined): Response {
  if (!extra) return response
  const headers = response.headers
  let written = false
  let added: [string, string][] | undefined
  let hasCookies = false
  extra.forEach((value, name) => {
    written = true
    if (name === "set-cookie") hasCookies = true
    else if (!headers.has(name)) (added ??= []).push([name, value])
  })
  if (!written) return response
  const vary = headers.get("vary")
  if (vary !== null) {
    const combined = bothVary(extra.get("vary"), vary)
    if (combined !== vary) (added ??= []).push(["vary", combined])
  }
  let cookies: string[] | undefined
  if (hasCookies) {
    const merged = extra.getSetCookie()
    const own = new Set(merged)
    const have = headers.getSetCookie()
    for (const cookie of have) if (!own.has(cookie)) merged.push(cookie)
    if (merged.length !== have.length || merged.some((cookie, at) => cookie !== have[at])) cookies = merged
  }
  if (!added && !cookies) return response
  const apply = (target: Headers) => {
    if (added) for (const [name, value] of added) target.set(name, value)
    if (cookies) {
      target.delete("set-cookie")
      for (const cookie of cookies) target.append("set-cookie", cookie)
    }
  }
  try {
    apply(headers)
    return response
  } catch {
    const copy = new Response(response.body, { status: response.status, statusText: response.statusText, headers })
    apply(copy.headers)
    if (isSerializedJson(response)) markSerializedJson(copy)
    if (isReadyBody(response)) markReadyBody(copy)
    return isStreamBody(response) ? markStreamBody(copy) : copy
  }
}

/** The headers of an answer Hamur builds: those `written` on the event, with `type` as the `content-type` when one is given. */
export function answerHeaders(written: Headers | undefined, type: string | undefined): HeadersInit {
  if (!written) return type ? { "content-type": type } : {}
  const headers = new Headers(written)
  if (type) headers.set("content-type", type)
  return headers
}

/** Only a final route answer may start with app defaults. Serialization itself can write headers. */
export function jsonAnswer(
  text: string,
  event: HamurEvent,
  status: number,
  written: Headers | undefined,
  route?: RequestNotes,
  statusText?: string,
  preserveType = false,
): Response {
  const prepared = !written && route?.prepared && !writtenHeaders(event) ? route.prepared : undefined
  const headers =
    prepared ?? answerHeaders(written, preserveType && written?.has("content-type") ? undefined : JSON_TYPE)
  const answer = markJsonText(
    new Response(text, statusText === undefined ? { status, headers } : { status, statusText, headers }),
    text,
  )
  if (route && prepared) route.made = answer
  return answer
}

/** Turns what a handler returned into the response, with the status and headers set on the event. */
export function toResponse(value: unknown, event: HamurEvent, route?: RequestNotes): Response {
  if (value instanceof Response) return withWrittenHeaders(value, heldHeaders(event))
  const { status, statusText } = event.response
  const written = heldHeaders(event)
  const init = (type?: string): ResponseInit => {
    const headers = answerHeaders(written, written?.has("content-type") ? undefined : type)
    return statusText === undefined ? { status, headers } : { status, statusText, headers }
  }

  if (value === null || value === undefined) {
    return new Response(null, { ...init(), status: status === 200 ? 204 : status })
  }
  let body: BodyInit
  let type: string | undefined
  let json = false
  if (typeof value === "string") [body, type] = [value, HTML_TYPE]
  else if (isHtmlString(value)) [body, type] = [value.value, HTML_TYPE]
  else if (value instanceof ReadableStream) body = value
  else if (value instanceof Blob) [body, type] = [value, value.type || BYTES_TYPE]
  else if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) [body, type] = [value as BodyInit, BYTES_TYPE]
  else {
    ;[body, type] = [JSON.stringify(value), JSON_TYPE]
    json = true
  }
  if (!NULL_BODY_STATUS.has(status) && event.method !== "HEAD") {
    if (json && typeof body === "string") return jsonAnswer(body, event, status, written, route, statusText, true)
    if (body instanceof ReadableStream) return markStreamBody(new Response(body, init(type)))
    const answer = markBufferedBody(new Response(body, init(type)))
    if (typeof body === "string") holdBody(answer, body)
    return json ? markSerializedJson(answer) : answer
  }
  if (body instanceof ReadableStream) body.cancel().catch(() => {})
  return new Response(null, init(type))
}

/**
 * Runs a handler with its hooks. With `next`, `undefined` from the handler resolves to `undefined` so the
 * caller goes on (middleware). Errors are thrown to the caller.
 */
export function runHandler(handler: EventHandler, event: HamurEvent): Promise<Response>
export function runHandler(handler: EventHandler, event: HamurEvent, next: "next"): Promise<Response | undefined>
export async function runHandler(
  handler: EventHandler,
  event: HamurEvent,
  next?: "next",
): Promise<Response | undefined> {
  return handlerAnswer(handler, event, next)
}

/** `runHandler` that gives an answer which is ready as it is, with no promise around it, and throws at once what a handler threw at once. */
export function handlerAnswer(handler: EventHandler, event: HamurEvent): MaybePromise<Response>
export function handlerAnswer(
  handler: EventHandler,
  event: HamurEvent,
  next: "next" | undefined,
): MaybePromise<Response | undefined>
export function handlerAnswer(
  handler: EventHandler,
  event: HamurEvent,
  next?: "next",
): MaybePromise<Response | undefined> {
  const answered = (value: unknown): MaybePromise<Response | undefined> => {
    if (value === undefined && next) return undefined
    const response = toResponse(value, event)
    return handler.onBeforeResponse
      ? whenReady(handler.onBeforeResponse(event, response), (replaced) => replaced ?? response)
      : response
  }
  const handled = () => whenReady(handler.handler(event), answered)
  return handler.onRequest
    ? whenReady(handler.onRequest(event), (early) => (early === undefined ? handled() : answered(early)))
    : handled()
}

function mediaRanges(accept: string): Array<{ range: string; quality: number }> {
  return accept.split(",").map((part) => {
    const [range = "", ...params] = part.trim().toLowerCase().split(";")
    const q = params.map((param) => param.trim()).find((param) => param.startsWith("q="))
    const value = q ? Number(q.slice(2)) : 1
    return { range: range.trim(), quality: Number.isFinite(value) ? value : 0 }
  })
}

function mediaMatch(accept: string, type: string): { quality: number; specificity: number } {
  const [major] = type.split("/")
  let best = { quality: 0, specificity: -1 }
  for (const { range, quality } of mediaRanges(accept)) {
    const specificity = range === type ? 2 : range === `${major}/*` ? 1 : range === "*/*" ? 0 : -1
    if (specificity > best.specificity) best = { quality, specificity }
  }
  return best
}

export const mediaQuality = (accept: string, type: string): number => mediaMatch(accept, type).quality

/** True when `Accept` ranks `text/html` above `application/json`; a missing header or `*\/*` means JSON. */
export function prefersHtml(request: Request): boolean {
  const accept = request.headers.get("accept")
  if (!accept) return false
  return mediaQuality(accept, "text/html") > mediaQuality(accept, "application/json")
}

/**
 * True when a page may answer the request: `Accept` is absent, or ranks no other type above HTML, and as high only when
 * it names HTML (`text/html` or `text/*`) itself. `*\/*` alone means HTML; `image/webp,*\/*` and `application/json` do not.
 */
export function acceptsPage(request: RequestInput): boolean {
  const accept = request.headers.get("accept")
  if (!accept) return true
  const html = mediaMatch(accept, "text/html")
  if (html.quality <= 0) return false
  return mediaRanges(accept).every(
    ({ range, quality }) =>
      range === "" ||
      range === "*/*" ||
      range === "text/html" ||
      range === "text/*" ||
      quality < html.quality ||
      (quality === html.quality && html.specificity > 0),
  )
}

/** True when `Accept` names `text/html` with a non-zero quality. */
export function acceptsHtml(request: RequestInput): boolean {
  const accept = request.headers.get("accept")
  return accept
    ? accept.split(",").some((part) => {
        const [range = "", ...params] = part.trim().toLowerCase().split(";")
        const q = params.map((param) => param.trim()).find((param) => param.startsWith("q="))
        return range.trim() === "text/html" && (q === undefined || Number(q.slice(2)) > 0)
      })
    : false
}

/** A `HamurError`'s status text as it goes on the status line: its own when custom, else the HTTP/1.1 reason phrase. */
export function wireStatusText(error: Pick<HamurError, "status" | "statusText">): string {
  return error.statusText === statusText(error.status) ? reasonPhrase(error.status) : error.statusText
}

/** A thrown `HamurError` as `{ status, message, data }` JSON with its status; `headers` (the event's) go out too, the content type is the error's own. */
export function errorJson(
  error: Pick<HamurError, "status" | "statusText" | "toJSON">,
  headers?: Headers,
  stack?: string[],
): Response {
  const merged = new Headers(headers)
  merged.set("content-type", JSON_TYPE)
  const text = JSON.stringify(stack?.length && error.status >= 500 ? { ...error.toJSON(), stack } : error.toJSON())
  return holdBody(
    markSerializedJson(
      new Response(text, { status: error.status, statusText: wireStatusText(error), headers: merged }),
    ),
    text,
  )
}
