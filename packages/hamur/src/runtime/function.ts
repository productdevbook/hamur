import { formValues, isActionFailure, issuePath, type ActionFailure, type FormDataOptions } from "../app/action.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E1171 } from "../shared/diagnostics/build/HAMUR_E1171.ts"
import { HAMUR_E2089 } from "../shared/diagnostics/server/HAMUR_E2089.ts"
import { HAMUR_E2092 } from "../shared/diagnostics/server/HAMUR_E2092.ts"
import { HAMUR_E2096 } from "../shared/diagnostics/server/HAMUR_E2096.ts"
import { HAMUR_E2097 } from "../shared/diagnostics/server/HAMUR_E2097.ts"
import { HAMUR_E2098 } from "../shared/diagnostics/server/HAMUR_E2098.ts"
import { HAMUR_E2090 } from "../shared/diagnostics/server/HAMUR_E2090.ts"
import { HAMUR_E2091 } from "../shared/diagnostics/server/HAMUR_E2091.ts"
import { HAMUR_E2093 } from "../shared/diagnostics/server/HAMUR_E2093.ts"
import { HAMUR_E2094 } from "../shared/diagnostics/server/HAMUR_E2094.ts"
import { HAMUR_E2095 } from "../shared/diagnostics/server/HAMUR_E2095.ts"
import { HAMUR_E2099 } from "../shared/diagnostics/server/HAMUR_E2099.ts"
import { HAMUR_E2100 } from "../shared/diagnostics/server/HAMUR_E2100.ts"
import { HAMUR_E3085 } from "../shared/diagnostics/client/HAMUR_E3085.ts"
import { HAMUR_E2101 } from "../shared/diagnostics/server/HAMUR_E2101.ts"
import { HAMUR_E2102 } from "../shared/diagnostics/server/HAMUR_E2102.ts"
import { HAMUR_E2103 } from "../shared/diagnostics/server/HAMUR_E2103.ts"
import { HAMUR_E2104 } from "../shared/diagnostics/server/HAMUR_E2104.ts"
import { HAMUR_E2488 } from "../shared/diagnostics/server/HAMUR_E2488.ts"
import { HAMUR_E2491 } from "../shared/diagnostics/server/HAMUR_E2491.ts"
import { createError, isHamurError, type HamurError } from "../app/error.ts"
import { formToObject } from "../app/form.ts"
import { withoutRewrite } from "../app/handler-rewrite.ts"
import { isRedirect, isRewrite } from "../app/redirect.ts"
import {
  CONTEXT_HEADER,
  isFunctionMiddleware,
  type FunctionMiddleware,
  type FunctionResult,
  type ServerStep,
  type Handler,
  type HandlerInit,
  type HandlerCallMethod,
  type LiveHandler,
} from "../app/server-function.ts"
import { firstValueQuery } from "../app/live-query.ts"
import type { Serialized } from "../app/serialized.ts"
import { readBodyBytes, validateValue } from "../server/body.ts"
import type { CacheOptions } from "../server/cache.ts"
import { currentRuns, requestStore } from "../server/context.ts"
import { signalOwner, type Deadline } from "../server/deadline.ts"
import { isTimeout } from "../shared/rule-values.ts"
import { inputOf, eventInternals, reportError, type HamurEvent } from "../server/event.ts"
import { inIdentity, isPerCaller, keepIdentity } from "../server/identity.ts"
import { transport } from "../shared/payload-types.ts"
import { clearMemo, memoized, readKeys } from "../server/memo.ts"
import { readMultipart } from "../server/multipart.ts"
import type { StandardSchemaV1, StandardTypedV1 } from "../server/standard-schema.ts"
import { pumpEventStream } from "../server/stream.ts"
import { authorizeHandler, checkAuthorizeKey, type HandlerAuthorize } from "../server/authz/authorize.ts"
import { isPrerender, recordFunctionCall, sharedPrerenderRun } from "../shared/prerender.ts"
import { BOUNDED_INPUT_TYPES, decodeSendContext } from "./function-input.ts"
import { functionInputHash } from "../shared/function-hash.ts"
import { attempt, nextPromise, pending, whenReady, type MaybePromise } from "./handler/compose.ts"
import { parse } from "../shared/parse.ts"
import { stringify } from "../shared/stringify.ts"
import { cacheHooks, keyAllow } from "../server/cache-key.ts"
import type { HandlerMeta } from "../server/handler.ts"
import {
  checkSocket,
  upgradeSocket,
  type WebSocketData,
  type WebSocketHooks,
  type WebSocketOptions,
} from "../server/websocket.ts"
import {
  answerJsonRpc,
  jsonRpcEndpoint,
  jsonRpcSocket,
  MAX_BATCH_SIZE,
  methodError,
  type JsonRpcOptions,
  type JsonRpcOutcome,
} from "../server/json-rpc.ts"
import type { RawReceived, RawSent } from "../app/websocket.ts"
import type { McpEndpoint, McpPromptHandler } from "../server/mcp/protocol.ts"
import type { RouteChecked, SourcedInput } from "./function-route.ts"

const BRAND = Symbol.for("hamur.function")

export interface HandlerContext<C = {}> {
  event: HamurEvent
  /** `event.request.signal`, joined with the request's `timeout` when one is set. */
  signal: AbortSignal
  /** The merged `context` the server middleware passed to `next`. */
  context: C
  /** The `sendContext` of client middleware; untrusted. */
  clientContext: Record<string, unknown>
}

/** The cache of a `GET` function. */
export interface HandlerCache extends CacheOptions<[input: unknown, event: HamurEvent]> {
  /** Serve a stale answer at once and refresh it in the background (default `false`). */
  swr?: boolean
  /** Request headers that reach the handler and are part of the key; no other cookie or header does. */
  varies?: string[]
  /** `true` (default) or a list of query names; a list strips every other parameter from the URL the handler sees. */
  allowQuery?: true | string[]
  /** Only these cookies reach the handler and the key, and `Vary: Cookie` is sent. */
  allowCookies?: string[]
  /** The cache status header of the answer; without it `server.cache.statusHeader` decides. */
  statusHeader?: boolean | string
}

/** What a `prerender` function adds to the calls the prerender saw. */
export interface HandlerPrerender<I> {
  /** Inputs to compute besides the ones the pages call it with. */
  inputs?: () => I[] | Promise<I[]>
}

/** A route's method; the wire keeps `GET` or `POST`. */
export type HandlerMethod = HandlerCallMethod | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS" | "QUERY" | "*"

/** The data each status the handler throws carries; types and the OpenAPI document only, never run. */
export type HandlerErrors = Record<number, StandardSchemaV1>

export interface HandlerOptions<I, O, C = {}, S = unknown, In = unknown, E extends HandlerErrors = {}> {
  /** Default `"POST"`. All but `GET` and `POST` need a `route`. */
  method?: HandlerMethod
  /** A public URL, a string literal the build reads. */
  route?: string
  /** The body stays unread on `event.request`; needs `route`. */
  raw?: boolean
  /** The status of a successful answer of the route. */
  status?: number
  /** The route's OpenAPI operation. */
  meta?: HandlerMeta
  /** One server-sent event's `data`, for the document; never run. */
  events?: StandardTypedV1
  /** The `data` of each error status the handler throws, for `isHamurError(error, status, handler)` and the OpenAPI responses. */
  errors?: E
  websocket?: undefined
  input?: StandardSchemaV1<In, I>
  /** Runs on the value the handler returns, on every call; what it returns is what leaves. A `fail()` skips it. */
  output?: StandardSchemaV1<unknown, S>
  /** Runs after the `handlerMiddleware` of the doors that list it. */
  middleware?: readonly FunctionMiddleware<any, any>[]
  /** `GET` only. */
  cache?: HandlerCache
  /** `GET` only: the build writes each answer as a file; the static preset reads it. */
  prerender?: true | HandlerPrerender<I>
  batch?: false
  /** The limits and `onFile` of a form or multipart body; the request's body limit and 10 files without it. */
  form?: FormDataOptions
  /** Seconds before `ctx.signal` aborts and the request answers 504; wins over a route rule's `timeout`. */
  timeout?: number
  /** The check after `middleware` and `input`, before the handler runs. */
  authorize?: HandlerAuthorize<I>
  handler(input: I, ctx: HandlerContext<C>): O | Promise<O>
}

