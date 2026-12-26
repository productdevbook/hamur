import type { RequestInput } from "../../shared/request-input.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import type { AppHooks } from "../../app/hooks.ts"
import type { ErrorPhase, ErrorReporter } from "../../server/error-context.ts"
import { hookResults, type Hooks } from "../../hooks/index.ts"
import { createError, isHamurError, type HamurError } from "../../app/error.ts"
import { withoutRewrite } from "../../app/handler-rewrite.ts"
import { isRedirect, isRewrite, answerFlags, type HamurRedirect } from "../../app/redirect.ts"
import { withEvent } from "../../server/context.ts"
import { taintCheck } from "../../server/taint.ts"
import { inputOf, eventInternals, reportError, heldHeaders, markHeaders, type HamurEvent } from "../../server/event.ts"
import { inSpan, markStreamBody, type TraceState } from "../../server/telemetry/trace.ts"
import { addServerTiming } from "../../server/telemetry/server-timing.ts"
import { ask } from "../../server/answer-mask.ts"
import { cacheHooks, keyAllow, variantKey } from "../../server/cache-key.ts"
import {
  markNoStore,
  bodyETag,
  cacheable,
  markCacheBypass,
  notModifiedResponse,
  statusHeaderName,
  withCacheStatus,
  validatorsMatch,
  withValidators,
  appPath,
  cacheFork,
  pendingCacheWrites,
  createCache,
  setAnswerTags,
  SKIPPED,
  type CacheFill,
  type CacheStatus,
  type CacheLife,
} from "../../server/cache.ts"
import { implicitTags } from "../../server/cache-tag.ts"
import { noteCacheState } from "../../server/fetch-log.ts"
import { skipsCaches } from "../../server/draft.ts"
import { isHtmlString } from "../../server/html.ts"
import {
  answerHeaders,
  eventHandler,
  HTML_TYPE,
  holdBody,
  markBufferedBody,
  markJsonText,
  markReadyBody,
  markSerializedJson,
  NULL_BODY_STATUS,
  toResponse,
  withWrittenHeaders,
  type EventHandler,
} from "../../server/handler.ts"
import { armDeadline, clearDeadline, isDeadlineError, withinDeadline } from "../../server/deadline.ts"
import { cacheSite, cdnMixesHosts } from "../../server/utils.ts"
import type { MaybePromise } from "./compose.ts"
import { mergedVary, withHeaders } from "./response.ts"
import { fromOtherBuild } from "../skew.ts"
import { checkHandlerRoute, routeParams, type LazyServerRoute } from "../../server/routes.ts"
import { adoptSessionHeaderUse, withSessionHeaders, type SessionHeader } from "../../server/session.ts"
import { PRERENDER_INPUTS_HEADER, isPrerender } from "../../shared/prerender.ts"
import { isThenable } from "../../shared/ready.ts"
import { stringify } from "../../shared/serialize.ts"
import { primedReads } from "../refresh.ts"
import { notesOf } from "./notes.ts"
import { clearMemo } from "../../server/memo.ts"
import {
  type QueryRecord,
  queryOf,
  routeJson,
  RouteInput,
  sentBytes,
  takesBody,
  type SourcedInput,
} from "../function-route.ts"
import { isActionFailure } from "../../app/action.ts"
import { exposedDecisions } from "../../server/authz/expose.ts"
import {
  abortCalls,
  fileAnswer,
  functionInternals,
  identityStream,
  isServerFunction,
  jsonRpcMethodName,
  isStreamResult,
  readClientContext,
  readFunctionInput,
  runBatchFunction,
  serverFunctionValue,
  type FunctionFailure,
  streamAnswer,
  wrapsStream,
  type HandlerCache,
  type ServerFunctionEntry,
} from "../function.ts"
import { BATCH_HEADER, CONTEXT_HEADER, MAX_BATCH, type Handler } from "../../app/server-function.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2105 } from "../../shared/diagnostics/server/HAMUR_E2105.ts"

export const JSON_TYPE = "application/json; charset=utf-8"
const DEFAULT_PRERENDER_CACHE: HandlerCache = { maxAge: 31536000 }
/** The handler results that answer as `x-hamur-fn: value`. */
const isValueResult = (value: unknown) =>
  !isRedirect(value) &&
  !isActionFailure(value) &&
  !(value instanceof Response) &&
  !isStreamResult(value) &&
  !(value instanceof Blob)

export interface FunctionInstallers {
  queryRecord?: QueryRecord | undefined
  composeEndpoint?: typeof composeEndpoint | undefined
  createRoute?: typeof createRoute | undefined
}

/**
 * What the server-function step reads: the id table, the error reporting and the timing of the handler; it adds to
 * `shownErrors`, `reportedErrors`, the terminals, the handlers of `route` records and the function caches.
 */
