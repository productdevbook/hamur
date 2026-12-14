import type { HamurEvent } from "../server/event.ts"
import { parse, stringify, type PayloadTypes } from "../shared/serialize.ts"
import type { Serialized } from "./serialized.ts"
import { FORM_KEY } from "./form.ts"
import type { LiveQuery } from "./live-query.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3066 } from "../shared/diagnostics/client/HAMUR_E3066.ts"
import { HAMUR_E3067 } from "../shared/diagnostics/client/HAMUR_E3067.ts"

export type HandlerCallMethod = "GET" | "POST"

export const BRAND = Symbol.for("hamur.function")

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

export const HEADER = "x-hamur-fn"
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

const CONTEXT_TYPES: PayloadTypes = { reducers: new Map(), revivers: new Map(), bounded: true }

/** The `x-hamur-context` value as an object; `undefined` for a value that is not one, or one past the bounds of a handler's input. */
export function decodeSendContext(text: string): Record<string, unknown> | undefined {
  if (text.length > MAX_SEND_CONTEXT || !/^[A-Za-z0-9_-]*$/.test(text)) return undefined
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"))
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const value = parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes), undefined, CONTEXT_TYPES)
    if (typeof value !== "object" || value === null || Object.getPrototypeOf(value) !== Object.prototype)
      return undefined
    return value as Record<string, unknown>
  } catch {
    return undefined
  }
}

/** What the caller gets for a handler's return: a stream arrives as an `AsyncIterable`, a file or a `Response` as it is, the rest through the serializer. */
export type FunctionResult<O> = O extends ReadableStream<infer T> | AsyncIterable<infer T>
  ? AsyncIterable<Serialized<T>>
  : O extends Blob | Response
    ? O
    : Serialized<O>