/** Calls made in one macrotask reach the handler together; it returns one result per input, in order. */
export interface BatchHandlerOptions<I, O, C = {}, S = unknown> {
  method?: "POST"
  input?: StandardSchemaV1<unknown, I>
  output?: StandardSchemaV1<unknown, S>
  middleware?: readonly FunctionMiddleware<any, any>[]
  batch: true
  route?: undefined
  form?: FormDataOptions
  timeout?: number
  /** The check of each input, before it joins the batch. */
  authorize?: HandlerAuthorize<I>
  handler(inputs: I[], ctx: HandlerContext<C>): O[] | Promise<O[]>
}

type SocketSchema = { message?: StandardSchemaV1; send?: StandardSchemaV1 }
/** What the `message` hook gets: the frame, or with `schema` the JSON `schema.message` gives back. */
type SocketIn<S> = [S] extends [undefined]
  ? string | Uint8Array<ArrayBuffer>
  : S extends { message: StandardSchemaV1<any, infer I> }
    ? I
    : unknown
/** What `peer.send` takes: the frame, or with `schema` any JSON value `schema.send` types. */
type SocketOut<S> = [S] extends [undefined]
  ? WebSocketData
  : S extends { send: StandardSchemaV1<infer O, any> }
    ? O
    : unknown
/** What a client sends: the browser's frame, or `schema.message`'s input. */
type ClientSent<S> = [S] extends [undefined]
  ? RawSent
  : S extends { message: StandardSchemaV1<infer I, any> }
    ? I
    : unknown
/** What a client receives: the browser's frame, or what `peer.send` takes. */
type ClientReceived<S> = [S] extends [undefined] ? RawReceived : SocketOut<S>

/** The input of a check that runs before a body is read: the route's params and query. */
type RouteFields = Record<string, any>

/** A socket on a `route`; the `middleware` runs before the upgrade. */
export interface WebSocketHandlerOptions<S extends SocketSchema | undefined = undefined> {
  route: string
  websocket: WebSocketHooks<SocketIn<S>, SocketOut<S>> &
    Omit<WebSocketOptions<SocketIn<S>, SocketOut<S>>, "schema"> & { schema?: S }
  method?: "GET"
  middleware?: readonly FunctionMiddleware<any, any>[]
  /** The check of the upgrade request; a denial never opens the socket. */
  authorize?: HandlerAuthorize<RouteFields>
  input?: undefined
  output?: undefined
  events?: undefined
  raw?: undefined
  status?: undefined
  cache?: undefined
  prerender?: undefined
  handler?: undefined
}

/** A JSON-RPC 2.0 endpoint on `route`: `POST`, or with `websocket` a socket whose text frames are requests. */
export interface JsonRpcHandlerOptions {
  route: string
  jsonRpc: JsonRpcOptions
  /** `"POST"` without `websocket`; a socket is `"GET"`. */
  method?: "POST" | "GET"
  /** Without `message`: the methods answer each message. */
  websocket?: Omit<WebSocketHooks, "message"> & WebSocketOptions & { message?: undefined }
  /** Runs before the methods' own, on the `POST` or the upgrade. */
  middleware?: readonly FunctionMiddleware<any, any>[]
  /** Seconds before the `POST` answers 504. */
  timeout?: number
  /** The check of the whole endpoint, beside those of the handlers it lists. */
  authorize?: HandlerAuthorize<RouteFields>
  handler?: undefined
  input?: undefined
  output?: undefined
  raw?: undefined
  status?: undefined
  events?: undefined
  cache?: undefined
  prerender?: undefined
  batch?: undefined
}

/**
 * An MCP endpoint on `route`, a `POST` whose tools answer; behind `experimental.mcp`.
 * @experimental experimental.mcp
 */
export interface McpHandlerOptions<P extends Record<string, McpPromptHandler> = Record<string, McpPromptHandler>> {
  route: string
  mcp: McpEndpoint<P>
  method?: "POST"
  /** Runs before any MCP message is read, for the whole endpoint. */
  middleware?: readonly FunctionMiddleware<any, any>[]
  /** Seconds before the `POST` answers 504. */
  timeout?: number
  /** The check of the whole endpoint, beside those of the handlers it lists. */
  authorize?: HandlerAuthorize<RouteFields>
  handler?: undefined
  input?: undefined
  output?: undefined
  raw?: undefined
  status?: undefined
  events?: undefined
  cache?: undefined
  prerender?: undefined
  batch?: undefined
  live?: undefined
  jsonRpc?: undefined
  websocket?: undefined
}

/** A handler whose yields each replace the value every reader of its input sees; `GET`, answered as a stream. */
export interface LiveHandlerOptions<I, Y, C = {}, E extends HandlerErrors = {}> {
  live: true
  method?: "GET"
  input?: StandardSchemaV1<unknown, I>
  middleware?: readonly FunctionMiddleware<any, any>[]
  errors?: E
  /** Seconds to the first value; the stream after it runs on. */
  timeout?: number
  /** The check of each connection and reconnect. */
  authorize?: HandlerAuthorize<I>
  route?: undefined
  raw?: undefined
  websocket?: undefined
  jsonRpc?: undefined
  batch?: undefined
  cache?: undefined
  prerender?: undefined
  output?: undefined
  form?: undefined
  handler(input: I, ctx: HandlerContext<C>): AsyncGenerator<Y, unknown, any>
}

type Intersection<U> = (U extends unknown ? (value: U) => void : never) extends (value: infer I) => void ? I : never
type OutOf<M> = M extends FunctionMiddleware<any, infer Out> ? Out : never
/** The merged `Out` of a middleware list: what `ctx.context` holds. */
export type ContextOf<M extends readonly unknown[]> = [OutOf<M[number]>] extends [never]
  ? {}
  : Intersection<OutOf<M[number]>>

/** What a handler may return beside its `output` schema's type. */
type HandlerReturn<S> = S | ActionFailure<any>
/** The caller gets the handler's return without `output`, else the schema's type and any `fail()`; `O` is awaited. */
type CallResult<O, S> = unknown extends S ? O : S | Extract<O, ActionFailure<any>>

/** What a call takes: the schema's input, or the handler's input when the schema declares none (`unknown`). */
type CallInput<I, In> = unknown extends In ? I : In

/** The type of one event's `data`, read by typegen for `$fetch.stream`; never set at run time. */
type WithEvents<F, Ev> = [Ev] extends [StandardTypedV1]
  ? F & { readonly "~events"?: StandardTypedV1.InferOutput<Ev> }
  : F

/** What the build tells a server function about itself. */
export interface HandlerBuildMeta {
  /** A server-only GET adapter emitted for a handler that cannot read the handler context. */
  bindGet?: (
    handler: (input?: unknown) => unknown,
    read: (event: HamurEvent) => unknown,
    queryOnly: boolean,
  ) => (event: HamurEvent, url: string) => unknown
  id: string
  /** `<file below its root's server/>#<export>` */
  label: string
  url: string
  /** `<root-relative file>#<export>` of a handler with `authorize`, for its errors. */
  source?: string
  /** The `handlerMiddleware` it runs, each door that re-exports it and then its owner's. */
  shared?: () => Promise<unknown>
  /** The page whose `entries` it is, and its name there: only the build calls it. */
  entries?: { name: string; path: string }
}

interface Internals {
  options: HandlerOptions<unknown, unknown, any> | BatchHandlerOptions<unknown, unknown, any>
  meta?: HandlerBuildMeta
  /** Made at the first call, which concurrent ones share; a `handlerMiddleware` list that did not load is tried again. */
  composed?: MaybePromise<ComposedFunction>
}

const internals = new WeakMap<object, Internals>()

/** What the endpoint makes of a handler's throw: the `function:error` hooks, the masking, one report. */
export type FunctionFailure = (event: HamurEvent, raw: unknown, fn: Handler<unknown, unknown>) => Promise<HamurError>