export interface ServerFunctionContext extends FunctionInstallers {
  failInProcess: FunctionFailure
  serverFunctions: Map<string, ServerFunctionEntry>
  hooks: Hooks<ServerHooks & AppHooks>
  dev: boolean
  buildId: Promise<string>
  readonly serverTiming: boolean
  readonly tracing: boolean
  shownErrors: WeakSet<object>
  /** The errors a route's call already reported, each with what its handler threw, so the catch of the plan only answers them, with the handler's stack in dev. */
  reportedErrors: WeakMap<object, unknown>
  functionTerminals: WeakMap<ServerFunctionEntry, MaybePromise<FunctionTerminal>>
  routeHandlers: WeakMap<LazyServerRoute, EventHandler<Response>>
  functionCaches: WeakMap<object, ReturnType<typeof createCache<FilledAnswer | LiveAnswer>>>
  liveOwners: WeakMap<LiveAnswer, HamurEvent>
  leftOut: (raw: unknown, event: HamurEvent) => boolean
  report: (raw: unknown, event: HamurEvent, phase: ErrorPhase, options?: Parameters<ErrorReporter>[3]) => Promise<void>
  normalizeError: (raw: unknown) => HamurError
  timed: <T>(event: HamurEvent, name: string, work: () => MaybePromise<T>) => Promise<T>
  sampledTrace: (event: HamurEvent) => TraceState | undefined
  at: (event: HamurEvent, phase: ErrorPhase) => void
  answerable: (redirect: HamurRedirect, event: HamurEvent, url: URL, called?: boolean) => HamurRedirect
  redirectResponse: (redirect: { to: string; status: number }, headers: Headers) => Response
  skewOf: (event: HamurEvent, extra?: Record<string, string>) => Response
}

/** The `function:error` hooks may choose what the caller sees; then the error is logged and reported once. */
export function functionFailure(
  context: ServerFunctionContext,
  event: HamurEvent,
  id: string,
  name: string | undefined,
) {
  const { hooks, shownErrors, leftOut, report } = context
  return async (raw: unknown, handled: boolean): Promise<HamurError> => {
    if (shownErrors.has(raw as object)) return raw as HamurError
    let shown: HamurError | undefined
    if (name !== undefined && !leftOut(raw, event)) {
      try {
        shown = (await hookResults(hooks, "function:error", raw, { id, name, event })).find((result) =>
          isHamurError(result),
        )
      } catch (hookError) {
        await report(hookError, event, "hook", { handled: false })
      }
    }
    const error = shown ? withoutCause(shown) : shownError(context, raw)
    await report(raw, event, "function", { handled, masked: { status: error.status, message: error.message } })
    shownErrors.add(error)
    return error
  }
}

/** A handler's throw in process fails as at the endpoint. */
export function failInProcess(
  context: ServerFunctionContext,
  event: HamurEvent,
  raw: unknown,
  fn: Handler<unknown, unknown>,
) {
  const name = context.serverFunctions.get(fn.id)?.name ?? jsonRpcMethodName(fn)
  return functionFailure(context, event, fn.id, name)(raw, true)
}

/** The run of a handler with its `function` timing and span. */
export function measuredRun<T>(
  context: ServerFunctionContext,
  event: HamurEvent,
  label: string,
  work: () => MaybePromise<T>,
): MaybePromise<T> {
  const { serverTiming, timed, sampledTrace } = context
  const timedWork = serverTiming ? () => timed(event, "function", work) : work
  const trace = sampledTrace(event)
  return trace ? inSpan(trace, `function ${label}`, { "hamur.function": label }, timedWork) : timedWork()
}

/** One call of a handler; a redirect or `fail()`, thrown or returned, comes back as a value. */
export function callFunction(
  fn: Handler<unknown, unknown>,
  batch: boolean,
  input: unknown,
  on: HamurEvent,
  clientContext: Record<string, unknown>,
  values?: Record<string, unknown>,
  sent?: SourcedInput,
): MaybePromise<unknown> {
  let value: MaybePromise<unknown>
  try {
    value = batch
      ? runBatchFunction(fn, [input], on, clientContext, values).then(([outcome]) => {
          if ("error" in outcome!) throw outcome.error
          return outcome!.value
        })
      : serverFunctionValue(fn, input, on, clientContext, values, sent)
  } catch (error) {
    return answeringThrow(error)
  }
  return value instanceof Promise ? value.catch(answeringThrow) : value
}

function answeringThrow(error: unknown): unknown {
  if (!isRedirect(error) && !isActionFailure(error)) throw error
  return error
}

/** A `Response`, stream or file answers for itself, at the endpoint and on a form post; `init` holds the headers the handler wrote on its event. */
export function directAnswer(
  context: ServerFunctionContext,
  event: HamurEvent,
  value: unknown,
  status: number,
  init: Headers,
  failed: ReturnType<typeof functionFailure>,
): Response | undefined {
  const { dev } = context
  if (value instanceof Response) {
    const answer = withWrittenHeaders(value, init)
    try {
      answer.headers.set("x-hamur-fn", "response")
      return answer
    } catch {}
    const headers = new Headers(answer.headers)
    headers.set("x-hamur-fn", "response")
    return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers })
  }
  if (isStreamResult(value)) {
    const taint = taintCheck(event, dev)
    const answer = streamAnswer(event, value, {
      fail: (raw) => failed(raw, false),
      encode: (item, root) => stringify(item, root, undefined, undefined, taint),
    })
    const headers = new Headers(init)
    for (const [name, field] of answer.headers) headers.set(name, field)
    headers.set("x-hamur-fn", "stream")
    return markStreamBody(new Response(answer.body, { status: 200, headers }))
  }
  return value instanceof Blob ? fileAnswer(value, status, init) : undefined
}

