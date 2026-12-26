import { requestOf, type RequestInput } from "../../shared/request-input.ts"
import { watchHooks } from "../../hooks/index.ts"
import { holdAfterWork } from "../../server/after.ts"
import { ask, noAnswerSteps } from "../../server/answer-mask.ts"
import { currentRequestContext, type RequestStore } from "../../server/context.ts"
import { eventInternals, requestEvent, type HamurEvent, type RuntimeInfo } from "../../server/event.ts"
import { healthResponse, isDraining } from "../../server/health.ts"
import { callerOf } from "../../server/telemetry/request-id.ts"
import { startServerTiming } from "../../server/telemetry/server-timing.ts"
import { startTrace, type TraceState } from "../../server/telemetry/trace.ts"
import { clientOf } from "../../server/tenant-source.ts"
import { isFullRender, isMarkedNotFound, isPrerender, markFullRender } from "../../shared/prerender.ts"
import { isWarmup } from "../../shared/warmup.ts"
import { FALL_THROUGH } from "./errors.ts"
import { actionCallOf } from "./match.ts"
import type { PageAsk } from "./notes.ts"
import type { RenderedPage, RenderPageOptions } from "./options.ts"
import type { HandlerParts } from "./parts.ts"
import { runAnswer, runFinish } from "./answer-steps.ts"
import { goOn, type MaybePromise } from "./compose.ts"
import { makeFacts, MODES, type Mode, type PlanFacts, type Dispatch } from "./facts.ts"
import { NO_RULE, PlanContext, runPass, type AnswerState } from "./plan.ts"
import { afterSent, type Platform } from "./response.ts"
import { ready, setup } from "./setup.ts"

/** Compare only the part that selects the route. Query data stays on the current request. */
function dispatchKey(href: string): string {
  const query = href.indexOf("?")
  return query < 0 ? href : href.slice(0, query)
}

/** Only store a canonical origin and pathname, never a slice retaining the request's query. */
function remember(ctx: PlanContext, url: URL): void {
  const { context, found, input, mode } = ctx
  if (
    context.dev ||
    context.custom ||
    context.dispatches.size >= 256 ||
    mode !== MODES.request.first ||
    input.method !== "GET" ||
    found.asksApp ||
    found.terminal.kind !== "handler" ||
    found.terminal.route.path !== url.pathname ||
    found.file ||
    found.page ||
    Object.keys(found.params).length
  )
    return
  const key = url.origin + url.pathname
  if (key.length > 2048 || key !== dispatchKey(input.url)) return
  context.dispatches.set(key, {
    pathname: url.pathname,
    plan: ctx.plan,
    // composeHandler gives this record to app code. Never retain a request's writes.
    found: {
      ...found,
      get params() {
        return {}
      },
    },
  })
}

/** A request as it came, with the mode its plan is for. */
interface Call {
  request: RequestInput
  url: URL | Dispatch
  platform: Platform
  mode: Mode
  pageAsk: PageAsk | undefined
}

export interface Serving {
  /** With `fallthrough` the answer is `undefined` where nothing matched; the type stays `Response` so no other caller changes. */
  answer(request: RequestInput, platform: Platform): MaybePromise<Response>
  /** The `pages()` stage alone for a `GET` of `request`, its HTML read whole and the payload object the render built. */
  renderPage(request: Request, options?: RenderPageOptions): Promise<RenderedPage>
  /** `undefined` until the start is done. */
  readonly facts: PlanFacts | undefined
}

/** A request the prerender marked runs its plans, and so does one marked for the 404 page alone. */
const modeOf = (request: RequestInput): Mode =>
  isPrerender(request) || isMarkedNotFound(request) ? MODES.prerender.first : MODES.request.first

const callOf = (request: RequestInput, platform: Platform, mode: Mode, pageAsk?: PageAsk): Call => ({
  request,
  url: new URL(request.url),
  platform,
  mode,
  pageAsk,
})