/** A server function; a definition a door re-exports. */
export function defineHandler<
  I = unknown,
  Y = unknown,
  const M extends readonly FunctionMiddleware<any, any>[] = [],
  E extends HandlerErrors = {},
>(options: LiveHandlerOptions<I, Y, ContextOf<M>, E> & { middleware?: M }): LiveHandler<I, Serialized<Y>, E>
export function defineHandler<
  I = unknown,
  O extends HandlerReturn<S> = any,
  const M extends readonly FunctionMiddleware<any, any>[] = [],
  S = unknown,
>(
  options: BatchHandlerOptions<I, O, ContextOf<M>, S> & { middleware?: M },
): Handler<I, FunctionResult<CallResult<Awaited<O>, S>>>
/** @experimental experimental.mcp */
export function defineHandler<P extends Record<string, McpPromptHandler> = {}>(
  options: McpHandlerOptions<P>,
): Handler<void, Response>
export function defineHandler(
  options: JsonRpcHandlerOptions & { websocket: object },
): Handler<void, Response> & { readonly "~websocket"?: { message: RawSent; send: RawReceived } }
export function defineHandler(options: JsonRpcHandlerOptions): Handler<void, Response>
export function defineHandler<S extends SocketSchema | undefined = undefined>(
  options: WebSocketHandlerOptions<S>,
): Handler<void, Response> & { readonly "~websocket"?: { message: ClientSent<S>; send: ClientReceived<S> } }
export function defineHandler<
  I = unknown,
  O extends HandlerReturn<S> = any,
  const M extends readonly FunctionMiddleware<any, any>[] = [],
  R extends string = string,
  Raw extends boolean = false,
  S = unknown,
  In = unknown,
  E extends HandlerErrors = {},
  Ev extends StandardTypedV1 | undefined = undefined,
>(
  options: HandlerOptions<I, O, ContextOf<M>, S, In, E> & { middleware?: M; route?: R; raw?: Raw; events?: Ev },
): RouteChecked<
  R,
  Raw,
  I,
  CallResult<Awaited<O>, S>,
  WithEvents<Handler<CallInput<I, In>, FunctionResult<CallResult<Awaited<O>, S>>, In, CallResult<Awaited<O>, S>, E>, Ev>
>
export function defineHandler(
  definition:
    | HandlerOptions<unknown, unknown, any>
    | BatchHandlerOptions<unknown, unknown, any>
    | WebSocketHandlerOptions<any>
    | JsonRpcHandlerOptions
    | McpHandlerOptions
    | LiveHandlerOptions<unknown, unknown, any>,
): Handler<void, Response> | Handler<unknown, unknown> {
  const options =
    "mcp" in definition && definition.mcp !== undefined
      ? mcpOptions(definition as McpHandlerOptions)
      : "jsonRpc" in definition && definition.jsonRpc !== undefined
        ? rpcOptions(definition as JsonRpcHandlerOptions)
        : "live" in definition && given(definition.live)
          ? liveOptions(definition as LiveHandlerOptions<unknown, unknown, any>)
          : "websocket" in definition && definition.websocket
            ? socketOptions(definition as WebSocketHandlerOptions<any>)
            : (definition as Exclude<
                typeof definition,
                | WebSocketHandlerOptions<any>
                | JsonRpcHandlerOptions
                | McpHandlerOptions
                | LiveHandlerOptions<unknown, unknown, any>
              >)
  const live = "live" in definition && given(definition.live)
  const state: Internals = { options }
  for (const [index, entry] of (options.middleware ?? []).entries()) {
    if (!isFunctionMiddleware(entry))
      throw new DiagnosticError(HAMUR_E2089, {
        entry: `middleware[${index}]`,
        owner: "a server function",
        expected: "defineMiddleware(…)",
      })
  }
  if (options.output && typeof options.output["~standard"]?.validate !== "function")
    throw new DiagnosticError(HAMUR_E2090, { what: "output" })
  if ("cache" in options && options.cache && options.method !== "GET")
    throw new DiagnosticError(HAMUR_E2091, { option: "cache", method: "GET" })
  if ("cache" in options && options.cache) {
    keyAllow(options.cache, "defineHandler cache")
    cacheHooks(options.cache, "defineHandler cache")
  }
  if ("prerender" in options && options.prerender && options.method !== "GET")
    throw new DiagnosticError(HAMUR_E2091, { option: "prerender", method: "GET" })
  if (options.batch && (options.method as string | undefined) === "GET")
    throw new DiagnosticError(HAMUR_E2091, { option: "batch", method: "POST" })
  if ("authorize" in options) {
    checkAuthorizeKey(options.authorize)
    if (("cache" in options && options.cache) || ("prerender" in options && options.prerender))
      throw new DiagnosticError(HAMUR_E2092, {
        option: "authorize",
        others: "cache or prerender",
        reason: "a stored answer is not checked",
      })
  }
  if (options.timeout !== undefined && !isTimeout(options.timeout)) throw new DiagnosticError(HAMUR_E2094, {})
  const { route, status, events, raw, errors } = options as HandlerOptions<unknown, unknown>
  if (errors !== undefined) checkErrors(errors)
  if (raw && "cache" in options && options.cache)
    throw new DiagnosticError(HAMUR_E2092, { option: "raw", others: "cache", reason: "a raw answer is not stored" })
  if (route !== undefined && options.batch)
    throw new DiagnosticError(HAMUR_E2092, { option: "route", others: "batch", reason: "a route answers one call" })
  if (status !== undefined && route === undefined)
    throw new DiagnosticError(HAMUR_E2093, { option: "status", route: "route" })
  if (events !== undefined && route === undefined)
    throw new DiagnosticError(HAMUR_E2093, { option: "events", route: "route" })
  if (events !== undefined && options.output)
    throw new DiagnosticError(HAMUR_E2092, {
      option: "events",
      others: "output",
      reason: "a route has one success body",
    })
  if (status !== undefined && (!Number.isInteger(status) || status < 200 || status > 299))
    throw new DiagnosticError(HAMUR_E2095, {})
  const call = (...args: unknown[]) => (live ? firstValueQuery(() => run(args)) : run(args))
  const run = async (args: unknown[]) => {
    const [input, init] = [args[0], (args[1] as HandlerInit | undefined) ?? {}]
    const event = init.event ?? requestStore()?.event
    if (!event) {
      const label = state.meta?.label ?? "A server function"
      const task = requestStore()?.task
      if (task !== undefined)
        throw new DiagnosticError(HAMUR_E2097, {
          handler: label,
          how: `was called in task ${JSON.stringify(task)}, which runs`,
          fix: "move the shared code into a function both import",
        })
      throw new DiagnosticError(HAMUR_E2097, { handler: label, how: "called on the server", fix: "pass { event }" })
    }
    const key = () => {
      const bound = readKeys.get(init)
      return bound && bound.fn === call && Object.is(bound.input, input) && !transport.reducers.size
        ? bound.key
        : stringify(input, "input")
    }
    if (live) return memoized(event, state.meta?.id ?? call, key(), () => firstValue(input, event))
    if (state.meta && isPrerender(inputOf(event)))
      recordFunctionCall(state.meta.id, input, new URL(event.request.url).pathname)
    if (options.method === "GET") return memoized(event, state.meta?.id ?? call, key(), () => invoke(input, event))
    clearMemo(event)
    try {
      return await invoke(input, event)
    } finally {
      clearMemo(event)
    }
  }
  const invoke = async (input: unknown, event: HamurEvent) => {
    try {
      if (!options.batch)
        return await sharedPrerenderRun(
          event,
          isPrerender(inputOf(event)) ? sharedKey(state, options.method, input) : undefined,
          () => runServerFunction(call as never, input, event),
          () => eventInternals(event).staticGuard,
          () => currentRuns(event).some(({ checks }) => checks),
        )
      const [outcome] = await runBatchFunction(call as never, [input], event)
      if ("error" in outcome!) throw outcome.error
      return outcome!.value
    } catch (raw) {
      throw await shownFailure(raw, event)
    }
  }
  const shownFailure = async (raw: unknown, event: HamurEvent) => {
    if (isRedirect(raw) || isActionFailure(raw)) return raw
    // A nested event can inherit reporting from the request that owns it.
    const failure = eventInternals(event).functionFailure
    const owner = failure ? event : requestStore()?.event
    if (!owner) return raw
    const report = failure ?? eventInternals(owner).functionFailure
    if (!report) return raw
    const shown = await report(owner, raw, call as never)
    thrownBy.set(shown, raw)
    return shown
  }
  /** In process a live handler's generator gives its first value, then its `ctx.signal` aborts and `return()` closes it. */
  const firstValue = async (input: unknown, event: HamurEvent) => {
    let source: AsyncIterable<unknown> | undefined
    let iterator: AsyncIterator<unknown> | undefined
    try {
      source = (await runServerFunction(call as never, input, event)) as AsyncIterable<unknown>
      iterator = source[Symbol.asyncIterator]()
      const step = await iterator.next()
      if (step.done)
        throw createError({
          status: 500,
          message: `${state.meta?.label ?? "A live handler"} ended before its first value`,
        })
      if (isRewrite(step.value)) throw step.value
      return step.value
    } catch (raw) {
      throw await shownFailure(withoutRewrite(raw, state.meta?.label), event)
    } finally {
      if (source) abortCalls(source)
      const opened = iterator
      if (opened)
        void Promise.resolve()
          .then(() => opened.return?.())
          .catch(() => {})
    }
  }
  internals.set(call, state)
  return Object.defineProperties(call, {
    [BRAND]: { value: true },
    id: { get: () => state.meta?.id ?? "", enumerable: true },
    url: { get: () => state.meta?.url ?? "", enumerable: true },
    method: { value: options.method === "GET" ? "GET" : "POST", enumerable: true },
    label: { get: () => state.meta?.label, enumerable: true },
  }) as unknown as Handler<unknown, unknown>
}

