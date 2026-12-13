import type { HamurEvent } from "../server/event.ts"
import type { AuthzDecisions } from "../shared/authz.ts"
import { functionInputHash } from "../shared/function-hash.ts"
import { parse, stringify, type FileParts } from "../shared/serialize.ts"
import { EventStreamParser } from "../shared/sse.ts"
import type { Serialized } from "./serialized.ts"
import { asyncDataKey } from "./async-data.ts"
import { buildHeaders, noteBuildHeader } from "./app-update.ts"
import { mergeDecisions, noteCall, notePrincipal } from "./authz.ts"
import { getBuildId, isPrerenderedData } from "./data.ts"
import { fail } from "./action.ts"
import { answeredError, createError, toHamurError } from "./error.ts"
import { FORM_KEY } from "./form.ts"
import {
  dropPrimedReads,
  getFunctionPage,
  hasPrimedReads,
  primedEpoch,
  primeReads,
  takePrimedRead,
} from "./function-page.ts"
import { isSkewAnswer, reloadForSkew } from "./reload.ts"
import { hrefRedirect, madeByPage, navigateToHref, type RedirectFlags } from "./redirect.ts"
import { sharedLiveQuery, signalledQuery, type LiveQuery } from "./live-query.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3066 } from "../shared/diagnostics/client/HAMUR_E3066.ts"
import { HAMUR_E3067 } from "../shared/diagnostics/client/HAMUR_E3067.ts"
import { HAMUR_E3068 } from "../shared/diagnostics/client/HAMUR_E3068.ts"

export type HandlerCallMethod = "GET" | "POST"

const BRAND = Symbol.for("hamur.function")

/** True for a client stub and for the handler on the server; a getter key is a plain function. */
export function isHandlerReference(value: unknown): boolean {
  return typeof value === "function" && (value as unknown as Record<symbol, unknown>)[BRAND] === true
}

/**
 * `useAsyncData` and `useLazyAsyncData` as `(key | getter, fn, options)` or `(handler, input, options)`:
 * the first argument is a handler, a string, a key of the library that `isKey` names (a Vue ref), or a getter followed by
 * the function. Anything else has no key.
 */
export function asyncDataArguments(
  name: string,
  args: readonly unknown[],
  isKey: (value: unknown) => boolean = () => false,
): [first: unknown, second: unknown, options: unknown] {
  const [first, second, options] = args
  if (
    isHandlerReference(first) ||
    typeof first === "string" ||
    isKey(first) ||
    (typeof first === "function" && typeof second === "function")
  )
    return [first, second, options]
  throw new DiagnosticError(HAMUR_E3066, { name })
}

export interface HandlerInit {
  signal?: AbortSignal
  headers?: HeadersInit
  /** Required on the server until the request context of M11. */
  event?: HamurEvent
}

declare const sent: unique symbol
declare const returned: unique symbol
declare const declared: unique symbol

/**
 * In the client build a stub posting to `url`; in the server build the function itself. `O` is what a call gives
 * back, `Sent` the input as a route caller sends it, `Returned` what the definition returns, `Errors` its `errors`.
 */
export interface Handler<I, O, Sent = unknown, Returned = unknown, Errors = {}> {
  (...args: undefined extends I ? [input?: I, init?: HandlerInit] : [input: I, init?: HandlerInit]): Promise<O>
  readonly id: string
  /** `<baseURL>_hamur/fn/<id>` */
  readonly url: string
  readonly method: HandlerCallMethod
  /** `<file below its root's server/>#<export>` */
  readonly label?: string | undefined
  /** Never set: carries `Sent` for `RouteInput`. */
  readonly [sent]?: Sent
  /** Never set: carries `Returned` for a route's `FetchData`. */
  readonly [returned]?: Returned
  /** Never set: carries `Errors` for `isHamurError(error, status, handler)`. */
  readonly [declared]?: Errors
}

