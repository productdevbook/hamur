import { toHamurError } from "../app/error.ts"
import { DiagnosticError } from "./diagnostic-link.ts"
import { EventStreamParser } from "./sse.ts"

export type ResponseType = "json" | "text" | "blob" | "arrayBuffer" | "stream"

export interface FetchOptions {
  method?: string
  query?: Record<string, unknown>
  body?: unknown
  headers?: HeadersInit
  baseURL?: string
  responseType?: ResponseType
  signal?: AbortSignal
  timeout?: number
  /** Bytes of the answer's body to read. A `Content-Length` above it, or a body that passes it while it is read, throws; for `responseType: "stream"` the stream errors. */
  maxBytes?: number
  retry?: number
  onRequest?: FetchHook | FetchHook[]
  onRequestError?: FetchHook | FetchHook[]
  onResponse?: FetchHook | FetchHook[]
  onResponseError?: FetchHook | FetchHook[]
  /** Milliseconds to wait before a new attempt; a function gets the context of the failed attempt. A `Retry-After` of at most 60 s replaces it. */
  retryDelay?: number | ((ctx: FetchContext) => number)
  /** Statuses that count as a failed attempt for `retry`. */
  retryStatusCodes?: number[]
  /** A status outside 200 to 299 returns the parsed body instead of throwing `FetchError`. */
  ignoreResponseError?: boolean
  /** Replaces `JSON.parse` for `responseType: "json"`. */
  parseResponse?: (text: string) => unknown
  /** Server only, ignored in the browser; a `GET` or `HEAD` answer is kept in the `cache` mount and the call forwards no visitor `cookie` or `authorization`. */
  serverCache?: false | ServerCacheOptions
}

/** The cache options of a `$fetch` call; they resolve as every cache's, over `server.cache.defaults` and the `profile`. */
export interface ServerCacheOptions {
  maxAge?: number
  swr?: boolean
  staleMaxAge?: number
  profile?: string
  tags?: string[]
  maxResolveTime?: number
  /** Seconds an entry past its stale window is still served when its refresh throws or times out. */
  staleIfError?: number
  /** Headers of the call whose values join the key (default none); a `cookie` or `authorization` the call sets must be named here. */
  varies?: string[]
}

export interface FetchContext {
  /** The URL as the caller gave it; `onRequest` may replace it. */
  request: string
  options: FetchOptions & { method: string; headers: Headers }
  response?: Response
  error?: unknown
}

export type FetchHook = (ctx: FetchContext) => void | Promise<void>

const DEFAULT_RETRY_STATUS = [408, 409, 425, 429, 500, 502, 503, 504]
const MAX_RETRY_AFTER = 60_000
const NULL_BODY_STATUS = [204, 205, 304]

export class FetchError<T = unknown> extends Error {
  override readonly name = "FetchError"
  readonly status: number
  readonly statusText: string
  readonly data: T
  readonly url: string

  constructor(url: string, method: string, status: number, statusText: string, data: T) {
    super(`${method} ${url}: ${status}${statusText ? ` ${statusText}` : ""}`)
    this.url = url
    this.status = status
    this.statusText = statusText
    this.data = data
  }
}

export interface FetchResult<T> {
  response: Response
  data: T
}

/**
 * Filled in by `.hamur/types/server.d.ts` (typegen): `static` maps an exact path to its methods (`"*"` for any),
 * `dynamic` lists the other paths in the router's order, in chunks, each `{ path, methods }` with `path` its segments; a method holds `{ data, input, key }`.
 */
export interface HamurFetchRoutes {}

type SplitPath<S extends string> = S extends `${infer A}/${infer B}` ? [A, ...SplitPath<B>] : [S]
type PathOf<U extends string> = U extends `${infer P}?${string}` ? PathOf<P> : U extends `${infer P}#${string}` ? P : U
/** An absolute URL splits at every `/`, so an external API's dynamic path lists its scheme, empty segment and host first. */
type Segments<P extends string> = P extends `/${infer Rest}`
  ? SplitPath<Rest>
  : P extends `${string}://${string}`
    ? SplitPath<P>
    : never