/** One request to a composed function. */
interface FunctionRequest {
  event: HamurEvent
  /** The request it came with; a handler may replace `event.request`. */
  request: RequestInput
  failed: ReturnType<typeof functionFailure>
}

/** The last step of an endpoint's requests, composed from its definition and its build record. */
interface FunctionTerminal {
  timeout: number | undefined
  answer(call: FunctionRequest): MaybePromise<Response>
}

/** The terminal of an endpoint's entry: composed at the first request, which concurrent ones share, and again after a module that did not load. */
function terminalOf(
  { functionTerminals }: ServerFunctionContext,
  record: ServerFunctionEntry,
  compose: () => Promise<FunctionTerminal>,
): MaybePromise<FunctionTerminal> {
  let terminal = functionTerminals.get(record)
  if (!terminal) {
    terminal = compose().then(
      (composed) => {
        functionTerminals.set(record, composed)
        return composed
      },
      (error) => {
        functionTerminals.delete(record)
        throw error
      },
    )
    functionTerminals.set(record, terminal)
  }
  return terminal
}

function answerInTime({ timeout, answer }: FunctionTerminal, call: FunctionRequest): MaybePromise<Response> {
  if (timeout !== undefined) armDeadline(call.event, timeout)
  return withinDeadline(call.event, answer(call))
}

/** Shared by plans and cache fills. Only the loaded program survives the call, never its event. */
export function routeHandler(context: ServerFunctionContext, route: LazyServerRoute): EventHandler<Response> {
  const { routeHandlers } = context
  const known = routeHandlers.get(route)
  if (known) return known
  const handler = context.createRoute!(context, route)
  routeHandlers.set(route, handler)
  return handler
}

export function createRoute(context: ServerFunctionContext, route: LazyServerRoute): EventHandler<Response> {
  const record = new RouteRecord(context, route)
  return eventHandler<Response>((event) => new RouteCall(record, event).start())
}

/** What a route's definition settles for all of its requests. */
interface RouteProgram {
  get?: (call: RouteCall) => MaybePromise<Response>
  timeout: number | undefined
  /** The answer once the input is whole. */
  answer(call: RouteCall): MaybePromise<Response>
}

/** A `route` and its program: composed at the first request, which concurrent ones share, and again after a module that did not load. */
class RouteRecord {
  readonly context: ServerFunctionContext
  readonly route: LazyServerRoute
  program: RouteProgram | undefined = undefined
  #loading: Promise<RouteProgram> | undefined = undefined

  constructor(context: ServerFunctionContext, route: LazyServerRoute) {
    this.context = context
    this.route = route
  }

  load(): Promise<RouteProgram> {
    return (this.#loading ??= composeRoute(this.context, this.route).then(
      (program) => (this.program = program),
      (error) => {
        this.#loading = undefined
        throw error
      },
    ))
  }
}

/** One request to a route, from its input to its answer; a step that waits goes on with the same object. */
class RouteCall implements FunctionRequest {
  readonly event: HamurEvent
  readonly request: RequestInput
  sent: RouteInput | undefined = undefined
  readonly #record: RouteRecord

  constructor(record: RouteRecord, event: HamurEvent) {
    this.event = event
    this.request = inputOf(event)
    this.#record = record
  }

  get failed(): ReturnType<typeof functionFailure> {
    const { context, route } = this.#record
    return functionFailure(context, this.event, route.fn.id, route.fn.name)
  }

  start(): MaybePromise<Response> {
    const { context, program } = this.#record
    try {
      context.at(this.event, "function")
      if (program) return this.#run(program)
    } catch (raw) {
      return this.#refused(raw)
    }
    return this.#record.load().then(
      (loaded) => this.#attempt(() => this.#run(loaded)),
      (raw: unknown) => this.#refused(raw),
    )
  }

  #run(program: RouteProgram): MaybePromise<Response> {
    const { event } = this
    const { route } = this.#record
    if (program.timeout !== undefined) armDeadline(event, program.timeout)
    if (program.get && this.request.method === "GET" && !eventInternals(event).deadline)
      return this.#guarded(program.get(this))
    const body = takesBody(event, route.fn.raw)
    this.sent = new RouteInput(event, event.params ?? {}, route.path, body)
    const bytes = body ? sentBytes(event) : undefined
    if (eventInternals(event).deadline)
      return this.#guarded(
        withinDeadline(
          event,
          bytes instanceof Promise ? bytes.then((late) => this.#answer(program, late)) : this.#answer(program, bytes),
        ),
      )
    // One reaction for the body: what follows it runs in the same turn while nothing else waits.
    return bytes instanceof Promise
      ? bytes.then(
          (late) => this.#attempt(() => this.#guarded(this.#answer(program, late))),
          (raw: unknown) => this.#refused(raw),
        )
      : this.#guarded(this.#answer(program, bytes))
  }

  #answer(program: RouteProgram, bytes: Uint8Array | undefined): MaybePromise<Response> {
    this.sent!.add(bytes)
    return program.answer(this)
  }

  /** Refuses what `work` throws; the promise it gives is already guarded, and refusing twice would lose what the handler threw. */
  #attempt(work: () => MaybePromise<Response>): MaybePromise<Response> {
    try {
      return work()
    } catch (raw) {
      return this.#refused(raw)
    }
  }

  #guarded(answer: MaybePromise<Response>): MaybePromise<Response> {
    return answer instanceof Promise ? answer.catch((raw: unknown) => this.#refused(raw)) : answer
  }

  async #refused(raw: unknown): Promise<never> {
    if (isDeadlineError(this.event, raw)) throw raw
    const error = await this.failed(raw, true)
    this.#record.context.reportedErrors.set(error, raw)
    throw error
  }
}