/** A live handler's call; the in-process call on the server has the same type. */
export interface LiveCall<I, T> {
  (...args: undefined extends I ? [input?: I, init?: HandlerInit] : [input: I, init?: HandlerInit]): LiveQuery<T>
}

/** A call returns the shared `LiveQuery`; as a `Handler` it is what `useAsyncData(fn, input)` reads, its first value awaited. */
export type LiveHandler<I, T, Errors = {}> = LiveCall<I, T> & Handler<I, T, unknown, unknown, Errors>

/**
 * The `action` of `Form action={fn}` without JavaScript: `page`, a path with its query, gains
 * `_fn=<id>`, with `:<instance>` after the id. A form cannot post to a `GET` handler.
 */
export function functionFormAction(
  fn: Pick<Handler<never, unknown>, "id" | "method" | "label">,
  page: string,
  instance?: string | number,
): string {
  if (fn.method === "GET") throw new DiagnosticError(HAMUR_E3067, { got: `the GET handler ${fn.label ?? fn.id}` })
  const path = page.replace(/#.*$/, "")
  return `${path}${path.includes("?") ? "&" : "?"}${FORM_KEY}=${encodeURIComponent(fn.id)}${instance === undefined ? "" : `:${encodeURIComponent(instance)}`}`
}

/** `Form` posts through a handler; any other form navigates with GET. */
export function assertFormMethod(action: unknown, method: string | undefined): void {
  if (typeof action !== "function" && method !== undefined && method.toLowerCase() !== "get")
    throw new DiagnosticError(HAMUR_E3067, { got: `method ${JSON.stringify(method)} without a handler` })
}

/** A request step or the `server` part of a middleware. `undefined` without `next` continues; a value answers; a throw is the error. */
export type ServerStep<In = {}, Out = {}> = (args: {
  input: unknown
  context: In
  event: HamurEvent
  next(options?: { context?: Out }): Promise<unknown>
}) => unknown

/** The `server` part runs on the server around the function, the `client` part in the stub before the request. One object runs in both lists of `defineServer`. */
export interface FunctionMiddleware<In = {}, Out = {}> {
  server?: ServerStep<In, Out>
  client?(args: {
    input: unknown
    context: Record<string, unknown>
    next(options?: { headers?: HeadersInit; sendContext?: Record<string, unknown> }): Promise<unknown>
  }): Promise<unknown>
}

const MIDDLEWARE = Symbol.for("hamur.function-middleware")

/** A middleware for server functions; the client build drops its `server` part. */
export function defineMiddleware<In = {}, Out = {}>(
  definition: ServerStep<In, Out> | FunctionMiddleware<In, Out>,
): FunctionMiddleware<In, Out> {
  return Object.defineProperty(
    typeof definition === "function" ? { server: definition } : { ...definition },
    MIDDLEWARE,
    { value: true },
  )
}

export function isFunctionMiddleware(value: unknown): value is FunctionMiddleware<any, any> {
  return typeof value === "object" && value !== null && (value as Record<symbol, unknown>)[MIDDLEWARE] === true
}

export interface StubOptions {
  method: HandlerCallMethod
  url: string
  /** `<file below its root's server/>#<export>` */
  label?: string
  middleware?: readonly FunctionMiddleware<any, any>[]
  /** Calls made in one macrotask go out as one request. */
  batch?: boolean
  /** A `prerender` function, whose cached GET carries the build id. */
  prerender?: boolean
  /** A call returns the shared `LiveQuery` of its input. */
  live?: boolean
}

const HEADER = "x-hamur-fn"
export const BATCH_HEADER = "x-hamur-batch"
/** The most inputs one batch request carries. */
export const MAX_BATCH = 100
export const CONTEXT_HEADER = "x-hamur-context"
export const MAX_SEND_CONTEXT = 4096

function base64url(bytes: Uint8Array): string {
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

/** `x-hamur-context`: base64url of `stringify(sendContext)`. */
export function encodeSendContext(sendContext: Record<string, unknown>): string {
  return base64url(new TextEncoder().encode(stringify(sendContext, "sendContext")))
}

/** The `x-hamur-context` value as an object; `undefined` for a value that is not one. */
export function decodeSendContext(text: string): Record<string, unknown> | undefined {
  if (text.length > MAX_SEND_CONTEXT || !/^[A-Za-z0-9_-]*$/.test(text)) return undefined
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"))
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const value = parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes))
    if (typeof value !== "object" || value === null || Object.getPrototypeOf(value) !== Object.prototype)
      return undefined
    return value as Record<string, unknown>
  } catch {
    return undefined
  }
}