function sharedKey(state: Internals, method: string | undefined, input: unknown): string | undefined {
  if (method !== "GET" || !state.meta || state.options.authorize) return undefined
  try {
    return `fn:${state.meta.id}:${functionInputHash(input)}`
  } catch {
    return undefined
  }
}

function checkErrors(errors: unknown): void {
  if (typeof errors !== "object" || errors === null || Array.isArray(errors))
    throw new DiagnosticError(HAMUR_E2096, { subject: "errors", expected: "an object of statuses to Standard Schemas" })
  for (const [key, schema] of Object.entries(errors)) {
    const status = Number(key)
    if (!/^[1-9]\d*$/.test(key) || status < 400 || status > 599)
      throw new DiagnosticError(HAMUR_E2096, {
        subject: `errors key ${JSON.stringify(key)}`,
        expected: "a status from 400 to 599",
      })
    if (typeof (schema as StandardSchemaV1 | undefined)?.["~standard"]?.validate !== "function")
      throw new DiagnosticError(HAMUR_E2090, { what: `errors[${key}]` })
  }
}

/** The value a handler threw, by the masked error its in-process call rejected with. */
const thrownBy = new WeakMap<object, unknown>()
/** The errors an `input` threw for the value it refused. */
const refusedInputs = new WeakSet<object>()

const RPC_ANSWER = {
  option: "jsonRpc",
  others: "handler, input, output, raw, status, events, cache, prerender, batch or live",
  reason: "its methods answer",
}
const RPC_REFUSED = ["handler", "input", "output", "raw", "status", "events", "cache", "prerender", "batch", "live"]
const METHOD_REFUSED = ["route", "raw", "websocket", "batch", "live", "jsonRpc"]
const given = (value: unknown) => value !== undefined && value !== false
const rpcNames = new WeakMap<object, string>()

/** The name a `jsonRpc` or `mcp` route first listed `fn` under, the `function:error` name of a method or tool with no row in the handler table. */
export function jsonRpcMethodName(fn: Handler<unknown, unknown>): string | undefined {
  return rpcNames.get(fn)
}

/** Records the name an endpoint lists `fn` under, unless an earlier one did. */
export function nameListedHandler(fn: Handler<unknown, unknown>, name: string): void {
  if (!rpcNames.has(fn)) rpcNames.set(fn, name)
}

type McpOptions = (options: McpHandlerOptions) => HandlerOptions<unknown, unknown, any>
let mcpEndpoint: McpOptions | undefined

/** `#hamur/mcp` gives `defineHandler` the protocol code; a build without an `mcp` key never imports it. */
export function setMcpEndpoint(make: McpOptions): void {
  mcpEndpoint = make
}

function mcpOptions(options: McpHandlerOptions): HandlerOptions<unknown, unknown, any> {
  if (!mcpEndpoint) throw new DiagnosticError(HAMUR_E1171, {})
  return mcpEndpoint(options)
}

/** A JSON-RPC route is a raw `POST` that answers the calls in its body, or a socket whose `message` answers them. */
function rpcOptions(options: JsonRpcHandlerOptions): HandlerOptions<unknown, unknown, any> {
  const { route, jsonRpc, websocket, method } = options
  const keys = options as unknown as Record<string, unknown>
  if (route === undefined) throw new DiagnosticError(HAMUR_E2093, { option: "jsonRpc", route: "a route" })
  if (RPC_REFUSED.some((key) => given(keys[key]))) throw new DiagnosticError(HAMUR_E2092, RPC_ANSWER)
  if (websocket === undefined && method !== undefined && method !== "POST")
    throw new DiagnosticError(HAMUR_E2091, { option: "jsonRpc", method: "POST" })
  const endpoint = jsonRpcEndpoint(rpcMethods(jsonRpc), rpcBatchSize(jsonRpc), callMethod)
  if (websocket === undefined) {
    return {
      ...options,
      method: "POST",
      handler: (_: unknown, { event }: HandlerContext) => answerJsonRpc(event, endpoint),
    } as unknown as HandlerOptions<unknown, unknown, any>
  }
  if (typeof websocket === "object" && websocket !== null && (websocket as WebSocketHooks).message !== undefined)
    throw new DiagnosticError(HAMUR_E2092, {
      option: "websocket message",
      others: "jsonRpc",
      reason: "the methods answer each message",
    })
  checkSocket(websocket)
  return socketOptions({
    ...options,
    websocket: jsonRpcSocket(websocket, endpoint),
  } as unknown as WebSocketHandlerOptions<any>)
}

function rpcMethods(jsonRpc: JsonRpcOptions): Map<string, Handler<unknown, unknown>> {
  const methods = (jsonRpc as JsonRpcOptions | null)?.methods
  if (
    typeof jsonRpc !== "object" ||
    jsonRpc === null ||
    typeof methods !== "object" ||
    methods === null ||
    Array.isArray(methods)
  )
    throw new DiagnosticError(HAMUR_E2098, { subject: "methods", kind: "an object of handlers" })
  const found = new Map<string, Handler<unknown, unknown>>()
  for (const [name, fn] of Object.entries(methods)) {
    const state = typeof fn === "function" ? internals.get(fn) : undefined
    if (!state) throw new DiagnosticError(HAMUR_E2098, { subject: `method ${JSON.stringify(name)}`, kind: "a handler" })
    const own = state.options as unknown as Record<string, unknown>
    if (METHOD_REFUSED.some((key) => given(own[key])))
      throw new DiagnosticError(HAMUR_E2092, {
        option: `jsonRpc method ${JSON.stringify(name)}`,
        others: "route, raw, websocket, batch, live or jsonRpc",
        reason: "a method answers a call by its name",
      })
    found.set(name, fn as Handler<unknown, unknown>)
    nameListedHandler(fn as Handler<unknown, unknown>, name)
  }
  return found
}

function rpcBatchSize({ maxBatchSize }: JsonRpcOptions): number {
  if (maxBatchSize === undefined) return MAX_BATCH_SIZE
  if (!Number.isSafeInteger(maxBatchSize) || maxBatchSize < 1)
    throw new DiagnosticError(HAMUR_E2099, {
      value: typeof maxBatchSize === "string" ? JSON.stringify(maxBatchSize) : String(maxBatchSize),
    })
  return maxBatchSize
}

/** What an in-process call of a listed handler ended with: its value, or what it threw (`raw`), the masked error it rejected with (`shown`) and whether its `input` refused the value. */
export type InProcessOutcome = { value: unknown } | { raw: unknown; shown: unknown; refusedInput: boolean }