/** The handler: `answerCall` is replaced when the start is done, so a request then waits for nothing. */
export function createServing(parts: HandlerParts): Serving {
  const { setupContext, hooks } = parts
  let facts: PlanFacts | undefined
  let build = ""
  const latest = () => facts!
  let answerCall: (call: Call) => MaybePromise<Response> = starting

  /** The env a request brings may still set what the start could not read: until then each request makes the facts again. */
  async function starting(call: Call): Promise<Response> {
    setup(setupContext, call.platform.env)
    const health = healthOf(parts, call)
    if (health) {
      void ready(setupContext).catch(() => {})
      return health
    }
    const metrics = scraped(parts, call)
    if (metrics) return metrics
    await ready(setupContext).catch(() => {})
    if (answerCall === starting) {
      build = await parts.buildId
      facts = makeFacts(parts, build, latest)
      if (setupContext.originRead && !setupContext.log.pending) answerCall = started
    }
    return started(call)
  }

  function started(call: Call): MaybePromise<Response> {
    return healthOf(parts, call) ?? scraped(parts, call) ?? reported(facts!, call) ?? inContext(facts!, call)
  }

  watchHooks(hooks, (name) => {
    if (facts && name in facts.hooked) facts = makeFacts(parts, build, latest)
  })
  return {
    answer(request, platform) {
      const mode = modeOf(request)
      const dispatch =
        facts && answerCall === started && mode === MODES.request.first && request.method === "GET"
          ? facts.dispatches.get(dispatchKey(request.url))
          : undefined
      return answerCall(
        dispatch ? { request, platform, mode, pageAsk: undefined, url: dispatch } : callOf(request, platform, mode),
      )
    },
    renderPage: (request, options = {}) => renderedPage((call) => answerCall(call), request, options),
    get facts() {
      return facts
    },
  }
}

function healthOf({ healthPath, setupContext }: HandlerParts, { request, url, mode }: Call): Response | undefined {
  if (healthPath === undefined || mode.from !== "request" || url.pathname !== healthPath) return undefined
  return healthResponse(request.method, isDraining() ? "draining" : setupContext.pluginsDone ? "ok" : "starting")
}

const scraped = ({ setupContext: { metrics } }: HandlerParts, { request, mode }: Call): Response | undefined =>
  metrics?.matches(request.url) && mode.from !== "renderPage" ? metrics.scrape(requestOf(request)) : undefined

function reported(
  { setupContext: { reports }, startError, runsStage }: PlanFacts,
  { request, platform, mode }: Call,
): Promise<Response> | undefined {
  return reports?.matches(request.url) && mode.from === "request" && !startError && runsStage("serverRoutes")
    ? reports.handle(requestOf(request), platform.env)
    : undefined
}

/** Runs the plan inside the request context; without one of its own, inside another handler's, which then says why there is none. */
function inContext(facts: PlanFacts, call: Call): MaybePromise<Response> {
  const { tracer, requestContext, noContext } = facts.setupContext
  const { request, mode } = call
  const trace =
    tracer && mode.from !== "prerender" && !(facts.dev && isWarmup(requestOf(request)))
      ? startTrace(tracer, request)
      : undefined
  if (requestContext) {
    const store = (trace ? { trace } : {}) as RequestStore
    return requestContext.run(store, () => planned(facts, call, trace, store))
  }
  const shared = currentRequestContext()
  return shared
    ? shared.run({ reason: noContext } as RequestStore, () => planned(facts, call, trace, undefined))
    : planned(facts, call, trace, undefined)
}

const EMPTY_FOREIGN = /* @__PURE__ */ Object.freeze(noAnswerSteps())

function planned(
  facts: PlanFacts,
  call: Call,
  trace: TraceState | undefined,
  store: RequestStore | undefined,
): MaybePromise<Response> {
  const { setupContext, log, dev } = facts
  const { request, url, platform, mode, pageAsk } = call
  const warmup = dev && isWarmup(requestOf(request))
  const counted = warmup ? undefined : setupContext.metrics
  const start = log.requestLog || setupContext.serverTiming || setupContext.metrics ? performance.now() : 0
  counted?.begin()
  const event = eventOf(facts, call, trace)
  if (store) store.event = event
  const state: AnswerState = {
    pageAsk,
    prepared: facts.prepared,
    matched: NO_RULE,
    platform,
    trace,
    warmup,
    counted,
    start,
    settle: 0,
    dress: 0,
    hook: 0,
    finish: 0,
    foreign: EMPTY_FOREIGN,
  }
  const internals = eventInternals(event)
  internals.notes = state
  internals.masks = state
  // The request that made this in-process call may be a draft.
  if (callerOf(request)) ask(event, "cdn tags")
  const ctx = new PlanContext(facts, mode, request, url, event, state)
  if (url instanceof URL) remember(ctx, url)
  // The pass catches request errors. Only fallthrough can leave it without an answer.
  const routed = runPass(ctx)
  return routed instanceof Promise
    ? routed.then(
        (response) => finished(ctx, response),
        platform.fallthrough ? (error) => passed(ctx, error) : undefined,
      )
    : finished(ctx, routed)
}