async function composeRoute(context: ServerFunctionContext, route: LazyServerRoute): Promise<RouteProgram> {
  const { dev, answerable, redirectResponse } = context
  const { id, name, raw, status: success = 200 } = route.fn
  const fn = (await route.handler()).default
  if (!isServerFunction(fn)) throw new DiagnosticError(HAMUR_E2105, { name: route.file ?? route.path })
  const { options, meta } = functionInternals(fn)
  if (dev) checkHandlerRoute(route, options.input)
  const label = meta?.label ?? name
  const cache = options.method === "GET" && "cache" in options && options.cache ? options.cache : undefined
  const invoke = (on: HamurEvent, sent: RouteInput) => callFunction(fn, false, sent.input, on, {}, undefined, sent)
  const execute =
    context.serverTiming || context.tracing
      ? (on: HamurEvent, sent: RouteInput) => measuredRun(context, on, label, () => invoke(on, sent))
      : invoke
  const statusOf = (current: number) => (current === 200 ? success : current)
  const encode = (value: unknown, on: HamurEvent) => routeJson(value, label, taintCheck(on, dev))
  const answerOf = (call: FunctionRequest, value: unknown, status: number, init: Headers | undefined): Response => {
    const { event, request } = call
    if (isRedirect(value)) return redirectResponse(answerable(value, event, new URL(request.url)), new Headers(init))
    if (isActionFailure(value)) return answerOf(call, value.data, value.status, init)
    // `init` also holds what a cache fill wrote, which the request's event does not.
    if (value instanceof Response) return init ? withWrittenHeaders(value, init) : toResponse(value, event)
    if (isHtmlString(value)) {
      event.response.status = status
      const answer = toResponse(value, event)
      const type = init?.get("content-type")
      if (type) answer.headers.set("content-type", type)
      return withWrittenHeaders(answer, init)
    }
    if (value === null || value === undefined)
      return new Response(null, { status: status === success ? 204 : status, headers: init })
    if (isStreamResult(value)) {
      const taint = taintCheck(event, dev)
      const answer = streamAnswer(event, value, {
        fail: (thrown) => call.failed(thrown, false),
        encode: (item, root) => (root === "chunk" ? routeJson(item, label, taint) : JSON.stringify(item)),
      })
      const headers = new Headers(init)
      for (const [header, field] of answer.headers) headers.set(header, field)
      return markStreamBody(new Response(answer.body, { status, headers }))
    }
    if (value instanceof Blob) {
      const answer = fileAnswer(value, status, new Headers(init))
      answer.headers.delete("x-hamur-fn")
      return answer
    }
    if (inputOf(event).method === "HEAD")
      return markSerializedJson(new Response(null, { status, headers: answerHeaders(init, JSON_TYPE) }))
    const notes = notesOf(event)
    const prepared = init ? undefined : notes.prepared
    const text = encode(value, event)
    const headers = prepared ?? answerHeaders(init, JSON_TYPE)
    const answer = markJsonText(new Response(text, { status, headers }), text)
    if (prepared) notes.made = answer
    else if (init && init === markHeaders(event, false) && !init.has("vary"))
      notes.copied = { response: answer, headers: init }
    return answer
  }
  const ran = (call: FunctionRequest, value: unknown): Response => {
    const { event } = call
    if (!raw) return answerOf(call, value, statusOf(event.response.status), heldHeaders(event))
    if (isRedirect(value) || isActionFailure(value)) return answerOf(call, value, 302, heldHeaders(event))
    event.response.status = statusOf(event.response.status)
    return toResponse(value, event)
  }
  const kept = async (
    call: FunctionRequest,
    input: unknown,
    options: HandlerCache,
    run: (on: HamurEvent) => MaybePromise<unknown>,
  ): Promise<Response> => {
    const { event } = call
    const answer = await cachedFunction(
      context,
      event,
      id,
      { name },
      fn,
      input,
      options,
      run,
      (value, status, init) => answerOf(call, value, status, init),
      false,
      { encode, status: statusOf },
    )
    if (answer) return answer
    markCacheBypass(event, options.statusHeader)
    return ran(call, await run(event))
  }
  // Check the loaded definition as well as the generated adapter. Hooks, rules and response
  // processing stay on the normal plan. No context signal is exposed by these arrows.
  const queryOnly = meta?.bindGet !== undefined && routeParams(route.path).length === 0
  const compiled =
    !dev &&
    meta?.bindGet &&
    !meta.shared &&
    (!raw || ("raw" in options && options.raw === true)) &&
    !route.fn.middleware &&
    !route.fn.authorize &&
    options.method === "GET" &&
    !options.middleware &&
    !options.authorize &&
    !options.input &&
    !options.output &&
    options.timeout === undefined &&
    !cache &&
    !context.serverTiming &&
    !context.tracing
      ? meta.bindGet(
          options.handler as (input?: unknown) => unknown,
          queryOnly
            ? (event) => queryOf(inputOf(event).url, context.queryRecord) ?? {}
            : (event) => new RouteInput(event, event.params ?? {}, route.path, false, context.queryRecord).input,
          queryOnly,
        )
      : undefined
  const refused = (error: unknown) => answeringThrow(withoutRewrite(error, label))
  const returned = (value: unknown) => {
    if (isRewrite(value)) throw withoutRewrite(value, label)
    return identityStream(value)
  }
  const get =
    compiled &&
    ((call: RouteCall) => {
      let value: unknown
      try {
        value = compiled(call.event, call.request.url)
        if (isThenable(value))
          return Promise.resolve(value)
            .then(returned, refused)
            .then((result) => ran(call, result))
        value = returned(value)
      } catch (error) {
        value = refused(error)
      }
      return ran(call, value)
    })
  return {
    get,
    timeout: options.timeout,
    answer(call) {
      const sent = call.sent!
      if (cache) return kept(call, sent.input, cache, (on) => execute(on, sent))
      const value = execute(call.event, sent)
      return isThenable(value) ? Promise.resolve(value).then((late) => ran(call, late)) : ran(call, value)
    },
  }
}