/** What a handler threw in process, behind the masked error its call rejected with. */
export const thrownBehind = (error: unknown): unknown =>
  typeof error === "object" && error !== null && thrownBy.has(error) ? thrownBy.get(error) : error

/** A method or tool runs as its in-process call; a throw the request's failure did not report (the cloudflare socket object has none) is reported here. */
export async function callInProcess(
  fn: Handler<unknown, unknown>,
  input: unknown,
  event: HamurEvent,
): Promise<InProcessOutcome> {
  try {
    const entries = entriesHandlerOf(fn)
    if (entries) throw new DiagnosticError(HAMUR_E3085, entries)
    return { value: await (fn as (input: unknown, init: HandlerInit) => Promise<unknown>)(input, { event }) }
  } catch (thrown) {
    const reported = typeof thrown === "object" && thrown !== null && thrownBy.has(thrown)
    const raw = reported ? thrownBy.get(thrown as object) : thrown
    if (!reported && !isRedirect(raw) && !isActionFailure(raw)) await reportError(event, raw, "function")
    return { raw, shown: thrown, refusedInput: typeof raw === "object" && raw !== null && refusedInputs.has(raw) }
  }
}

async function callMethod(fn: Handler<unknown, unknown>, params: unknown, event: HamurEvent): Promise<JsonRpcOutcome> {
  const outcome = await callInProcess(fn, params, event)
  if ("value" in outcome)
    return isActionFailure(outcome.value)
      ? { error: methodError(outcome.value, outcome.value, false) }
      : { result: outcome.value }
  return { error: methodError(outcome.raw, outcome.shown, outcome.refusedInput) }
}

const LIVE_REFUSED = ["route", "raw", "websocket", "jsonRpc", "batch", "cache", "prerender", "output", "form"]

/** A live handler is a `GET` whose async generator answers its own stream. */
function liveOptions(options: LiveHandlerOptions<unknown, unknown, any>): HandlerOptions<unknown, unknown, any> {
  if (Object.prototype.toString.call(options.handler) !== "[object AsyncGeneratorFunction]")
    throw new DiagnosticError(HAMUR_E2100, {})
  if (options.method !== undefined && options.method !== "GET")
    throw new DiagnosticError(HAMUR_E2091, { option: "live", method: "GET" })
  const keys = options as unknown as Record<string, unknown>
  if (LIVE_REFUSED.some((key) => given(keys[key])))
    throw new DiagnosticError(HAMUR_E2092, {
      option: "live",
      others: "route, raw, websocket, jsonRpc, batch, cache, prerender, output or form",
      reason: "a live handler answers its own stream",
    })
  return { ...options, method: "GET" } as unknown as HandlerOptions<unknown, unknown, any>
}

const SOCKET_ANSWER = {
  option: "websocket",
  others: "input, output, events, raw or status",
  reason: "a socket has hooks, not an answer",
}

/** A socket is a route whose handler is the upgrade, so `middleware` and `handlerMiddleware` gate it like any handler. */
function socketOptions(options: WebSocketHandlerOptions<any>): HandlerOptions<unknown, unknown, any> {
  const { route, websocket, method, input, output, events, raw, status, handler } = options as HandlerOptions<
    unknown,
    unknown,
    any
  > & { websocket: WebSocketHooks & WebSocketOptions }
  if (route === undefined) throw new DiagnosticError(HAMUR_E2093, { option: "websocket", route: "a route" })
  if (input || output || events || raw || status !== undefined) throw new DiagnosticError(HAMUR_E2092, SOCKET_ANSWER)
  if (handler)
    throw new DiagnosticError(HAMUR_E2092, {
      option: "websocket",
      others: "handler",
      reason: "a socket has hooks, not an answer",
    })
  if (method !== undefined && method !== "GET")
    throw new DiagnosticError(HAMUR_E2091, { option: "websocket", method: "GET" })
  const rule = checkSocket(websocket)
  return {
    ...options,
    method: "GET",
    handler: async (_: unknown, { event }: HandlerContext) =>
      upgradeSocket(event, websocket, rule, (await import("../server/socket-peers.ts")).socketHandlers),
  } as unknown as HandlerOptions<unknown, unknown, any>
}

/** The options a server function was defined with and what the build named it. */
export function functionInternals(fn: Handler<unknown, unknown>): Readonly<Internals> {
  return internals.get(fn)!
}

export function isServerFunction(value: unknown): value is Handler<unknown, unknown> {
  return typeof value === "function" && (value as unknown as Record<symbol, unknown>)[BRAND] === true
}

/** Called by the server build of a server function file for each export. */
export function nameServerFunction(fn: unknown, meta: HandlerBuildMeta): void {
  const state = typeof fn === "function" ? internals.get(fn) : undefined
  if (!state && isServerFunction(fn) && !lazyLoads.has(fn)) throw new DiagnosticError(HAMUR_E2491, { name: meta.label })
  if (!state) return
  state.meta = meta
  state.composed = undefined
}

const lazyLoads = new WeakMap<object, () => Promise<unknown>>()
const lazyEntries = new WeakMap<object, { name: string; path: string }>()

/** The page whose `entries` name `fn`, a definition or a door's lazy reference: nothing that answers a request may run it. */
export const entriesHandlerOf = (fn: object): { name: string; path: string } | undefined =>
  internals.get(fn)?.meta?.entries ?? lazyEntries.get(fn)

/** The definition behind a door's lazy reference, loaded; any other function as it is. */
export async function loadedFunction(fn: Handler<unknown, unknown>): Promise<Handler<unknown, unknown>> {
  const load = lazyLoads.get(fn)
  return load ? ((await load()) as Handler<unknown, unknown>) : fn
}

/** What `#server` is on the server: callable like the handler and carrying what `Form` reads, with the definition loaded at the first call. */
export function lazyFunction(
  meta: Omit<HandlerBuildMeta, "shared"> & {
    method: HandlerCallMethod
    closed?: true
    live?: true
    /** The page whose `entries` it is, and its name there. */
    entries?: { name: string; path: string }
  },
  load: () => Promise<unknown>,
): Handler<unknown, unknown> {
  const run = async (...args: unknown[]) => ((await load()) as (...rest: unknown[]) => unknown)(...args)
  const call = meta.live ? (...args: unknown[]) => firstValueQuery(() => run(...args)) : run
  lazyLoads.set(call, load)
  const { entries } = meta
  if (entries) lazyEntries.set(call, entries)
  return Object.defineProperties(call, {
    [BRAND]: { value: true },
    id: {
      get() {
        if (entries) throw new DiagnosticError(HAMUR_E3085, entries)
        return meta.id
      },
      enumerable: true,
    },
    url: {
      get() {
        if (entries) throw new DiagnosticError(HAMUR_E3085, entries)
        if (meta.closed) throw new DiagnosticError(HAMUR_E2101, { handler: meta.label })
        return meta.url
      },
      enumerable: true,
    },
    method: { value: meta.method, enumerable: true },
    label: { value: meta.label, enumerable: true },
  }) as unknown as Handler<unknown, unknown>
}

/** The `handlerMiddleware` list of `meta.shared`, checked. */
async function sharedList(meta: HandlerBuildMeta | undefined): Promise<readonly FunctionMiddleware<any, any>[]> {
  if (!meta?.shared) return []
  const value = await meta.shared()
  if (!Array.isArray(value) || !value.every(isFunctionMiddleware))
    throw new DiagnosticError(HAMUR_E2089, {
      entry: "handlerMiddleware",
      owner: "defineServer",
      expected: "a list of defineMiddleware(…)",
    })
  return value
}

const pathKey = (segment: PropertyKey | StandardSchemaV1.PathSegment) =>
  String(typeof segment === "object" ? segment.key : segment)

/** Whether a middleware of `fn`, its `handlerMiddleware` included, identifies the caller of every request. */
export async function runsPerCaller(fn: Handler<unknown, unknown>): Promise<boolean> {
  return (await composedFunction(internals.get(fn)!)).perCaller
}