/** A path that starts with a scheme only fits a dynamic path that names its first segment, so a catch-all route never types an absolute URL. */
type Fits<P, S> = P extends readonly [infer F, ...unknown[]]
  ? F extends `${string}:`
    ? S extends readonly [infer G, ...unknown[]]
      ? string extends G
        ? false
        : [P] extends [S]
          ? true
          : false
      : false
    : [P] extends [S]
      ? true
      : false
  : [P] extends [S]
    ? true
    : false
type Scan<L, P, K extends string> = L extends readonly [infer H, ...infer T]
  ? H extends { path: infer S }
    ? K extends keyof H
      ? Fits<P, S> extends true
        ? H[K]
        : Scan<T, P, K>
      : Scan<T, P, K>
    : Scan<T, P, K>
  : never
type ScanChunks<C, P, K extends string> = C extends readonly [infer H, ...infer T]
  ? [Scan<H, P, K>] extends [never]
    ? ScanChunks<T, P, K>
    : Scan<H, P, K>
  : never
/** The value of the path the router matches for `U`: an exact path first, then the dynamic paths in the router's order, each holding it under `K`; `never` for none. */
export type FindPath<R, U extends string, K extends string = "methods"> = R extends {
  static: infer S
  dynamic: infer D
}
  ? PathOf<U> extends infer P extends string
    ? P extends keyof S
      ? S[P]
      : ScanChunks<D, Segments<P>, K>
    : never
  : never
/** The route of a matched path for a method, as the router picks it: the method, `HEAD` as `GET`, then `"*"`; `never` when the path does not take it (405). */
type InMethods<E, M extends string> = M extends keyof E
  ? E[M]
  : M extends "HEAD"
    ? "GET" extends keyof E
      ? E["GET"]
      : "*" extends keyof E
        ? E["*"]
        : never
    : "*" extends keyof E
      ? E["*"]
      : never
type FindRoute<R, U extends string, M extends string> =
  FindPath<R, U> extends infer E ? ([E] extends [never] ? never : InMethods<E, M>) : never
type EntryField<E, K extends "data" | "input" | "events"> = [E] extends [never]
  ? unknown
  : E extends { [key in K]: infer V }
    ? V
    : unknown

/** The data a server route answers to `url` and `method`, as `$fetch` types it; `unknown` for a URL no route matches or before typegen ran. */
export type FetchData<U extends string, M extends string = "GET"> = EntryField<
  FindRoute<HamurFetchRoutes, U, M>,
  "data"
>

/** The `query` or `body` a server route takes for `url` and `method`: its `input` as sent, without the route's parameters; `unknown` for a route without `input` or no route. */
export type RouteInput<U extends string, M extends string = "GET"> = EntryField<
  FindRoute<HamurFetchRoutes, U, M>,
  "input"
>

type UnionToIntersection<U> = (U extends unknown ? (value: U) => void : never) extends (value: infer I) => void
  ? I
  : never
type Literal<T extends string> = string extends T ? false : [T] extends [UnionToIntersection<T>] ? true : false
/** A call is checked only with a literal URL, a literal method and no `baseURL`; any other call stays loose. */
type Checked<U extends string, M extends string, B> = [B] extends [undefined]
  ? Literal<U> extends true
    ? Literal<M>
    : false
  : false
type LooseOptions<M, B> = FetchOptions & { method?: M; baseURL?: B }
/** The `K` field of a route's options holding its `input` `I`, as `V`: optional when `I` accepts `{}` or `undefined`. */
export type FetchInputField<I, K extends string, V = I> = {} extends I
  ? { [key in K]?: V }
  : undefined extends I
    ? { [key in K]?: V }
    : { [key in K]: V }
/**
 * What a call to `U` with method `M` and `baseURL` `B` is checked against: `{ key, input }` for a literal call to a route with a typed `input`,
 * `undefined` for a call that stays loose, `never` for a method the matched path does not take (405).
 */