function failedWith(response: Response, body: unknown): never {
  const source =
    typeof body === "object" && body !== null
      ? "error" in body
        ? (body as { error: unknown }).error
        : body
      : undefined
  throw toHamurError(
    typeof source === "object" && source !== null
      ? { ...source, status: response.status, ...answeredError(response.status, source) }
      : { status: response.status },
  )
}

async function failed(response: Response): Promise<never> {
  let body: unknown
  try {
    body = JSON.parse(await response.text())
  } catch {
    throw createError({ status: response.status })
  }
  return failedWith(response, body)
}

/** What the caller gets for a handler's return: a stream arrives as an `AsyncIterable`, a file or a `Response` as it is, the rest through the serializer. */
export type FunctionResult<O> = O extends ReadableStream<infer T> | AsyncIterable<infer T>
  ? AsyncIterable<Serialized<T>>
  : O extends Blob | Response
    ? O
    : Serialized<O>

/** A stream answer's body that ended without `event: end`: a dropped connection to a live query. */
const cutStreams = new WeakSet<object>()

/** The events of an `x-hamur-fn: stream` answer; leaving the loop cancels the body, and so the request. */
async function* events(response: Response, signal: AbortSignal | undefined): AsyncGenerator<unknown, void, undefined> {
  const reader = response.body!.pipeThrough(new TextDecoderStream("utf-8", { ignoreBOM: true })).getReader()
  const parser = new EventStreamParser()
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) {
        signal?.throwIfAborted()
        const cut = createError({ status: 500, message: "The server function stream ended without its end event" })
        cutStreams.add(cut)
        throw cut
      }
      for (const { event, text } of parser.feed(value)) {
        if (event === "end") return
        if (event === "error") throw toHamurError(parse(text))
        yield parse(text)
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}

const FILENAME = /filename\*=UTF-8''([^;\s]+)/i

/** An `x-hamur-fn: file` answer as a `File` when `content-disposition` names one, else a `Blob`. */
async function fileOf(response: Response): Promise<Blob> {
  const type = response.headers.get("content-type") ?? ""
  const bytes = await response.arrayBuffer()
  const named = FILENAME.exec(response.headers.get("content-disposition") ?? "")
  if (!named) return new Blob([bytes], { type })
  let name = named[1]!
  try {
    name = decodeURIComponent(name)
  } catch {}
  return new File([bytes], name, { type })
}

/** The pending reload of a skew answer, rejecting with the signal's reason when the caller aborts. */
function abortable(pending: Promise<never>, signal: AbortSignal | undefined): Promise<never> {
  if (!signal) return pending
  if (signal.aborted) return Promise.reject(signal.reason)
  return new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true })
    pending.catch(reject)
  })
}

/** Reads the answer by its `x-hamur-fn` header. */
type RedirectHold = ((to: string) => boolean) | undefined
type StatusNote = ((status: number) => void) | undefined