function eventOf(
  facts: PlanFacts,
  { request, platform, mode, pageAsk }: Call,
  trace: TraceState | undefined,
): HamurEvent {
  const { setupContext, settings, matchContext, serverFunctionContext } = facts
  const event = requestEvent(request, settings(), {
    runtime: platformRuntime(facts, platform),
    upgrade: platform.upgrade,
    waitUntil: platform.waitUntil,
    address: platform.address,
    native: platform.native,
  })
  if (pageAsk) Object.assign(event.context, pageAsk.context)
  const internals = eventInternals(event)
  if (trace) internals.trace = trace
  if (platform.disableTimeout) internals.disableTimeout = platform.disableTimeout
  if (platform.earlyHints) internals.earlyHints = platform.earlyHints
  if (setupContext.tenants) internals.tenantResolver = setupContext.tenants
  if (mode.from !== "prerender") internals.draftBuild = facts.draftBuild
  internals.actionCall = () => actionCallOf(matchContext, request)
  internals.client = clientOf(request)
  internals.functionFailure = serverFunctionContext.failInProcess
  if (setupContext.serverTiming) startServerTiming(event)
  return event
}

/** The answer `undefined` of a request nothing matched under `fallthrough`; every other throw goes on. The request ends when the host has sent its own answer. */
function passed({ state, event, input }: PlanContext, error: unknown): Response {
  if (error !== FALL_THROUGH) throw error
  state.counted?.cancel()
  state.trace?.span?.end()
  eventInternals(event).handedOver = true
  const response = undefined as unknown as Response
  return holdAfterWork(event, false) ? afterSent(event, input, response, state.platform) : response
}

/** The answer half. Its finish runs in the tick the answer is given back in, so after work and the afterResponse hook start only once it is. */
function finished(ctx: PlanContext, routed: Response): MaybePromise<Response> {
  const answer = runAnswer(ctx, routed)
  // The host can observe waitUntil. Concurrent beforeResponse calls run before that handoff.
  const handoff =
    ctx.state.platform.waitUntil && ctx.context.latest().hooked.beforeResponse ? Promise.resolve(answer) : answer
  return goOn(ctx, handoff, runFinish)
}

function platformRuntime({ runtime }: PlanFacts, platform: Platform): RuntimeInfo {
  if (platform.env === undefined) return runtime
  return {
    ...runtime,
    env: platform.env as RuntimeInfo["env"],
    ...(platform.ctx ? { ctx: platform.ctx } : {}),
    ...(platform.caches ? { caches: platform.caches } : {}),
  }
}

async function renderedPage(
  answer: (call: Call) => MaybePromise<Response>,
  request: Request,
  options: RenderPageOptions,
): Promise<RenderedPage> {
  const headers = new Headers(request.headers)
  headers.set("accept", "text/html")
  for (const name of ["if-none-match", "if-modified-since"]) headers.delete(name)
  const asked = new Request(request.url, { method: "GET", headers, signal: request.signal })
  if (isFullRender(request)) markFullRender(asked)
  const ask: PageAsk = options.context ? { context: options.context } : {}
  const platform = options.address === undefined ? {} : { address: options.address }
  const response = await answer(callOf(asked, platform, MODES.renderPage.first, ask))
  const location = response.headers.get("location")
  if (response.status >= 300 && response.status < 400 && location !== null) {
    await response.body?.cancel().catch(() => {})
    return { status: response.status, headers: response.headers, html: "", payload: undefined, redirect: location }
  }
  const html = await response.text()
  return {
    status: response.status,
    headers: response.headers,
    html,
    payload: ask.payload,
    ...(ask.error ? { error: ask.error.value } : {}),
  }
}