export type FetchCheckedInput<U extends string, M extends string = "GET", B = undefined, R = HamurFetchRoutes> =
  Checked<U, M, B> extends true
    ? FindPath<R, U> extends infer P
      ? [P] extends [never]
        ? undefined
        : InMethods<P, Uppercase<M>> extends infer E
          ? [E] extends [never]
            ? Uppercase<M> extends "OPTIONS"
              ? undefined
              : never
            : E extends { input: infer I; key: infer K extends "query" | "body" }
              ? unknown extends I
                ? undefined
                : U extends `${string}?${string}`
                  ? undefined
                  : { key: K; input: I }
              : undefined
          : undefined
      : undefined
    : undefined
type CallOptions<R, U extends string, M extends string, B> =
  FetchCheckedInput<U, M, B, R> extends infer X
    ? [X] extends [never]
      ? never
      : X extends { key: infer K extends "query" | "body"; input: infer I }
        ? Omit<FetchOptions, "method" | "baseURL" | K> & { method?: M; baseURL?: B } & FetchInputField<I, K>
        : LooseOptions<M, B>
    : LooseOptions<M, B>
type CallData<R, U extends string, M extends string, B> =
  Uppercase<M> extends "HEAD"
    ? unknown
    : Checked<U, M, B> extends true
      ? EntryField<FindRoute<R, U, Uppercase<M>>, "data">
      : unknown
type Unset = undefined
type StreamData<R, U extends string, M extends string, B> =
  Checked<U, M, B> extends true ? EntryField<FindRoute<R, U, Uppercase<M>>, "events"> : unknown

/** One event `$fetch.stream` reads. */
export interface ServerSentEvent<T = unknown> {
  /** `JSON.parse(text)`, or `text` itself when it is not JSON. */
  data: T
  /** The data lines as sent, joined with "\n". */
  text: string
  /** "message" when the event named none. */
  event: string
  /** The last `id:` field seen, carried as the SSE spec says. */
  id: string | undefined
}

/** `R` is the route table the calls are checked against; `$Fetch<{}>` checks none (a client with another `baseURL` or with defaults for the input). */
export interface $Fetch<R = HamurFetchRoutes> {
  /** With a type argument: no check, the result is `T`. Without one `T` is `never`, so `url` is `never` and the next signature applies. */
  <T = never>(url: T extends unknown ? string : never, options?: FetchOptions): Promise<NoInfer<T>>
  <
    _ extends never = never,
    U extends string = string,
    M extends string = "GET",
    B extends string | undefined = undefined,
  >(
    url: U,
    options?: CallOptions<R, U, M, B>,
  ): Promise<CallData<R, U, M, B>>
  raw<T = unknown>(url: string, options?: FetchOptions): Promise<FetchResult<T>>
  /** The server-sent events of `url`, reconnecting with `Last-Event-ID` until `event: end`; `data` is typed by the route's `events`. */
  stream<U extends string = string, M extends string = "GET", B extends string | undefined = undefined>(
    url: U,
    options?: FetchOptions & { method?: M; baseURL?: B },
  ): AsyncIterable<ServerSentEvent<StreamData<R, U, M, B>>>
  /** A client whose calls merge `defaults` under their own options; `fetch` is the client to build on, default this one. */
  create<
    B extends string | undefined = Unset,
    M extends string | undefined = Unset,
    Q extends FetchOptions["query"] = Unset,
    Bd = Unset,
  >(
    defaults?: FetchOptions & { baseURL?: B; method?: M; query?: Q; body?: Bd },
    options?: { fetch?: $Fetch<any> },
  ): $Fetch<[B, M, Q, Bd] extends [Unset, Unset, Unset, Unset] ? R : {}>
}

function joinURL(base: string | undefined, url: string): string {
  if (!base || /^[a-z][a-z\d+.-]*:/i.test(url)) return url
  return `${base.replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`
}

function queryValue(item: unknown): string {
  if (item === null) return ""
  if (item instanceof Date) return item.toISOString()
  if (typeof item === "object") return JSON.stringify(item) ?? ""
  return String(item)
}