type FunctionReply = "value" | "redirect" | "error" | "batch" | "failure"

export function functionReply(
  { dev }: ServerFunctionContext,
  event: HamurEvent,
  kind: FunctionReply,
  body: Record<string, unknown>,
  status: number,
  init: Headers,
): Response {
  const headers = new Headers(init)
  headers.set("content-type", JSON_TYPE)
  headers.set("x-hamur-fn", kind)
  const text = stringify(body, "function", undefined, undefined, taintCheck(event, dev))
  return holdBody(markReadyBody(new Response(text, { status, headers })), text)
}

/** `<baseURL>_hamur/fn/<id>`; every answer carries `x-hamur-fn`, and an unknown id asked by a client of another build the 409. */
export async function serverFunction(context: ServerFunctionContext, event: HamurEvent, id: string): Promise<Response> {
  const { serverFunctions, buildId, dev, at, skewOf } = context
  const { request } = event
  const entry = serverFunctions.get(id)
  const failed = functionFailure(context, event, id, entry?.name)
  try {
    at(event, "function")
    if (!entry) {
      if (fromOtherBuild(request, await buildId, dev)) return skewOf(event, { "x-hamur-fn": "reload" })
      throw createError({ status: 404 })
    }
    const methods = entry.method === "GET" ? ["GET", "HEAD"] : ["POST"]
    if (!methods.includes(request.method)) {
      event.response.headers.set("allow", methods.join(", "))
      throw createError({ status: 405 })
    }
    const terminal = await terminalOf(context, entry, () => context.composeEndpoint!(context, id, entry))
    return await answerInTime(terminal, { event, request, failed })
  } catch (raw) {
    if (isDeadlineError(event, raw)) throw raw
    return await errorReply(raw)
  }

  /** A throw while writing the error itself (a tainted value in its data) answers the error made from that throw. */
  async function errorReply(raw: unknown, last = false): Promise<Response> {
    const error = await failed(raw, true)
    const { headers } = event.response
    try {
      return functionReply(context, event, "error", { error }, error.status, headers)
    } catch (again) {
      if (!last) return errorReply(again, true)
      return functionReply(context, event, "error", { error: createError({ status: 500 }) }, 500, headers)
    }
  }
}