/** A `Response`, `Blob`, stream or redirect carries its own answer, and a rewrite is refused with its own error; a refusal is the server's bug, so it is a plain error the masking hides. */
function checkedOutput(value: unknown, schema: StandardSchemaV1, label: string): MaybePromise<unknown> {
  if (
    value instanceof Response ||
    value instanceof Blob ||
    isStreamResult(value) ||
    isRedirect(value) ||
    isRewrite(value) ||
    isActionFailure(value)
  )
    return value
  return whenReady(schema["~standard"].validate(value), (result) => {
    if (!result.issues) {
      const checked = result.value
      return pending(checked) ?? checked
    }
    const [issue] = result.issues
    throw new DiagnosticError(HAMUR_E2102, {
      handler: label,
      issue: String(issue?.message),
      path: issue?.path?.map(pathKey).join(".") || "the root",
    })
  })
}

/** The input a form post's refusal carries: the `{ issues, values }`. */
function formFailure(error: unknown, values: Record<string, unknown>): unknown {
  if (!isHamurError(error) || error.status !== 400) return error
  const issues = (error.data as { issues?: readonly StandardSchemaV1.Issue[] } | undefined)?.issues
  if (!issues && !error.cause) return error
  return createError({
    status: 400,
    message: error.message,
    data: {
      issues: issues
        ? issues.map(({ path, message }) => ({ path: issuePath(path), message }))
        : [{ path: [], message: error.message }],
      values,
    },
  })
}

/** A route's refused input lists the source of each issue. */
function routeFailure(error: unknown, sent: SourcedInput): unknown {
  const issues = isHamurError(error)
    ? (error.data as { issues?: readonly StandardSchemaV1.Issue[] } | undefined)?.issues
    : undefined
  if (!issues) return error
  const { source } = sent
  const sourced = ({ path, message }: StandardSchemaV1.Issue) => {
    const at = issuePath(path)
    return { in: source(at[0]), path: at, message }
  }
  return createError({ status: 400, message: (error as HamurError).message, data: { issues: issues.map(sourced) } })
}

/**
 * The server parts of `handlerMiddleware`, then of the function's `middleware`, around the
 * validation and the handler. `clientContext` is the decoded `x-hamur-context` of a call through the endpoint; `values`
 * are the posted fields of a form; `sent` says where a route's input key came from.
 */
export async function runServerFunction(...call: Parameters<typeof serverFunctionValue>): Promise<unknown> {
  return serverFunctionValue(...call)
}

/** `runServerFunction` that gives a value which is ready as it is, with no promise around it, and throws at once what a handler threw at once. */
export function serverFunctionValue(
  fn: Handler<unknown, unknown>,
  input: unknown,
  event: HamurEvent,
  clientContext: Record<string, unknown> = {},
  values?: Record<string, unknown>,
  sent?: SourcedInput,
): MaybePromise<unknown> {
  const state = internals.get(fn)!
  const composed = composedFunction(state)
  return composed instanceof Promise
    ? composed.then((ready) => new HandlerCall(state, ready, input, event, clientContext, values, sent).start())
    : new HandlerCall(state, composed, input, event, clientContext, values, sent).start()
}

/** One call of a handler, through its composed function. */
class HandlerCall implements FunctionCall {
  readonly input: unknown
  readonly event: HamurEvent
  readonly deadline: Deadline | undefined
  readonly values: Record<string, unknown> | undefined
  readonly sent: SourcedInput | undefined
  readonly #state: Internals
  readonly #composed: ComposedFunction
  readonly #clientContext: Record<string, unknown>
  readonly #signal: CallSignal

  constructor(
    state: Internals,
    composed: ComposedFunction,
    input: unknown,
    event: HamurEvent,
    clientContext: Record<string, unknown>,
    values: Record<string, unknown> | undefined,
    sent: SourcedInput | undefined,
  ) {
    this.input = input
    this.event = event
    this.deadline = deadlineAhead(event)
    this.values = values
    this.sent = sent
    this.#state = state
    this.#composed = composed
    this.#clientContext = clientContext
    this.#signal = new CallSignal(state.meta?.label)
  }