function withQuery(url: string, query: Record<string, unknown> | undefined): string {
  if (!query) return url
  const hash = url.indexOf("#")
  const path = hash === -1 ? url : url.slice(0, hash)
  const fragment = hash === -1 ? "" : url.slice(hash)
  const mark = path.indexOf("?")
  const params = new URLSearchParams(mark === -1 ? "" : path.slice(mark + 1))
  for (const name of Object.keys(query)) {
    const value = query[name]
    if (value === undefined) continue
    params.delete(name)
    for (const item of Array.isArray(value) ? value : [value])
      if (item !== undefined) params.append(name, queryValue(item))
  }
  const search = params.toString()
  return `${mark === -1 ? path : path.slice(0, mark)}${search ? `?${search}` : ""}${fragment}`
}

function isJsonBody(body: unknown): boolean {
  if (body === null || typeof body !== "object") return typeof body === "number" || typeof body === "boolean"
  if (Array.isArray(body)) return true
  if (
    body instanceof Blob ||
    body instanceof FormData ||
    body instanceof URLSearchParams ||
    body instanceof ReadableStream
  )
    return false
  if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) return false
  const proto = Object.getPrototypeOf(body)
  return proto === Object.prototype || proto === null || typeof (body as { toJSON?: unknown }).toJSON === "function"
}

const isJsonType = (type: string | null) => !!type && /^application\/(?:[\w.+-]+\+)?json\b/i.test(type)

function overLimit(method: string, url: string, maxBytes: number, declared?: number): DiagnosticError {
  return new DiagnosticError(
    "HAMUR_E3076",
    declared === undefined
      ? `$fetch ${method} ${url}: the response is over maxBytes (${maxBytes} bytes)`
      : `$fetch ${method} ${url}: Content-Length ${declared} is over maxBytes (${maxBytes} bytes)`,
  )
}

/** `response` whose body errors once it passes `maxBytes`; a `Content-Length` above it throws before a byte is read. */
function limited(response: Response, maxBytes: number, method: string, url: string): Response {
  if (!response.body || method === "HEAD" || NULL_BODY_STATUS.includes(response.status)) return response
  const declared = Number(response.headers.get("content-length") ?? NaN)
  const encoding = response.headers.get("content-encoding")
  if (Number.isFinite(declared) && declared > maxBytes && (!encoding || encoding.toLowerCase() === "identity")) {
    response.body.cancel().catch(() => {})
    throw overLimit(method, url, maxBytes, declared)
  }
  let read = 0
  const body = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        read += chunk.byteLength
        if (read > maxBytes) throw overLimit(method, url, maxBytes)
        controller.enqueue(chunk)
      },
    }),
  )
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers })
}

async function readData(
  response: Response,
  type: ResponseType | undefined,
  method: string,
  parse: (text: string) => unknown = JSON.parse,
): Promise<unknown> {
  if (method === "HEAD" || response.status === 204 || response.status === 304 || !response.body) return undefined
  const responseType = type ?? (isJsonType(response.headers.get("content-type")) ? "json" : "text")
  switch (responseType) {
    case "stream":
      return response.body
    case "blob":
      return response.blob()
    case "arrayBuffer":
      return response.arrayBuffer()
    case "text":
      return response.text()
    case "json": {
      const text = await response.text()
      if (!text) return undefined
      try {
        return parse(text)
      } catch {
        return text
      }
    }
  }
}

export function abortable<T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(signal.reason)
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(signal.reason)
    signal.addEventListener("abort", abort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort))
  })
}

export const hookList = (hook: FetchHook | FetchHook[] | undefined): FetchHook[] =>
  hook === undefined ? [] : Array.isArray(hook) ? hook : [hook]

async function runFetchHooks(hook: FetchHook | FetchHook[] | undefined, ctx: FetchContext): Promise<void> {
  for (const fn of hookList(hook)) await fn(ctx)
}