export async function composeEndpoint(
  context: ServerFunctionContext,
  id: string,
  entry: ServerFunctionEntry,
): Promise<FunctionTerminal> {
  const fn = await entry.load()
  if (!isServerFunction(fn)) throw new DiagnosticError(HAMUR_E2105, { name: entry.label })
  const { options } = functionInternals(fn)
  const { answerable } = context
  const batches = options.batch === true
  const live = "live" in options && Boolean(options.live)
  const ownCache = "cache" in options && options.cache ? options.cache : undefined
  const cache = batches
    ? undefined
    : (ownCache ?? ("prerender" in options && options.prerender ? DEFAULT_PRERENDER_CACHE : undefined))
  return {
    timeout: options.timeout,
    async answer({ event, request, failed }) {
      const reply = (kind: FunctionReply, body: Record<string, unknown>, status: number, init?: Headers) =>
        functionReply(context, event, kind, body, status, init ?? event.response.headers)
      if ("prerender" in options && isPrerender(request) && request.headers.get(PRERENDER_INPUTS_HEADER) === "inputs") {
        const listed = typeof options.prerender === "object" ? await options.prerender.inputs?.() : undefined
        return reply("value", { value: listed ?? [] }, 200)
      }
      const input = await readFunctionInput(event, eventInternals(event).maxBodySize, options.form)
      const clientContext = readClientContext(event)
      const batchSize = request.headers.get(BATCH_HEADER)
      if (
        batchSize !== null &&
        (!batches ||
          !/^[1-9]\d{0,2}$/.test(batchSize) ||
          Number(batchSize) > MAX_BATCH ||
          !Array.isArray(input) ||
          input.length !== Number(batchSize))
      ) {
        throw createError({ status: 400, message: "Invalid function input" })
      }
      if (batchSize !== null) {
        const outcomes = await measuredRun(context, event, entry.label, () =>
          runBatchFunction(fn, input as unknown[], event, clientContext),
        )
        const seen = new Map<unknown, Promise<HamurError>>()
        const failedOnce = (raw: unknown) => {
          let shown = seen.get(raw)
          if (!shown) seen.set(raw, (shown = failed(raw, true)))
          return shown
        }
        const results = await Promise.all(
          outcomes.map(async (outcome) => {
            const result = "value" in outcome ? outcome.value : outcome.error
            if (isActionFailure(result)) return { failure: result.data, status: result.status }
            if ("value" in outcome) return { value: outcome.value }
            if (isRedirect(outcome.error)) {
              try {
                const answered = answerable(outcome.error, event, new URL(request.url), true)
                return { redirect: answered.to, ...answerFlags(answered) }
              } catch (error) {
                return { error: await failedOnce(error) }
              }
            }
            return { error: await failedOnce(outcome.error) }
          }),
        )
        return reply("batch", { results, ...(await exposedDecisions(event)) }, 200)
      }
      const run = (on: HamurEvent) =>
        measuredRun(context, event, entry.label, () => callFunction(fn, batches, input, on, clientContext))
      const answerOf = (value: unknown, status: number, init: Headers): Response => {
        if (isRedirect(value)) {
          const answered = answerable(value, event, new URL(request.url), true)
          return reply("redirect", { redirect: answered.to, ...answerFlags(answered) }, 200, init)
        }
        if (isActionFailure(value)) return reply("failure", { failure: value.data }, value.status, init)
        return directAnswer(context, event, value, status, init, failed) ?? reply("value", { value }, status, init)
      }
      if (cache) {
        const kept = await cachedFunction(context, event, id, entry, fn, input, cache, run, answerOf, !ownCache)
        if (kept) return kept
        markCacheBypass(event, cache.statusHeader)
      }
      const value = await run(event)
      const status = event.response.status
      if (live && isStreamResult(value)) {
        const response = answerOf(untilFirstValue(event, value), status, event.response.headers)
        response.headers.set("cache-control", "no-store")
        return response
      }
      if (isValueResult(value)) {
        const extra = { ...(await readsOf(context, event)), ...(await exposedDecisions(event)) }
        if (Object.keys(extra).length)
          return reply("value", { value, ...extra }, status, refreshedHeaders(event.response.headers))
      }
      return answerOf(value, status, event.response.headers)
    },
  }
}

/** A live handler's `timeout` bounds the time to its first value; the stream after it runs on, and its end aborts the call's `ctx.signal`. */
export function untilFirstValue(
  event: HamurEvent,
  source: ReadableStream<unknown> | AsyncIterable<unknown>,
): AsyncIterable<unknown> {
  const bounded: AsyncIterable<unknown> = {
    [Symbol.asyncIterator]() {
      const iterator = (source as AsyncIterable<unknown>)[Symbol.asyncIterator]()
      let first = true
      return {
        async next() {
          try {
            const step = await (first ? withinDeadline(event, iterator.next()) : iterator.next())
            if (first) clearDeadline(event)
            first = false
            if (step.done) abortCalls(source)
            return step
          } catch (error) {
            abortCalls(source)
            throw error
          }
        },
        return(value?: unknown) {
          abortCalls(source)
          return iterator.return?.(value) ?? Promise.resolve({ done: true as const, value })
        },
      }
    },
  }
  return wrapsStream(bounded, source)
}

/** A stored answer; `html` marks the markup of a route's `html` value, else the body is JSON. */
type FilledAnswer = { status: number; headers: [string, string][]; body: string; html?: true }
type LiveAnswer = { live: unknown; status: number; headers: Headers; sent: SessionHeader[] | undefined }
const isLiveAnswer = (value: FilledAnswer | LiveAnswer): value is LiveAnswer => "live" in value
const isFilledAnswer = (value: unknown): value is FilledAnswer => {
  if (typeof value !== "object" || value === null) return false
  const { status, headers, body } = value as FilledAnswer
  return (
    Number.isInteger(status) &&
    typeof body === "string" &&
    Array.isArray(headers) &&
    headers.every(
      (pair) => Array.isArray(pair) && pair.length === 2 && typeof pair[0] === "string" && typeof pair[1] === "string",
    )
  )
}