  start(): MaybePromise<unknown> {
    const result = this.#composed.run(this, {})
    return result instanceof Promise ? result.then((value) => this.#ended(value)) : this.#ended(result)
  }

  handle(value: unknown, context: Record<string, unknown>): MaybePromise<unknown> {
    const handler = this.#state.options.handler as (input: unknown, ctx: HandlerContext<any>) => unknown
    this.#signal.start(this.event)
    const returned = handler(value, handlerContext(this.event, this.#signal, context, this.#clientContext))
    return whenReady(returned, (late) => this.#output(late))
  }

  #output(returned: unknown): unknown {
    const value = identityStream(returned)
    return this.#composed.output ? this.#composed.output(value) : value
  }

  #ended(result: unknown): unknown {
    if (isStreamResult(result)) streamCalls.set(result, [...(streamCalls.get(result) ?? []), this.#signal])
    return result
  }
}

/** The `ctx.signal` of one call, made at its first read: the signal of the request the handler starts with, joined with `abort()`. */
class CallSignal {
  readonly handler: string | undefined
  #owner: { readonly signal: AbortSignal } | undefined = undefined
  #left: AbortController | undefined = undefined
  #aborted = false
  #joined: AbortSignal | undefined = undefined

  constructor(handler: string | undefined) {
    this.handler = handler
  }

  start(event: HamurEvent): void {
    this.#owner = signalOwner(event)
    if (this.#aborted) this.#joined = this.#join(this.#owner)
  }

  get value(): AbortSignal {
    return (this.#joined ??= this.#join(this.#owner!))
  }

  set value(own: AbortSignal) {
    this.#joined = own
  }

  /** Without a read before it the signal is joined now, so a request aborted later does not take over the reason; a middleware may return a stream before the handler starts, whose signal is then joined at `start`. */
  abort(): void {
    this.#aborted = true
    if (this.#left) this.#left.abort()
    else if (this.#owner) this.#joined ??= this.#join(this.#owner)
  }

  #join({ signal }: { readonly signal: AbortSignal }): AbortSignal {
    return AbortSignal.any([signal, this.#aborted ? AbortSignal.abort() : (this.#left = new AbortController()).signal])
  }
}

/** What aborts the `ctx.signal` of the calls that returned a stream, aborted when the client reading that stream goes and when a live handler's ends; a handler that returns another's stream adds its own. */
const streamCalls = new WeakMap<object, CallSignal[]>()

/** `return()` never enters a `subscribe` that its generator has not read yet, so only the signal closes it. */
export function abortCalls(source: object): void {
  streamCalls.get(source)?.forEach((call) => call.abort())
}

/** `wrapper` answers in place of the stream `source`, so a client that leaves it aborts the calls of `source`. */
export function wrapsStream<T extends object>(wrapper: T, source: object): T {
  const calls = streamCalls.get(source)
  if (calls) streamCalls.set(wrapper, calls)
  return wrapper
}

/** A stream runs after the middleware of its call returned, so it keeps the identity that call had. */
export function identityStream(value: unknown): unknown {
  const identity = requestStore()?.identity
  if (!identity || !isStreamResult(value)) return value
  const within = <R>(fn: () => R) => inIdentity(identity, fn)
  if (value instanceof ReadableStream) {
    const reader = value.getReader()
    const body = new ReadableStream<unknown>(
      {
        async pull(controller) {
          const step = await within(() => reader.read())
          if (step.done) controller.close()
          else controller.enqueue(step.value)
        },
        cancel: (reason) => within(() => reader.cancel(reason)),
      },
      { highWaterMark: 0 },
    )
    return wrapsStream(body, value)
  }
  const source: AsyncIterable<unknown> = {
    [Symbol.asyncIterator]() {
      const iterator = within(() => value[Symbol.asyncIterator]())
      return {
        next: () => within(() => iterator.next()),
        return: (last?: unknown) =>
          within(() => iterator.return?.(last) ?? Promise.resolve({ done: true as const, value: last })),
      }
    },
  }
  return wrapsStream(source, value)
}

/** The validation of an `input`, its 400 kept so a JSON-RPC call can answer `-32602`. */
function refusedInput(error: unknown): never {
  if (isHamurError(error) && error.status === 400) refusedInputs.add(error)
  throw error
}

/** What one call brings to the composed function: `values` are the posted fields of a form, `sent` says where a route's input key came from, `handle` gets the checked input. */
interface FunctionCall {
  input: unknown
  event: HamurEvent
  deadline: Deadline | undefined
  values?: Record<string, unknown> | undefined
  sent?: SourcedInput | undefined
  handle(input: unknown, context: Record<string, unknown>): MaybePromise<unknown>
}

type FunctionStep = (call: FunctionCall, context: Record<string, unknown>) => MaybePromise<unknown>

/** A definition made ready to be called, whatever the call came by. */
interface ComposedFunction {
  /** The server parts of the middleware around the check of `input`, `authorize` and the call's `handle`. */
  run: FunctionStep
  /** The value a handler returned as it leaves. */
  output: ((value: unknown) => unknown) | undefined
  perCaller: boolean
}

function composedFunction(state: Internals): MaybePromise<ComposedFunction> {
  if (state.composed) return state.composed
  const composing = composeFunction(state).then(
    (composed) => {
      if (state.composed === composing) state.composed = composed
      return composed
    },
    (error) => {
      state.composed = undefined
      throw error
    },
  )
  return (state.composed = composing)
}

async function composeFunction({ options, meta }: Internals): Promise<ComposedFunction> {
  const parts = [...(await sharedList(meta)), ...(options.middleware ?? [])].flatMap((middleware) =>
    middleware.server ? [{ given: middleware.server, part: middleware.server.bind(middleware) }] : [],
  )
  const { output } = options
  const label = meta?.label ?? "A server function"
  return {
    run: parts.reduceRight<FunctionStep>(
      (rest, { part }, index) => {
        const step = middlewareStep(part, rest, label)
        // Bound the synchronous stack even for a generated list of thousands of calls to next().
        return index > 0 && index % 64 === 0
          ? (call, context) => Promise.resolve().then(() => step(call, context))
          : step
      },
      refusingStep(checkedStep(options, meta?.source ?? label), label),
    ),
    output: output ? (value) => checkedOutput(value, output, label) : undefined,
    perCaller: parts.some(({ given }) => isPerCaller(given)),
  }
}

/** Each step refuses a rewrite before the middleware around it sees it, which could answer with it inside its own value. */
function refusingStep(step: FunctionStep, label: string): FunctionStep {
  const refused = (raw: unknown): never => {
    throw withoutRewrite(raw, label)
  }
  const passed = (value: unknown): unknown => (isRewrite(value) ? refused(value) : value)
  return (call, context) => {
    let result: MaybePromise<unknown>
    try {
      result = step(call, context)
    } catch (error) {
      return refused(error)
    }
    return result instanceof Promise ? result.then(passed, refused) : passed(result)
  }
}

function middlewareStep(part: ServerStep<any, any>, rest: FunctionStep, label: string): FunctionStep {
  return (call, context) => {
    let called: Promise<unknown> | undefined
    let started = false
    let ended = false
    let expired = false
    const next = (more: { context?: Record<string, unknown> } = {}) => {
      if (ended) return refuseLate(call.event, "next() was called", MIDDLEWARE_ENDED)
      if (started) throw new DiagnosticError(HAMUR_E2103, {})
      if (call.deadline?.passed) {
        started = expired = true
        return (called = refuseLate(call.event, "next() was called", DEADLINE_PASSED))
      }
      const given = more.context ? { ...context, ...more.context } : context
      started = true
      return (called = nextPromise(eventInternals(call.event), () => rest(call, given)))
    }
    return attempt(
      () => part({ input: call.input, context, event: call.event, next }),
      (value) => {
        ended = true
        if (expired) throw call.deadline!.error
        if (isRewrite(value)) throw withoutRewrite(value, label)
        if (value !== undefined) return value
        if (called) return called
        // Falling through a synchronous middleware used to await its return before starting the next step.
        return eventInternals(call.event).insideNext
          ? Promise.resolve().then(() => rest(call, context))
          : rest(call, context)
      },
      (error) => {
        ended = true
        throw withoutRewrite(error, label)
      },
    )
  }
}

const MIDDLEWARE_ENDED = "its middleware had returned or thrown"
const DEADLINE_PASSED = "the timeout of its request had passed"

/** For what a call still does after it was answered. Nothing may await it any more, so a throw or a rejection could end the process: it is reported and gives `undefined`. */
function refuseLate(event: HamurEvent, step: string, when: string): Promise<undefined> {
  void reportError(event, new DiagnosticError(HAMUR_E2488, { step, when }), "function", { handled: false })
  return Promise.resolve(undefined)
}

/** The deadline that may pass while a call runs; one that passed before it, as for a call an `after()` makes, does not end it. */
function deadlineAhead(event: HamurEvent): Deadline | undefined {
  const { deadline } = eventInternals(event)
  return deadline?.passed ? undefined : deadline
}

function checkedStep({ input, authorize }: Internals["options"], label: string): FunctionStep {
  if (!input && !authorize) return (call, context) => handled(call, call.input, context)
  return (call, context) => {
    const checked = (value: unknown) =>
      authorize
        ? authorizeHandler(call.event, authorize, value, label).then(() => handled(call, value, context))
        : handled(call, value, context)
    if (!input) return checked(call.input)
    return attempt(
      () => validateValue(call.input, input, call.event),
      // A caller returning next() runs its finally after validation and before the handler.
      (value) => (eventInternals(call.event).insideNext ? Promise.resolve(value).then(checked) : checked(value)),
      (error) =>
        refusedInput(
          call.values ? formFailure(error, call.values) : call.sent ? routeFailure(error, call.sent) : error,
        ),
    )
  }
}

function handled(call: FunctionCall, value: unknown, context: Record<string, unknown>): MaybePromise<unknown> {
  if (call.deadline?.passed) {
    void refuseLate(call.event, "The check of the input ended", DEADLINE_PASSED)
    throw call.deadline.error
  }
  return call.handle(value, context)
}

/** The `ctx` of a handler. */
function handlerContext(
  event: HamurEvent,
  signal: CallSignal,
  context: Record<string, unknown>,
  clientContext: Record<string, unknown>,
): HandlerContext<any> {
  return {
    event,
    get signal() {
      return signal.value
    },
    set signal(own) {
      signal.value = own
    },
    context,
    clientContext,
  }
}

export type BatchOutcome = { value: unknown } | { error: unknown }

/**
 * Each input runs its own middleware chain and validation; the inputs that reach the end go to the handler
 * in one call, once every chain has reached it or ended. A chain that ends early or throws answers only its own call, and
 * what it still runs does not join the batch.
 * The handler's `context` is the one of the first input that reached it.
 */
export async function runBatchFunction(
  fn: Handler<unknown, unknown>,
  inputs: unknown[],
  event: HamurEvent,
  clientContext: Record<string, unknown> = {},
  values?: Record<string, unknown>,
): Promise<BatchOutcome[]> {
  const state = internals.get(fn)!
  const { options, meta } = state
  const handler = options.handler as (inputs: unknown[], ctx: HandlerContext<any>) => unknown
  const { run, output } = await composedFunction(state)
  const arrived: Array<{
    index: number
    value: unknown
    context: Record<string, unknown>
    answer: typeof handler
    resolve(value: unknown): void
    reject(error: unknown): void
  }> = []
  const deadline = deadlineAhead(event)
  let waiting = inputs.length
  const callHandler = async () => {
    if (!arrived.length) return
    const signal = new CallSignal(meta?.label)
    signal.start(event)
    arrived.sort((a, b) => a.index - b.index)
    try {
      if (deadline?.passed) {
        void refuseLate(event, "The last input of a batch was ready", DEADLINE_PASSED)
        throw deadline.error
      }
      const results = await arrived[0]!.answer(
        arrived.map((entry) => entry.value),
        handlerContext(event, signal, arrived[0]!.context, clientContext),
      )
      if (!Array.isArray(results) || results.length !== arrived.length) {
        throw new DiagnosticError(HAMUR_E2104, {
          handler: meta?.label ?? "(unnamed)",
          count: Array.isArray(results) ? results.length : "no",
          inputs: arrived.length,
        })
      }
      arrived.forEach((entry, at) => entry.resolve(results[at]))
    } catch (raw) {
      const error = withoutRewrite(raw, meta?.label)
      for (const entry of arrived) entry.reject(error)
    }
  }
  return Promise.all(
    inputs.map(async (input, index): Promise<BatchOutcome> => {
      let settled = false
      const settle = () => {
        if (settled) return
        settled = true
        if (--waiting === 0) void callHandler()
      }
      try {
        const handle = (value: unknown, context: Record<string, unknown>) => {
          if (settled) return refuseLate(event, "The check of the input ended", MIDDLEWARE_ENDED)
          const result = new Promise((resolve, reject) =>
            arrived.push({ index, value, context, answer: keepIdentity(handler), resolve, reject }),
          )
          settle()
          return output ? result.then(output) : result
        }
        return { value: await run({ input, event, deadline, values, handle }, {}) }
      } catch (error) {
        return { error }
      } finally {
        settle()
      }
    }),
  )
}

/** The `x-hamur-context` header of a call; 400 when it is not base64url of a serialized object of at most 4096 bytes. */
export function readClientContext(event: HamurEvent): Record<string, unknown> {
  const header = inputOf(event).headers.get(CONTEXT_HEADER)
  if (header === null) return {}
  const value = decodeSendContext(header)
  if (!value) throw createError({ status: 400, message: "Invalid function context" })
  return value
}

/** Which handler the request calls, from its URL and the id table; `undefined` for any other request. */
export function getCallContext(
  event: HamurEvent,
): { name: string; calledFrom: "fetch" | "form" | "route" } | undefined {
  return eventInternals(event).actionCall?.()
}

/** One row of the build's id table (`#hamur/server-handlers`). */
export interface ServerFunctionEntry {
  name: string
  label: string
  method: HandlerCallMethod
  load(): Promise<unknown>
}

const PART = /^f(\d{1,4})(?:\.([\s\S]*))?$/

/** A promise as the whole input is refused: the async reader would adopt it, and its rejection would answer for the call. */
function decoded<T>(read: () => T): T {
  let value: T
  try {
    value = read()
  } catch (cause) {
    if (isHamurError(cause)) throw cause
    throw createError({ status: 400, message: "Invalid function input", cause })
  }
  if (value instanceof Promise) throw createError({ status: 400, message: "Invalid function input" })
  return value
}

/** The parts `f<index>` of a multipart call: a `File`, or a `FormData` sent as `f<index>.<name>` parts. `dropped` are the parts an `onFile` kept: `undefined`, not a missing part. */
function filesOf(form: FormData, dropped: readonly string[]): unknown[] {
  const files: unknown[] = []
  for (const name of dropped) {
    const found = PART.exec(name)
    if (found && found[2] === undefined) files[Number(found[1])] = undefined
    else if (found) files[Number(found[1])] ??= new FormData()
  }
  for (const [name, value] of form) {
    const found = PART.exec(name)
    if (!found) continue
    const index = Number(found[1])
    if (found[2] === undefined) files[index] = value
    else {
      const entries = files[index] instanceof FormData ? (files[index] as FormData) : (files[index] = new FormData())
      entries.append(found[2], value)
    }
  }
  return files
}

const mediaType = (request: Request) => (request.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase()

/** The body types of a form post. */
export const FORM_TYPES = ["application/x-www-form-urlencoded", "multipart/form-data"]

/** The body types of a call at the endpoint: a stub sends JSON or multipart, never a urlencoded form. */
const CALL_TYPES = ["application/json", "multipart/form-data"]

/** A POST without one of `types` answers 415 with `accept-post`. */
export function assertBodyType(event: HamurEvent, types: string[]): void {
  if (types.includes(mediaType(event.request))) return
  event.response.headers.set("accept-post", types.join(", "))
  throw createError({ status: 415 })
}

/** `form` over the limit of a form body; a file may be as large as the body it sits in. */
function formLimits(maxBodySize: number, form: FormDataOptions | undefined): FormDataOptions {
  const body = form?.maxBodySize ?? maxBodySize
  return { ...form, maxBodySize: body, maxFileSize: form?.maxFileSize ?? body }
}

/** The body of `POST <page>?_fn=<id>`, a form only: the handler's input and the `values`. */
export async function readFormInput(
  event: HamurEvent,
  maxBodySize: number,
  form: FormDataOptions | undefined,
): Promise<{ input: unknown; values: Record<string, unknown> }> {
  const fields = await readMultipart(event, formLimits(maxBodySize, form))
  return { input: formToObject(fields), values: formValues(fields) }
}

/** The 415 rule, the body limit and the input codec. */
export async function readFunctionInput(
  event: HamurEvent,
  maxBodySize: number,
  options?: FormDataOptions,
): Promise<unknown> {
  const { request } = event
  if (request.method !== "POST") {
    const text = new URL(request.url).searchParams.get("input")
    return text === null ? undefined : decoded(() => parse(text, undefined, BOUNDED_INPUT_TYPES))
  }
  assertBodyType(event, CALL_TYPES)
  if (mediaType(request) === "application/json") {
    const raw = await readBodyBytes(event, { maxBodySize })
    return raw ? decoded(() => parse(new TextDecoder().decode(raw), undefined, BOUNDED_INPUT_TYPES)) : undefined
  }
  const dropped: string[] = []
  const limits = formLimits(maxBodySize, options)
  const onFile = options?.onFile
  if (onFile) {
    limits.onFile = async (file) => {
      const value = await onFile(file)
      if (value === undefined) dropped.push(file.field)
      return value
    }
  }
  const form = await readMultipart(event, limits)
  if (request.headers.get("x-hamur-input") === "form-data") return form
  const text = form.get("input")
  if (typeof text !== "string") throw createError({ status: 400, message: "Invalid function input" })
  return decoded(() => parse(text, filesOf(form, dropped), BOUNDED_INPUT_TYPES))
}

/** What a handler returns that answers as `text/event-stream`. */
export function isStreamResult(value: unknown): value is ReadableStream<unknown> | AsyncIterable<unknown> {
  if (value instanceof ReadableStream) return true
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as AsyncIterable<unknown>)[Symbol.asyncIterator] === "function"
  )
}

export interface StreamAnswerOptions {
  /** The error the caller sees for a throw mid-stream; it reports the original. */
  fail(error: unknown): Promise<HamurError>
  /** The text of a chunk or the error event; the wire codec without it. */
  encode?(value: unknown, root: "chunk" | "error"): string
}

/**
 * One `data: <stringify(chunk)>` event per chunk, then `event: end`; a throw sends `event: error` with the
 * error `fail` gives and closes. The source is pulled only while the body wants more; a client that goes away cancels
 * the reader or calls the iterator's `return()`.
 */
export function streamAnswer(
  event: HamurEvent,
  source: ReadableStream<unknown> | AsyncIterable<unknown>,
  options: StreamAnswerOptions,
): Response {
  const encode = options.encode ?? stringify
  const handler = streamCalls.get(source)?.[0]?.handler
  /** A throw while writing the error itself (a tainted value in its data) sends the error made from that throw. */
  const errorEvent = async (raw: unknown, last = false): Promise<string> => {
    try {
      return encode(await options.fail(raw), "error")
    } catch (again) {
      return last ? encode(createError({ status: 500 }), "error") : errorEvent(again, true)
    }
  }
  return pumpEventStream(event, () => source, {
    message: (value) => {
      if (isRewrite(value)) throw value
      return { data: encode(value, "chunk") }
    },
    fail: (raw) => errorEvent(withoutRewrite(raw, handler)),
    onGone: () => abortCalls(source),
  })
}

const UNSAFE = /['()*]/g

/** A returned `File` or `Blob` as its bytes; a `File` names itself in `content-disposition`. */
export function fileAnswer(file: Blob, status: number, init: Headers | undefined): Response {
  const headers = new Headers(init)
  headers.set("content-type", file.type || "application/octet-stream")
  if (file instanceof File)
    headers.set(
      "content-disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(UNSAFE, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)}`,
    )
  headers.set("x-hamur-fn", "file")
  return new Response(file, { status, headers })
}