async function answer(
  response: Response,
  signal?: AbortSignal,
  hold?: RedirectHold,
  replace = false,
  epoch?: number,
  note?: StatusNote,
  sent = noteCall(),
): Promise<unknown> {
  if (response.type === "opaqueredirect") return response
  noteBuildHeader(response)
  const kind = response.headers.get(HEADER)
  if (kind === null) return failed(response)
  if (kind === "reload") {
    let body: unknown
    try {
      body = JSON.parse(await response.text())
    } catch {
      throw createError({ status: response.status })
    }
    if (isSkewAnswer(response, body)) return abortable(reloadForSkew(), signal)
    return failedWith(response, body)
  }
  if (kind === "value") {
    const body = parse(await response.text()) as {
      value: unknown
      reads?: Array<[string, unknown]>
      decisions?: AuthzDecisions
    }
    note?.(response.status)
    if (body.decisions) mergeDecisions(body.decisions, sent)
    if (body.reads && epoch !== undefined) primeReads(body.reads, epoch)
    return body.value
  }
  if (kind === "stream") return events(response, signal)
  if (kind === "failure") return fail(response.status, (parse(await response.text()) as { failure: unknown }).failure)
  if (kind === "file") return fileOf(response)
  if (kind === "response") return response
  if (kind === "error") {
    const { error } = parse(await response.text()) as { error: unknown }
    throw toHamurError(error)
  }
  if (kind === "redirect") {
    const { redirect: to, ...flags } = parse(await response.text()) as { redirect: string } & RedirectFlags
    const target = hrefRedirect(to, flags)
    try {
      if (!hold?.(to))
        void navigateToHref(to, {
          replace: replace || target.replace === true,
          ...(target.document ? { document: true } : {}),
        }).catch(() => {})
    } catch {}
    throw target
  }
  throw createError({ status: 500, message: `Unsupported server function answer "${kind}"` })
}

/** `<url>/<hash>.json` holds `stringify({ value })`; a missing file, or a host's fallback page in its place, is a 404 of the call. */
async function prerenderedAnswer(
  input: unknown,
  signal: AbortSignal | undefined,
  options: StubOptions,
): Promise<unknown> {
  const missing = () =>
    createError({ status: 404, message: `No prerendered answer of ${options.label ?? options.url} for this input` })
  const response = await fetch(`${options.url}/${functionInputHash(input)}.json`, signal ? { signal } : {})
  if (response.status === 404) throw missing()
  if (!response.ok) throw createError({ status: response.status })
  let body: unknown
  try {
    body = parse(await response.text())
  } catch {
    throw missing()
  }
  if (typeof body !== "object" || body === null || !("value" in body)) throw missing()
  return (body as { value: unknown }).value
}

function request(input: unknown, init: HandlerInit, options: StubOptions): [string, RequestInit] {
  const headers = new Headers(init.headers)
  for (const [name, value] of Object.entries(buildHeaders())) headers.set(name, value)
  const base: RequestInit = { headers, redirect: "manual", ...(init.signal ? { signal: init.signal } : {}) }
  if (options.method === "GET")
    return [
      `${options.url}?input=${encodeURIComponent(stringify(input, "input"))}${options.prerender && getBuildId() ? `&_b=${encodeURIComponent(getBuildId()!)}` : ""}`,
      { ...base, method: "GET" },
    ]
  if (input instanceof FormData) {
    headers.set("x-hamur-input", "form-data")
    return [options.url, { ...base, method: "POST", body: input }]
  }
  const parts: FileParts = { files: [] }
  const text = stringify(input, "input", parts)
  if (!parts.files.length) {
    headers.set("content-type", "application/json")
    return [options.url, { ...base, method: "POST", body: text }]
  }
  const form = new FormData()
  form.set("input", text)
  parts.files.forEach((file, index) => {
    if (file instanceof FormData) for (const [name, value] of file) form.append(`f${index}.${name}`, value)
    else form.set(`f${index}`, file)
  })
  return [options.url, { ...base, method: "POST", body: form }]
}