/**
 * A cached `GET` function. The middleware and the handler run on a cache fork that carries only the
 * `varies` headers, keyed by `<id>:<stringify(input)>`, the `varies` values and `x-hamur-context`; a value answer
 * that `cacheable` takes is stored, any other answer goes to the caller that ran it. `undefined` for a request that
 * skips the cache: it has a `Range`, `shouldBypassCache` said so, or `bypassCache` ran, in a hook too.
 */
async function cachedFunction(
  context: ServerFunctionContext,
  event: HamurEvent,
  id: string,
  entry: Pick<ServerFunctionEntry, "name">,
  fn: Handler<unknown, unknown>,
  input: unknown,
  options: HandlerCache,
  run: (on: HamurEvent) => MaybePromise<unknown>,
  answerOf: (value: unknown, status: number, init: Headers) => Response,
  byBuild = false,
  route?: { encode(value: unknown, on: HamurEvent): string; status(current: number): number },
): Promise<Response | undefined> {
  const { functionCaches, liveOwners, buildId, serverTiming, dev } = context
  const { request } = event
  const hooks = cacheHooks(options, "defineHandler cache")
  if (request.headers.has("range") || skipsCaches(event) || (await hooks.bypass([input, event]))) return undefined
  const varies = (options.varies ?? []).map((name) => name.toLowerCase()).sort()
  const allow = keyAllow(options, "defineHandler cache")
  const keyed = [...(route ? [] : [CONTEXT_HEADER]), ...varies, ...(allow?.cookies ? ["cookie"] : [])]
  const swr = options.swr ?? false
  let cache = functionCaches.get(fn)
  if (!cache)
    functionCaches.set(
      fn,
      (cache = createCache<FilledAnswer | LiveAnswer>(
        "functions",
        functionInternals(fn).options.handler,
        { ...options, swr },
        isFilledAnswer,
        entry.name,
        "defineHandler cache",
      )),
    )
  const produce = async (signal?: AbortSignal, fill?: CacheFill): Promise<FilledAnswer | LiveAnswer> => {
    const fork = cacheFork(event, varies, signal, fill, undefined, allow)
    eventInternals(fork).actionCall = eventInternals(event).actionCall
    eventInternals(fork).functionFailure = context.failInProcess
    const value = await withEvent(fork, () => run(fork))
    const writes = pendingCacheWrites(fork)
    const sent =
      writes &&
      (await writes.catch((error: unknown) => {
        releaseBody(value)
        throw error
      }))
    adoptSessionHeaderUse(event, fork)
    if (fill?.noStore) markNoStore(event)
    const { status, headers } = fork.response
    const answered = route ? route.status(status) : status
    const markup = route && isHtmlString(value) ? value.value : undefined
    const plain =
      !isRedirect(value) &&
      !isActionFailure(value) &&
      !(value instanceof Response) &&
      !(value instanceof Blob) &&
      !isStreamResult(value) &&
      !(route && (value === null || value === undefined)) &&
      !(markup !== undefined && NULL_BODY_STATUS.has(answered))
    if (plain && !fill?.noStore && !skipsCaches(event) && cacheable({ status: answered, headers }, keyed, fork)) {
      const body =
        markup ??
        (route
          ? route.encode(value, fork)
          : stringify({ value }, "function", undefined, undefined, taintCheck(fork, dev)))
      return {
        status: answered,
        headers: await withValidators([...headers], new TextEncoder().encode(body), Date.now()),
        body,
        ...(markup === undefined ? {} : { html: true }),
      }
    }
    const live: LiveAnswer = { live: value, status: answered, headers, sent }
    liveOwners.set(live, event)
    return live
  }
  const release = (value: FilledAnswer | LiveAnswer) => {
    if (isLiveAnswer(value)) releaseBody(value.live)
  }
  function releaseBody(live: unknown) {
    if (live instanceof Response) void live.body?.cancel().catch(() => {})
    else if (live instanceof ReadableStream) void live.cancel().catch(() => {})
    else if (isStreamResult(live)) void Promise.resolve(live[Symbol.asyncIterator]().return?.()).catch(() => {})
  }
  const keyFork = cacheFork(event, varies, undefined, undefined, undefined, allow)
  const inputKey = options.getKey ? await options.getKey(input, keyFork) : stringify(input, "input")
  const tags = [...(await cache.tags([input, keyFork])), ...implicitTags(appPath(event))]
  const key = [
    `${route ? "route:" : ""}${cacheSite(event)}\n${byBuild ? `${await buildId}:` : ""}${id}:${inputKey}`,
    varies.map((name) => `\n${name}: ${request.headers.get(name) ?? ""}`).join("") +
      (allow?.cookies ? `\ncookie: ${keyFork.request.headers.get("cookie") ?? ""}` : "") +
      variantKey(event.context),
    route ? "" : (request.headers.get(CONTEXT_HEADER) ?? ""),
  ]
  const invalidated = await hooks.invalidate([input, event])
  if (skipsCaches(event)) return undefined
  if (invalidated) await cache.remove(key)
  const answer: { life?: CacheLife; tags?: string[]; rescued?: boolean } = {}
  let status: CacheStatus = "MISS"
  const statusName = statusHeaderName(options.statusHeader)
  const found = await cache.get(
    key,
    produce,
    (promise) => event.waitUntil(promise),
    (error) => void reportError(event, error, "cache", { handled: false }),
    (value) => !isLiveAnswer(value),
    release,
    serverTiming ? (stale) => addServerTiming(event, "cache", undefined, stale ? "stale" : "hit") : undefined,
    tags,
    (life, tags, answeredStatus, _entry, rescued) => {
      Object.assign(answer, { life, tags, rescued })
      status = answeredStatus
    },
    undefined,
    event,
  )
  if (found === SKIPPED) return undefined
  let filled = found
  if (isLiveAnswer(filled) && liveOwners.get(filled) !== event) {
    filled = await produce()
    if (skipsCaches(event)) {
      release(filled)
      return undefined
    }
  }
  if (isLiveAnswer(filled)) status = "MISS"
  noteCacheState(request, status === "MISS" ? "miss" : status === "STALE" ? "stale" : "hit")
  const headers = new Headers(event.response.headers)
  for (const [name, value] of filled.headers)
    name === "set-cookie" || name === "vary" ? headers.append(name, value) : headers.set(name, value)
  if (isLiveAnswer(filled)) {
    const response = answerOf(filled.live, filled.status, headers)
    return withCacheStatus(filled.sent ? withSessionHeaders(response, filled.sent) : response, statusName, status)
  }
  setAnswerTags(event, answer.tags ?? [])
  ask(event, "cdn cache control")
  if (!filled.html) headers.set("content-type", JSON_TYPE)
  else if (!headers.has("content-type")) headers.set("content-type", HTML_TYPE)
  if (!route) headers.set("x-hamur-fn", "value")
  const settled = cache.settings()
  const personal = varies.includes("cookie") || varies.includes("authorization") || cdnMixesHosts(event)
  headers.set(
    "cache-control",
    dev && byBuild
      ? "no-store"
      : `${personal ? "private" : "public"}, max-age=${answer.rescued ? 0 : (answer.life?.[0] ?? settled.maxAge)}${swr ? `, stale-while-revalidate=${answer.life?.[1] ?? settled.staleMaxAge ?? 31536000}` : ""}${settled.staleIfError === undefined ? "" : `, stale-if-error=${settled.staleIfError}`}`,
  )
  if (!headers.has("etag")) headers.set("etag", await bodyETag(new TextEncoder().encode(filled.body)))
  const matched =
    (request.method === "GET" || request.method === "HEAD") &&
    filled.status === 200 &&
    validatorsMatch(request.headers, headers)
  const response = matched
    ? toResponse(notModifiedResponse(headers, event), event)
    : holdBody(markBufferedBody(new Response(filled.body, { status: filled.status, headers })), filled.body)
  return withCacheStatus(
    withHeaders(response, mergedVary(response, keyed.length ? [["vary", keyed.join(", ")]] : [])),
    statusName,
    matched ? "REVALIDATED" : status,
  )
}