const finite = (value: number | undefined, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback

function copyQuery(query: Record<string, unknown>): Record<string, unknown> {
  const copy: Record<string, unknown> = {}
  for (const name of Object.keys(query))
    copy[name] = Array.isArray(query[name]) ? [...(query[name] as unknown[])] : query[name]
  return copy
}

function isPlainBody(body: unknown): boolean {
  if (Array.isArray(body)) return true
  if (body === null || typeof body !== "object") return false
  const proto = Object.getPrototypeOf(body)
  return proto === Object.prototype || proto === null
}

function mergeOptions(base: FetchOptions, own: FetchOptions | undefined): FetchOptions {
  const merged: FetchOptions = { ...base, ...own }
  for (const key of Object.keys(merged) as (keyof FetchOptions)[]) if (merged[key] === undefined) delete merged[key]
  if (base.headers || own?.headers) {
    const headers = new Headers(base.headers)
    for (const [name, value] of new Headers(own?.headers)) headers.set(name, value)
    merged.headers = headers
  }
  if (base.query || own?.query) merged.query = { ...base.query, ...own?.query }
  for (const name of ["onRequest", "onRequestError", "onResponse", "onResponseError"] as const) {
    const list = [...hookList(base[name]), ...hookList(own?.[name])]
    if (list.length) merged[name] = list
  }
  return merged
}

function withCreate(client: $Fetch): $Fetch {
  withStream(client)
  client.create = ((defaults: FetchOptions = {}, { fetch: base = client }: { fetch?: $Fetch<any> } = {}) => {
    const snapshot = mergeOptions({}, defaults)
    const derived = (async (url: string, options?: FetchOptions) => (await derived.raw(url, options)).data) as $Fetch
    derived.raw = ((url: string, options?: FetchOptions) =>
      base.raw(url, mergeOptions(snapshot, options))) as $Fetch["raw"]
    return withCreate(derived)
  }) as $Fetch["create"]
  return client
}

/** Milliseconds a `Retry-After` header asks for (seconds or an HTTP date), or `undefined`. */
function retryAfter(response: Response): number | undefined {
  const value = response.headers.get("retry-after")?.trim()
  if (!value) return undefined
  if (/^\d+$/.test(value)) return Number(value) * 1000
  const at = Date.parse(value)
  return Number.isNaN(at) ? undefined : Math.max(0, at - Date.now())
}

function sleep(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (signal?.aborted) return Promise.reject(signal.reason)
  if (ms <= 0) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    const abort = () => (clearTimeout(timer), reject(signal!.reason))
    const timer = setTimeout(() => (signal?.removeEventListener("abort", abort), resolve()), ms)
    signal?.addEventListener("abort", abort, { once: true })
  })
}

/** One call after its `onRequest` hooks, with the URL, headers and body it sends. */
export interface FetchCall {
  readonly ctx: FetchContext
  readonly method: string
  /** The URL with `baseURL` and `query` applied. */
  readonly target: string
  readonly headers: Headers
  readonly body: BodyInit | null | undefined
  /** Sends the call with its timeout, retry and `onRequestError`; without `how` to the network `fetch` under the call's `signal`. */
  send(how?: FetchSend): Promise<Response>
  /** `onResponse`, the parse, `FetchError` and `onResponseError`; `reason` gives the status text of an answer that has none. */
  answer<T>(response: Response, reason?: (status: number) => string): Promise<FetchResult<T>>
}

/** What a server call changes in `FetchCall.send`. */
export interface FetchSend {
  /** The signals the call follows besides its `timeout`; default its `signal`. */
  signals?: (AbortSignal | undefined)[]
  /** Prepares one try under `signal`; default a network `fetch` of the call. */
  attempt?: (signal: AbortSignal | undefined) => Promise<FetchAttempt>
}

/** One try: a rejection of `fetch` is a network error the loop may retry; `answered` runs before the loop reads the status. */
export interface FetchAttempt {
  fetch(): Promise<Response>
  answered?(response: Response): Promise<void>
}

/** What a client is built on. `run` is the server's part of a call; without it a call is sent and answered. */
export interface FetchSeam {
  /** `app.baseURL`: joined before a URL starting with `/` when the call passes no `baseURL`. A function is read on every call. */
  baseURL?: string | (() => string | undefined)
  run?<T>(call: FetchCall): Promise<FetchResult<T>>
}