/** The client parts in list order, then the request with the headers and `sendContext` they added. */
function clientChain(
  id: string,
  input: unknown,
  init: HandlerInit,
  options: StubOptions,
  hold: RedirectHold,
  replace: boolean,
  note: StatusNote,
): Promise<unknown> {
  const parts = (options.middleware ?? []).flatMap((middleware) =>
    middleware.client ? [middleware.client.bind(middleware)] : [],
  )
  const headers = new Headers(init.headers)
  let sendContext: Record<string, unknown> | undefined
  const step = async (index: number): Promise<unknown> => {
    const part = parts[index]
    if (part) {
      return part({
        input,
        context: { ...sendContext },
        next: (more = {}) => {
          if (more.headers) for (const [name, value] of new Headers(more.headers)) headers.set(name, value)
          if (more.sendContext) sendContext = { ...sendContext, ...more.sendContext }
          return step(index + 1)
        },
      })
    }
    if (sendContext) {
      const encoded = encodeSendContext(sendContext)
      if (encoded.length > MAX_SEND_CONTEXT)
        throw new DiagnosticError(HAMUR_E3068, { handler: options.label ?? options.url, limit: MAX_SEND_CONTEXT })
      headers.set(CONTEXT_HEADER, encoded)
    }
    if (options.method === "GET" && !options.live && hasPrimedReads()) {
      init.signal?.throwIfAborted()
      const read = takePrimedRead(asyncDataKey({ id }, input))
      if (read) return read.value
    }
    if (isPrerenderedData()) {
      if (options.method === "GET") return prerenderedAnswer(input, init.signal, options)
      throw createError({
        status: 405,
        message: `${options.label ?? options.url} is a ${options.method} handler; a static site has no server`,
      })
    }
    if (options.method !== "GET") dropPrimedReads()
    const epoch = primedEpoch()
    const sent = noteCall()
    if (options.batch) return enqueue(input, headers, init.signal, options, hold, replace, note)
    const response = await fetch(...request(input, { ...init, headers }, options))
    if (options.method !== "GET") notePrincipal(response, sent)
    return answer(response, init.signal, hold, replace, epoch, note, sent)
  }
  return step(0)
}

interface Queued {
  input: unknown
  signal?: AbortSignal
  hold?: (to: string) => boolean
  note?: (status: number) => void
  replace: boolean
  resolve(value: unknown): void
  reject(error: unknown): void
}

const queues = new Map<string, { headers: Headers; options: StubOptions; calls: Queued[] }>()

/** A batch function's call waits for the end of the macrotask; calls with the same URL and headers share a request. */
function enqueue(
  input: unknown,
  headers: Headers,
  signal: AbortSignal | undefined,
  options: StubOptions,
  hold: RedirectHold,
  replace: boolean,
  note: StatusNote,
): Promise<unknown> {
  signal?.throwIfAborted()
  stringify(input, "input", { files: [] })
  const key = JSON.stringify([options.url, [...headers]])
  let queue = queues.get(key)
  if (!queue) {
    queues.set(key, (queue = { headers, options, calls: [] }))
    const flushed = queue
    setTimeout(() => {
      queues.delete(key)
      for (let at = 0; at < flushed.calls.length; at += MAX_BATCH)
        void sendBatch(flushed.calls.slice(at, at + MAX_BATCH), flushed.headers, flushed.options)
    }, 0)
  }
  return new Promise((resolve, reject) =>
    queue.calls.push({
      input,
      ...(signal ? { signal } : {}),
      ...(hold ? { hold } : {}),
      ...(note ? { note } : {}),
      replace,
      resolve,
      reject,
    }),
  )
}