const withoutCause = ({ status, statusText, message, data, fatal }: HamurError): HamurError =>
  createError({ status, statusText, message, data, fatal })

/** What the caller of a server function sees for an error: the masked error without its cause. */
export function shownError({ normalizeError }: ServerFunctionContext, raw: unknown): HamurError {
  return withoutCause(normalizeError(raw))
}

/** An answer that carries primed reads is that caller's alone, whatever cache headers the handler set. */
export function refreshedHeaders(init: Headers): Headers {
  const headers = new Headers(init)
  headers.set("cache-control", "private, no-store")
  return headers
}

/** The reads a mutation primed, run after its handler; one that does not end in a value adds nothing and the client reads it itself. */
export async function readsOf(
  context: ServerFunctionContext,
  event: HamurEvent,
): Promise<{ reads?: Array<[string, unknown]> }> {
  const { serverFunctions, dev } = context
  const primed = primedReads(event)
  if (primed.length) clearMemo(event)
  const answered = await Promise.all(
    primed.map(async ([key, { fn, input }]): Promise<Array<[string, unknown]>> => {
      try {
        const value = await fn(input as never, { event })
        if (!isValueResult(value)) return []
        stringify(value, "function", undefined, undefined, taintCheck(event, dev))
        return [[key, value]]
      } catch (raw) {
        if (!isRedirect(raw) && !isActionFailure(raw))
          await functionFailure(context, event, fn.id, serverFunctions.get(fn.id)?.name)(raw, true)
        return []
      }
    }),
  )
  const reads = answered.flat()
  return reads.length ? { reads } : {}
}