/** The request loop of an ofetch-like client, shared by the browser and the server. */
export function createFetchLoop({ baseURL, run }: FetchSeam = {}): $Fetch {
  async function raw<T>(input: string, callOptions: FetchOptions = {}): Promise<FetchResult<T>> {
    const ctx: FetchContext = {
      request: input,
      options: {
        ...callOptions,
        method: (callOptions.method ?? "GET").toUpperCase(),
        headers: new Headers(callOptions.headers),
        ...(callOptions.query ? { query: copyQuery(callOptions.query) } : {}),
        ...(isPlainBody(callOptions.body) ? { body: structuredClone(callOptions.body) } : {}),
      },
    }
    await runFetchHooks(callOptions.onRequest, ctx)
    const options = ctx.options
    const method = options.method.toUpperCase()
    const rooted = ctx.request.startsWith("/") && !ctx.request.startsWith("//")
    const base = options.baseURL ?? (rooted ? (typeof baseURL === "function" ? baseURL() : baseURL) : undefined)
    const target = withQuery(joinURL(base, ctx.request), options.query)
    const headers = new Headers(options.headers)
    let body = options.body as BodyInit | null | undefined
    if (options.body !== undefined && isJsonBody(options.body)) {
      body = JSON.stringify(options.body)
      if (!headers.has("content-type")) headers.set("content-type", "application/json")
      if (!headers.has("accept")) headers.set("accept", "application/json")
    }
    const call: FetchCall = {
      ctx,
      method,
      target,
      headers,
      body,
      send: (how) => send(call, how),
      answer: <R>(response: Response, reason?: (status: number) => string) => answer<R>(call, response, reason),
    }
    return run ? run<T>(call) : answer<T>(call, await send(call))
  }

  async function answer<T>(
    { ctx, method, target }: FetchCall,
    response: Response,
    reason?: (status: number) => string,
  ): Promise<FetchResult<T>> {
    const options = ctx.options
    ctx.error = undefined
    ctx.response = response
    await runFetchHooks(options.onResponse, ctx)
    const body =
      typeof options.maxBytes === "number" && !Number.isNaN(options.maxBytes) && options.maxBytes < Infinity
        ? limited(response, options.maxBytes, method, target)
        : response
    const data = (await readData(body, options.responseType, method, options.parseResponse)) as T
    if (!response.ok) {
      const error = new FetchError(
        target,
        method,
        response.status,
        response.statusText || (reason?.(response.status) ?? ""),
        data,
      )
      ctx.error = error
      await runFetchHooks(options.onResponseError, ctx)
      if (!options.ignoreResponseError) throw error
    }
    return { response, data }
  }

  async function send({ ctx, method, target, headers, body }: FetchCall, how: FetchSend = {}): Promise<Response> {
    const options = ctx.options
    const signals = [
      ...(how.signals ?? [options.signal]),
      options.timeout ? AbortSignal.timeout(options.timeout) : undefined,
    ].filter((s): s is AbortSignal => !!s)
    const signal = signals.length > 1 ? AbortSignal.any(signals) : signals[0]
    const codes = options.retryStatusCodes ?? DEFAULT_RETRY_STATUS
    const delayOf = () =>
      finite(typeof options.retryDelay === "function" ? options.retryDelay(ctx) : options.retryDelay, 0)
    const attempt =
      how.attempt ??
      (async (under: AbortSignal | undefined): Promise<FetchAttempt> => ({
        fetch: () => globalThis.fetch(target, { method, headers, body: body ?? null, signal: under }),
      }))

    let attempts = finite(options.retry, method === "GET" ? 1 : 0)
    let response: Response
    for (;;) {
      const tried = await attempt(signal)
      try {
        response = await tried.fetch()
      } catch (error) {
        if (signal?.aborted) throw error
        ctx.error = error
        await runFetchHooks(options.onRequestError, ctx)
        if (attempts-- <= 0 || body instanceof ReadableStream) throw error
        await sleep(delayOf(), signal)
        continue
      }
      await tried.answered?.(response)
      if (attempts > 0 && codes.includes(response.status) && !signal?.aborted && !(body instanceof ReadableStream)) {
        const asked = retryAfter(response)
        if (asked === undefined || asked <= MAX_RETRY_AFTER) {
          attempts--
          ctx.response = response
          ctx.error = undefined
          await response.body?.cancel().catch(() => {})
          await sleep(asked ?? delayOf(), signal)
          ctx.response = undefined
          continue
        }
      }
      return response
    }
  }

  const $fetch = (async (url: string, options?: FetchOptions) => (await raw(url, options)).data) as $Fetch
  $fetch.raw = raw
  return withCreate($fetch)
}