/** One request for up to 100 calls; a caller's abort rejects its call, and the request stops once every caller aborted. */
async function sendBatch(queued: Queued[], init: Headers, options: StubOptions): Promise<void> {
  const calls = queued.filter((call) => {
    if (!call.signal?.aborted) return true
    call.reject(call.signal.reason)
    return false
  })
  if (!calls.length) return
  const controller = new AbortController()
  let open = calls.length
  for (const call of calls) {
    call.signal?.addEventListener(
      "abort",
      () => {
        call.reject(call.signal!.reason)
        if (--open === 0) controller.abort(call.signal!.reason)
      },
      { once: true },
    )
  }
  const headers = new Headers(init)
  headers.set(BATCH_HEADER, String(calls.length))
  const sent = noteCall()
  try {
    const response = await fetch(
      ...request(
        calls.map((call) => call.input),
        { headers, signal: controller.signal },
        { ...options, method: "POST" },
      ),
    )
    noteBuildHeader(response)
    notePrincipal(response, sent)
    if (response.headers.get(HEADER) !== "batch") {
      await answer(response, controller.signal, undefined, false, undefined, undefined, sent)
      throw createError({ status: 500, message: "Unsupported server function answer" })
    }
    const { results, decisions } = parse(await response.text()) as {
      results: Array<
        { value?: unknown; error?: unknown; redirect?: string; failure?: unknown; status?: number } & RedirectFlags
      >
      decisions?: AuthzDecisions
    }
    if (decisions) mergeDecisions(decisions, sent)
    let navigated = false
    calls.forEach((call, index) => {
      const result = results[index]
      if (!result)
        return call.reject(createError({ status: 500, message: "The batch answer has fewer results than calls" }))
      if ("error" in result) return call.reject(toHamurError(result.error))
      if (result.status !== undefined) return call.resolve(fail(result.status, result.failure))
      if (typeof result.redirect === "string") {
        if (!call.hold?.(result.redirect) && !navigated) {
          navigated = true
          try {
            void navigateToHref(result.redirect, {
              replace: call.replace || result.replace === true,
              ...(result.document ? { document: true } : {}),
            }).catch(() => {})
          } catch {}
        }
        return call.reject(hrefRedirect(result.redirect, result))
      }
      call.note?.(response.status)
      call.resolve(result.value)
    })
  } catch (error) {
    for (const call of calls) call.reject(error)
  }
}

/** One connection of a live query: the client middleware, then the stream; a body cut short is a dropped connection, not an error. */
async function liveValues(
  id: string,
  input: unknown,
  signal: AbortSignal,
  options: StubOptions,
): Promise<AsyncIterable<unknown>> {
  const answered = await clientChain(id, input, { signal }, options, undefined, false, undefined)
  if (typeof answered !== "object" || answered === null || !(Symbol.asyncIterator in answered))
    throw createError({ status: 500, message: `${options.label ?? options.url} is live but did not answer a stream` })
  return (async function* () {
    try {
      yield* answered as AsyncIterable<unknown>
    } catch (error) {
      if (typeof error === "object" && error !== null && cutStreams.has(error))
        throw new TypeError("The live stream was cut")
      throw error
    }
  })()
}

/** The client stub module's `__hamurFunction`: what an import of a server function file becomes in the browser. */
export function serverFunctionStub<I = unknown, O = unknown>(id: string, options: StubOptions): Handler<I, O> {
  const call = options.live
    ? (...args: unknown[]) => {
        const [input, init] = [args[0], args[1] as HandlerInit | undefined]
        const query = sharedLiveQuery(asyncDataKey({ id }, input), (signal) => liveValues(id, input, signal, options))
        return init?.signal ? signalledQuery(query, init.signal) : query
      }
    : async (...args: unknown[]) => {
        const [input, init] = [args[0], (args[1] as HandlerInit | undefined) ?? {}]
        const page = getFunctionPage()
        return clientChain(
          id,
          input,
          init,
          options,
          page?.redirectHold?.(init.signal),
          madeByPage(),
          page?.statusNote?.(init.signal),
        ) as Promise<O>
      }
  return Object.defineProperties(call, {
    [BRAND]: { value: true },
    id: { value: id, enumerable: true },
    url: { value: options.url, enumerable: true },
    method: { value: options.method, enumerable: true },
    label: { value: options.label, enumerable: true },
  }) as unknown as Handler<I, O>
}