const DEFAULT_RECONNECT = 3000
const MIN_FAILED_DELAY = 1000
const MAX_FAILED_DELAY = 30_000
const EVENT_STREAM = "text/event-stream"

async function bodyData(body: ReadableStream<Uint8Array<ArrayBuffer>>): Promise<unknown> {
  const text = await new Response(body).text()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function dataOf(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/** `$fetch.stream` over a client's `raw`, so its options, interceptors and hooks run for every connection. */
async function* readStream(
  raw: $Fetch["raw"],
  url: string,
  options: FetchOptions = {},
): AsyncGenerator<ServerSentEvent, void, undefined> {
  const signal = options.signal
  const own = new AbortController()
  const linked = signal ? AbortSignal.any([signal, own.signal]) : own.signal
  const method = (options.method ?? "GET").toUpperCase()
  const parser = new EventStreamParser()
  let reader: ReadableStreamDefaultReader<string> | undefined
  let delivered = false
  let failures = 0
  const reconnect = (failed: boolean) => {
    failures = failed ? failures + 1 : 0
    const asked = parser.retry ?? DEFAULT_RECONNECT
    return sleep(
      failed ? Math.max(asked, Math.min(MIN_FAILED_DELAY * 2 ** (failures - 1), MAX_FAILED_DELAY)) : asked,
      signal,
    )
  }
  try {
    for (let first = true; ; first = false) {
      const headers = new Headers(options.headers)
      headers.set("accept", EVENT_STREAM)
      if (!first && parser.lastId) headers.set("last-event-id", parser.lastId)
      let opened: FetchResult<ReadableStream<Uint8Array<ArrayBuffer>> | undefined>
      try {
        opened = await abortable(
          raw<ReadableStream<Uint8Array<ArrayBuffer>> | undefined>(url, {
            ...options,
            headers,
            signal: linked,
            responseType: "stream",
            ignoreResponseError: false,
          }),
          signal,
        )
      } catch (error) {
        if (signal?.aborted) throw signal.reason
        if (error instanceof FetchError && error.data instanceof ReadableStream)
          throw new FetchError(error.url, method, error.status, error.statusText, await bodyData(error.data))
        if (error instanceof FetchError || !delivered) throw error
        await reconnect(true)
        continue
      }
      const { response, data: body } = opened
      if (response.status === 204) return
      const type = response.headers.get("content-type")
      if (type?.split(";")[0]!.trim().toLowerCase() !== EVENT_STREAM) {
        await body?.cancel().catch(() => {})
        throw new TypeError(
          `$fetch.stream expected text/event-stream from ${url}, got ${type ? type.split(";")[0]!.trim() : "no content type"}`,
        )
      }
      if (!body) return
      parser.restart()
      reader = body.pipeThrough(new TextDecoderStream("utf-8", { ignoreBOM: true })).getReader()
      let received = false
      for (;;) {
        let step: Awaited<ReturnType<ReadableStreamDefaultReader<string>["read"]>>
        try {
          step = await abortable(reader.read(), signal)
        } catch (error) {
          if (signal?.aborted) throw signal.reason
          if (!received && !delivered) throw error
          break
        }
        if (step.done) break
        received = delivered = true
        for (const parsed of parser.feed(step.value)) {
          if (parsed.event === "end") return
          if (parsed.event === "error") throw toHamurError(dataOf(parsed.text))
          yield { data: dataOf(parsed.text), text: parsed.text, event: parsed.event, id: parsed.id || undefined }
        }
      }
      await reader.cancel().catch(() => {})
      reader = undefined
      await reconnect(!received)
    }
  } finally {
    own.abort()
    await reader?.cancel().catch(() => {})
  }
}

/** Gives `client` its `stream`, read through its own `raw`. */
export function withStream(client: $Fetch): $Fetch {
  client.stream = ((url: string, options?: FetchOptions) => readStream(client.raw, url, options)) as $Fetch["stream"]
  return client
}
