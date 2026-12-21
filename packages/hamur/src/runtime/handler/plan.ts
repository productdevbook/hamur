import { BUILD_HEADER } from "../../app/app-update.ts"
import { createError } from "../../app/error.ts"
import {
  MAX_REWRITES,
  rewriteLoopError,
  rewriteAppPath,
  isRedirect,
  isRewrite,
  type HamurRewrite,
} from "../../app/redirect.ts"
import type { RouteRule } from "../../config/types.ts"
import { pages, notFound, defaultPipeline, pipeline } from "../../pipeline/index.ts"
import { bindSteps, STAGE_NAMES, type StageName } from "../../pipeline/stages.ts"
import { holdAfterWork } from "../../server/after.ts"
import { withPrincipal } from "../../server/authz/expose.ts"
import { alreadyRead } from "../../server/body.ts"
import { implicitTags } from "../../server/cache-tag.ts"
import { withBypassStatus } from "../../server/cache.ts"
import { corsHeaders, answerCors, corsPlan } from "../../server/cors.ts"
import { requestNonce } from "../../server/csp.ts"
import { armDeadline, withinDeadline } from "../../server/deadline.ts"
import { readDraftMode, skipsCaches } from "../../server/draft.ts"
import { eventInternals, eventStage, type HamurEvent } from "../../server/event.ts"
import { hasFetchRecord } from "../../server/fetch-log.ts"
import { markNetworkAnswer } from "../../server/fetch.ts"
import { acceptsHtml, runHandler, toResponse } from "../../server/handler.ts"
import { maintenanceAnswer } from "../../server/maintenance.ts"
import { originCheck as checkOrigin, SAFE_METHODS } from "../../server/origin.ts"
import { limitByRule } from "../../server/rate-limit.ts"
import { loadHandler, type ServerRouteMatch } from "../../server/routes.ts"
import type { ServerMetrics } from "../../server/telemetry/metrics.ts"
import { keepCaller, peekRequestId } from "../../server/telemetry/request-id.ts"
import { addServerTiming } from "../../server/telemetry/server-timing.ts"
import { isStreamBody, inSpan, type TraceState } from "../../server/telemetry/trace.ts"
import { resolveRequestTenant } from "../../server/tenant-source.ts"
import { ownRequestURL } from "../../server/utils.ts"
import { upgradeSocket } from "../../server/websocket.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2109 } from "../../shared/diagnostics/server/HAMUR_E2109.ts"
import { HAMUR_E2110 } from "../../shared/diagnostics/server/HAMUR_E2110.ts"
import { HAMUR_E2111 } from "../../shared/diagnostics/server/HAMUR_E2111.ts"
import { HAMUR_E2482 } from "../../shared/diagnostics/server/HAMUR_E2482.ts"
import { fillEnvTarget } from "../../shared/env-ref.ts"
import { MANIFEST_FILE, manifestBody, MANIFEST_TYPE } from "../../shared/manifest.ts"
import { isPrerender, hasNonce, carryMarks } from "../../shared/prerender.ts"
import { redirectKey } from "../../shared/redirects.ts"
import { rerouteInput } from "../../shared/reroute.ts"
import {
  cachesAnswers,
  rewriteQuery,
  ruleRedirect,
  ruleRewrite,
  ruleTarget,
  type RouteRuleMatch,
} from "../../shared/route-rules.ts"
import { CDN_CACHE_HEADERS } from "../../shared/shells.ts"
import { locationHeaders, redirectTarget, stripBase, rewriteTarget } from "../../shared/url.ts"
import { envValue } from "../env.ts"
import { ruleRequest } from "../rule-request.ts"
import { serverComponentNameOf } from "../server-components.ts"
import { serverIslandNameOf } from "../server-islands.ts"
import { runRequestList } from "../server-root.ts"
import { accessStep } from "./access.ts"
import {
  pageCache,
  keptInFunction,
  noteBypass,
  noteIsr,
  withSeedTags,
  askedPath,
  routeName,
  routeCache,
  answersPerCaller,
} from "./cache.ts"
import { cdnCacheControl, cdnMayKeep, isStorable, withCdnTags } from "./cdn.ts"
import { buildCronContext, cronStep } from "./cron.ts"
import { buildDevTaskContext, devTaskStep } from "./dev-task.ts"
import type { DispatchContext } from "./dispatch.ts"
import { NOINDEX_VALUE, responseHooks } from "./document.ts"
import { buildEntriesContext, entriesStep } from "./entries.ts"
import { buildErrorMarkContext, errorMarkStep } from "./error-mark.ts"
import { FALL_THROUGH, withSessionsWritten, report, rendered, failed } from "./errors.ts"
import { post } from "./form.ts"
import type { Found } from "./find.ts"
import { runsCode, functionLabelOf, functionIdOf, pageMayAnswer, routeOf } from "./match.ts"
import { buildMcpMetadataContext, mcpMetadataStep } from "./mcp-metadata.ts"
import { buildNotFoundMarkContext, notFoundMarkStep } from "./not-found-mark.ts"
import { buildRedirectMarkContext, redirectMarkStep } from "./redirect-mark.ts"
import { buildRequestHookContext, requestHookStep } from "./request-hook.ts"
import {
  withoutBodyForHead,
  prettyJson,
  withHeaders,
  varyAccept,
  withSecurityHeaders,
  mergedVary,
  ruleHeaders,
  withSessionHeaderUse,
  withNoStore,
  withETag,
  timedBody,
  afterSent,
  proxy,
  withAddedHeaders,
  type Platform,
} from "./response.ts"
import { serverComponentRoute, serverIslandRoute } from "./server-component.ts"
import { functionReply, routeHandler, serverFunction } from "./server-function.ts"
import { ready } from "./setup.ts"
import { staticStep } from "./static.ts"
import { withServerTiming, endRequestSpan, sampledTrace, timed } from "./tracing.ts"

export type Answer = Response | undefined
export type MaybePromise<T> = T | Promise<T>

/** What a step gives to end its stage and go on to the stage after it, as the stage's `next()` does. */
export const NEXT_STAGE: unique symbol = Symbol("next stage")

/** Ends the request with a Response, or lets it go on with undefined. */
export interface BeforeStep<C = PlanContext> {
  name: string
  kind: "before"
  run(ctx: C): MaybePromise<Answer | typeof NEXT_STAGE>
}

/** Wraps what follows it. */
export interface AroundStep<C = PlanContext> {
  name: string
  kind: "around"
  run(ctx: C, next: () => MaybePromise<Answer>): MaybePromise<Answer>
}

export type PlanStep<C = PlanContext> = BeforeStep<C> | AroundStep<C>

export type Group = "open" | "tenant" | "draft" | "entry" | "request hook" | "access" | "early" | "pipeline" | StageName

/** The values a step is made with: the handler's options, step contexts and start state, fixed when the handler is made. */
export type PlanFacts = Omit<DispatchContext, "plan">

/** One row of the list: where it stands, when a plan has it, and the step made with what the start already knows. */
export interface StepRow {
  name: string
  group: Group
  needed(facts: PlanFacts): boolean
  make(facts: PlanFacts): PlanStep
}

export type Segment = "settle" | "dress" | "hook" | "finish"

export interface AnswerStep<C = PlanContext> {
  name: string
  segment: Segment
  run(ctx: C, response: Response): MaybePromise<Response>
}

/** A composed list; `tail` is what runs when every step let the request go on. */
export type Composed<C> = (ctx: C, tail: () => MaybePromise<Answer>) => MaybePromise<Answer>

export interface RoutePlan {
  request: Composed<PlanContext>
  stages: Record<StageName, Composed<PlanContext>>
  /** The settle, dress and hook segments. */
  answer(ctx: PlanContext, response: Response): MaybePromise<Response>
  /** The finish segment, synchronous where its steps are. */
  finish(ctx: PlanContext, response: Response): MaybePromise<Response>
}

/** What a target pass carries; `entered` holds the request steps and server middleware already run, `bodyLimit` the limit before any rule's. */
export interface TargetPass {
  visited: string[]
  entered: Set<object>
  bodyLimit: number
}

/** What the answer of a request is made with beside its event; `matched` is the request's own rule, not a rewrite target's. */
export interface AnswerState {
  negotiated: boolean
  matched: RouteRuleMatch
  platform: Platform
  trace: TraceState | undefined
  warmup: boolean
  counted: ServerMetrics | undefined
  start: number
  mayKeep: boolean
}

/** One pass of a request through the plan; a rewrite's target pass has its own, sharing the event and the answer state. */
export class PlanContext {
  context: DispatchContext
  request: Request
  /** The URL the pass answers; no step writes on it. */
  url: URL
  event: HamurEvent
  state: AnswerState
  matched: RouteRuleMatch
  rule: RouteRule
  found: Found
  pass: TargetPass | undefined
  entered: Set<object>
  bodyLimit: number
  /** The path of `url` below `app.baseURL`. */
  below: string | undefined
  isData: boolean
  api: boolean
  originChecked: boolean
  revalidateTried: boolean
  lookedUp: { file: Response | undefined; taken: boolean } | undefined
  /** An access rule covers a file that answers the path, so the file's answer is `private`. */
  guardsFile: boolean
  ran: number
  concrete: boolean | undefined

  constructor(
    context: DispatchContext,
    request: Request,
    url: URL,
    event: HamurEvent,
    state: AnswerState,
    matched: RouteRuleMatch,
    found: Found,
    pass?: TargetPass,
  ) {
    this.context = context
    this.request = request
    this.url = url
    this.event = event
    this.state = state
    this.matched = matched
    this.rule = matched.rule
    this.found = found
    this.pass = pass
    this.entered = pass?.entered ?? new Set<object>()
    this.bodyLimit = pass?.bodyLimit ?? eventInternals(event).maxBodySize
    this.below = stripBase(url.pathname, context.baseURL)
    this.isData = functionIdOf(context.matchContext, url.pathname) !== undefined
    this.api = false
    this.originChecked = false
    this.revalidateTried = false
    this.lookedUp = undefined
    this.guardsFile = false
    this.ran = 0
    this.concrete = undefined
  }
}

const isPromise = <T>(value: MaybePromise<T>): value is Promise<T> => value instanceof Promise

/** Folds from the right: a before step's undefined runs the rest, `NEXT_STAGE` the tail; an around step gets the rest as `next`. */
export function compose<C>(steps: readonly PlanStep<C>[]): Composed<C> {
  return steps.reduceRight<Composed<C>>(
    (rest, step) => (step.kind === "around" ? aroundLink(step, rest) : beforeLink(step, rest)),
    (_ctx, tail) => tail(),
  )
}

function aroundLink<C>(step: AroundStep<C>, rest: Composed<C>): Composed<C> {
  return (ctx, tail) => step.run(ctx, () => rest(ctx, tail))
}

function beforeLink<C>(step: BeforeStep<C>, rest: Composed<C>): Composed<C> {
  const go = (answer: Answer | typeof NEXT_STAGE, ctx: C, tail: () => MaybePromise<Answer>) =>
    answer === undefined ? rest(ctx, tail) : answer === NEXT_STAGE ? tail() : answer
  return (ctx, tail) => {
    const answer = step.run(ctx)
    return isPromise(answer) ? answer.then((value) => go(value, ctx, tail)) : go(answer, ctx, tail)
  }
}

export function composeAnswer<C>(
  steps: readonly AnswerStep<C>[],
): (ctx: C, response: Response) => MaybePromise<Response> {
  return steps.reduceRight<(ctx: C, response: Response) => MaybePromise<Response>>(
    (rest, step) => (ctx, response) => {
      const answered = step.run(ctx, response)
      return isPromise(answered) ? answered.then((value) => rest(ctx, value)) : rest(ctx, answered)
    },
    (_ctx, response) => response,
  )
}

const noAnswer = (): Answer => undefined

/** Runs a composed list with one catch: a synchronous throw and a rejection both reach `caught`. */
export function run<C>(
  composed: Composed<C>,
  ctx: C,
  caught: (ctx: C, error: unknown) => MaybePromise<Answer>,
): MaybePromise<Answer> {
  let answer: MaybePromise<Answer>
  try {
    answer = composed(ctx, noAnswer)
  } catch (error) {
    return caught(ctx, error)
  }
  return isPromise(answer) ? answer.catch((error: unknown) => caught(ctx, error)) : answer
}

/** One pass of the request half; the pipeline step always answers, so the answer is a Response. */
export function runPass(ctx: PlanContext): MaybePromise<Response> {
  return run(ctx.context.plan.request, ctx, caught) as MaybePromise<Response>
}

async function caught(ctx: PlanContext, error: unknown): Promise<Response> {
  if (error === FALL_THROUGH) throw error
  const { errorsContext } = ctx.context
  const { request, event, url, state } = ctx
  if (!isRewrite(error)) return failed(errorsContext, error, request, event, url, ctx.api, state)
  try {
    return await rewritten(ctx, error)
  } catch (refused) {
    return failed(errorsContext, refused, request, event, url, true, state)
  }
}

/** The route rule of the request by its host as `ownRequestURL` gives it, which the tenant step may change. */
export function matchRules(
  { rules, baseURL, dev }: Pick<PlanFacts, "rules" | "baseURL" | "dev">,
  request: Request,
  url: URL,
  event: HamurEvent,
): RouteRuleMatch {
  const path = stripBase(url.pathname, baseURL)
  const matched =
    path === undefined
      ? { rule: {}, matches: [] }
      : rules.match(
          path,
          ruleRequest(request, url, () => ownRequestURL(event).hostname),
        )
  Object.assign(eventInternals(event), {
    routeRule: matched.rule,
    frozenRouteRule: undefined,
    cachePattern:
      dev && cachesAnswers(matched.rule)
        ? matched.matches.findLast((entry) => cachesAnswers(entry.rule))?.pattern
        : undefined,
  })
  return matched
}

/** Fills a target's leading `{env:NAME}` from the value `app/env.ts` read at start, for the key whose rule set it. */
const envTarget =
  (matched: RouteRuleMatch, kind: "redirect" | "proxy") =>
  (to: string): string =>
    fillEnvTarget(
      to,
      envValue,
      (name, reason) =>
        new DiagnosticError(HAMUR_E2482, {
          key: JSON.stringify(matched.matches.findLast((entry) => entry.rule[kind] !== undefined)?.pattern ?? ""),
          kind,
          name: JSON.stringify(name),
          reason,
        }),
    )

/** The stages `renderPage` runs, the `pages()` stage alone, ending in `notFound()`. */
const PAGES_ALONE = /* @__PURE__ */ pipeline(pages(), notFound())

const STAGE_BITS = /* @__PURE__ */ Object.fromEntries(STAGE_NAMES.map((name, index) => [name, 1 << index])) as Record<
  StageName,
  number
>

const fetchOf = (ctx: PlanContext) => (ctx.context.pageAsks.has(ctx.event) ? PAGES_ALONE : ctx.context.appFetch)

function rewriteTo(ctx: PlanContext, to: string, status?: number): MaybePromise<Response> {
  const { context, url, request, event, pass } = ctx
  const { baseURL, apiErrors } = context
  const visited = pass?.visited ?? [`${stripBase(url.pathname, baseURL) ?? url.pathname}${url.search}`]
  const path = rewriteQuery(rewriteTarget(to), url.search)
  if (visited.includes(path) || visited.length > MAX_REWRITES) {
    const loop = rewriteLoopError([...visited, path], 508)
    apiErrors.add(loop)
    throw loop
  }
  const target = new URL(`${url.origin}${baseURL.replace(/\/+$/, "")}${path}`)
  if (target.origin !== url.origin || stripBase(target.pathname, baseURL) === undefined)
    throw new DiagnosticError(HAMUR_E2109, { path, baseURL })
  const goOn = (body: BodyInit | null | undefined) => targetPass(ctx, target, path, visited, body, status)
  if (request.method === "GET" || request.method === "HEAD") return goOn(undefined)
  const { rawBody } = eventInternals(event)
  if (rawBody) return rawBody.then((bytes) => goOn(bytes as BodyInit | undefined))
  if (request.bodyUsed || request.body?.locked) throw alreadyRead()
  return goOn(request.body)
}

/** Answers `target`, whose app path is `path`, in a pass of its own. */
function targetPass(
  ctx: PlanContext,
  target: URL,
  path: string,
  visited: string[],
  body: BodyInit | null | undefined,
  status?: number,
): MaybePromise<Response> {
  const { context, request, event } = ctx
  const { baseURL, rules, targetRules, rewrittenPaths } = context
  const next = carryMarks(
    request,
    new Request(target, {
      method: request.method,
      headers: request.headers,
      signal: request.signal,
      ...(body ? { body, duplex: "half" } : {}),
    } as RequestInit),
  )
  keepCaller(request, next)
  event.request = next
  event.url = target
  event.params = {}
  if (status !== undefined) event.response.status = status
  const ruled = rules.match(
    stripBase(target.pathname, baseURL) ?? target.pathname,
    ruleRequest(next, target, () => ownRequestURL(event).hostname),
  )
  Object.assign(eventInternals(event), { routeRule: ruled.rule, frozenRouteRule: undefined })
  targetRules.set(event, ruled.rule)
  rewrittenPaths.set(event, { from: visited[0]!, to: path })
  const asked = new URL(next.url)
  return runPass(
    new PlanContext(
      context,
      next,
      asked,
      event,
      ctx.state,
      ruled,
      context.matchContext.find(asked.pathname, next.method),
      { visited: [...visited, path], entered: ctx.entered, bodyLimit: ctx.bodyLimit },
    ),
  )
}

const rewritten = (ctx: PlanContext, value: HamurRewrite) =>
  rewriteTo(ctx, rewriteAppPath(value, ctx.context.routes), value.status)

function origin(ctx: PlanContext): void {
  if (ctx.originChecked) return
  ctx.originChecked = true
  const { originCheck } = ctx.context
  if (originCheck) {
    ctx.api = true
    checkOrigin(ctx.event, ctx.rule, originCheck)
    ctx.api = false
  }
}

// Before the origin check, which it is exempt from: it reads no cookie
async function revalidated(ctx: PlanContext): Promise<Response | undefined> {
  if (ctx.revalidateTried) return undefined
  ctx.revalidateTried = true
  const { pass, event, below } = ctx
  const { runsStage, revalidate, setupContext, noStoreAnswers } = ctx.context
  const answer =
    pass || !runsStage("serverRoutes", event) ? undefined : revalidate?.(event, below, setupContext.revalidateSecret)
  if (!answer) return undefined
  ctx.api = true
  noStoreAnswers.add(event)
  return await answer
}

const lookUpFile = (ctx: PlanContext) =>
  staticStep(
    ctx.context.staticContext,
    ctx.request,
    ctx.event,
    ctx.url,
    ctx.rule,
    ctx.pass !== undefined,
    ctx.guardsFile,
  )

// A rewrite's target pass, the prerender and renderPage answer here
const forwards = (ctx: PlanContext) =>
  ctx.context.fallbackPrefix !== undefined &&
  !ctx.pass &&
  !isPrerender(ctx.request) &&
  !ctx.context.pageAsks.has(ctx.event)

const concrete = (ctx: PlanContext): boolean =>
  (ctx.concrete ??= ctx.context.runsStage("pages", ctx.event) && ctx.found.entry.concrete)

/** A route-rule cache may answer without rendering, so the page's path is noted here for `http.route`. */
function notePageRoute(event: HamurEvent, found: Found): void {
  const { page } = found
  if (page || !found.entry.malformed?.page) eventStage(event).route = page?.chain.at(-1)?.path
}

async function pageAnswer(ctx: PlanContext): Promise<Response> {
  const { event, rule, request, context } = ctx
  const { pageAsks, cacheContext, setupContext, errorsContext, documentContext, render } = context
  // A nonce page is rendered for its own request and never kept, so it neither reads nor refreshes an entry.
  const cached = requestNonce(event) || pageAsks.has(event) ? undefined : pageCache(cacheContext, rule, request)
  if (!requestNonce(event) && !keptInFunction(cacheContext, rule) && !skipsCaches(event) && !pageAsks.has(event))
    cacheContext.cdnAnswers.add(event)
  if (!cached) noteBypass(cacheContext, event, rule, request)
  if (cached && setupContext.metrics) notePageRoute(event, ctx.found)
  return await rendered(errorsContext, event, async () =>
    responseHooks(
      documentContext,
      await (cached
        ? runHandler(cached, event)
        : withSeedTags(
            cacheContext,
            event,
            () => render(event, rule),
            () =>
              implicitTags(askedPath(cacheContext, event), {
                route: routeName(cacheContext, event),
                layouts: true,
              }),
          )),
      event,
    ),
  )
}

async function runStage(
  stage: Composed<PlanContext>,
  ctx: PlanContext,
  next: () => Promise<Response>,
): Promise<Response> {
  return (await stage(ctx, next)) as Response
}

async function handlerRoute(ctx: PlanContext, match: ServerRouteMatch): Promise<Response | typeof NEXT_STAGE> {
  const { event, request, rule } = ctx
  const { setupContext, serverFunctionContext, cacheContext } = ctx.context
  const trace = sampledTrace(event)
  event.params = match.params
  if (setupContext.metrics || match.route.fn.websocket) eventStage(event).route = match.route.path
  const handler = routeHandler(serverFunctionContext, match.route)
  let cached =
    request.method === "GET" || request.method === "HEAD"
      ? routeCache(cacheContext, match.route, handler, rule, request)
      : handler
  if (cached !== handler && (await answersPerCaller(match.route))) cached = handler
  if (cached === handler && (request.method === "GET" || request.method === "HEAD") && !match.route.fn.websocket)
    noteBypass(cacheContext, event, rule, request)
  if (
    (request.method === "GET" || request.method === "HEAD") &&
    !keptInFunction(cacheContext, rule) &&
    !skipsCaches(event)
  )
    cacheContext.cdnAnswers.add(event)
  const answer = () =>
    withSeedTags(
      cacheContext,
      event,
      () => runHandler(cached, event),
      () => implicitTags(askedPath(cacheContext, event), { layouts: true }),
    )
  const work = setupContext.serverTiming ? () => timed(event, "handler", answer) : answer
  const answered = trace
    ? await inSpan(trace, `handler ${match.route.path}`, { "http.route": match.route.path }, work)
    : await work()
  return eventInternals(event).passedOn ? NEXT_STAGE : answered
}

async function runServerMiddleware(
  ctx: PlanContext,
  { setupContext, serverMiddleware, redirectAnswer }: PlanFacts,
): Promise<Response | undefined> {
  const { event, entered, url } = ctx
  const trace = sampledTrace(event)
  const middlewareStart = setupContext.serverTiming ? performance.now() : 0
  for (const entry of serverMiddleware) {
    if (entered.has(entry)) continue
    entered.add(entry)
    const work = async () => {
      try {
        return await runHandler(await loadHandler(entry), event, "next")
      } catch (error) {
        if (isRedirect(error)) return redirectAnswer(error, event, url)
        throw error
      }
    }
    const response = trace
      ? await inSpan(trace, `middleware ${entry.name}`, { "hamur.middleware": entry.name }, work)
      : await work()
    if (response) {
      if (setupContext.serverTiming) addServerTiming(event, "mw", performance.now() - middlewareStart)
      return response
    }
  }
  if (setupContext.serverTiming) addServerTiming(event, "mw", performance.now() - middlewareStart)
  return undefined
}

async function maintenanceStep(
  ctx: PlanContext,
  { noStoreAnswers, shownErrors, matchContext, serverFunctionContext, baseURL }: PlanFacts,
): Promise<Response | undefined> {
  const { event, url, below } = ctx
  const answer = await maintenanceAnswer(event, below, baseURL)
  if (answer) noStoreAnswers.add(event)
  if (answer instanceof Response) return answer
  if (answer) {
    shownErrors.add(answer)
    if (functionIdOf(matchContext, url.pathname) !== undefined)
      return withHeaders(
        functionReply(serverFunctionContext, event, "error", { error: answer }, 503, event.response.headers),
        corsHeaders(event.response.headers),
      )
    ctx.api = true
    throw answer
  }
  return undefined
}

async function limitRate(
  ctx: PlanContext,
  limit: Exclude<RouteRule["rateLimit"], false | undefined>,
): Promise<undefined> {
  ctx.api = true
  await limitByRule(
    ctx.event,
    limit,
    ctx.matched.matches.findLast((entry) => entry.rule.rateLimit !== undefined)!.pattern,
  )
  ctx.api = false
  return undefined
}

async function reroute(ctx: PlanContext, baseURL: string): Promise<Response | undefined> {
  const { url, below } = ctx
  const mapped = await rerouteInput(url, baseURL)
  if (mapped !== undefined && rewriteQuery(rewriteTarget(mapped), url.search) !== `${below}${url.search}`)
    return await rewriteTo(ctx, mapped)
  return undefined
}

async function ruleProxy(ctx: PlanContext, proxied: WeakSet<HamurEvent>): Promise<Response> {
  const { rule, event, matched, url } = ctx
  ctx.api = true
  proxied.add(event)
  return withHeaders(
    await proxy(event, ruleTarget(rule.proxy!, matched, "proxy", envTarget(matched, "proxy")), url, rule.bodyLimit),
    corsHeaders(event.response.headers),
  )
}

async function fallbackProxy(ctx: PlanContext, fallbackPrefix: string, proxied: WeakSet<HamurEvent>) {
  const { event, url, rule } = ctx
  ctx.api = true
  proxied.add(event)
  return withHeaders(
    await proxy(event, `${fallbackPrefix}${url.pathname}${url.search}`, url, rule.bodyLimit),
    corsHeaders(event.response.headers),
  )
}

async function earlyChecks(ctx: PlanContext): Promise<Response | undefined> {
  const endpoint = await revalidated(ctx)
  if (endpoint) return endpoint
  origin(ctx)
  return undefined
}

const always = (): boolean => true

const before = (group: Group, name: string, make: (facts: PlanFacts) => BeforeStep["run"]): StepRow => ({
  name,
  group,
  needed: always,
  make: (facts) => ({ name, kind: "before", run: make(facts) }),
})

const around = (group: Group, name: string, make: (facts: PlanFacts) => AroundStep["run"]): StepRow => ({
  name,
  group,
  needed: always,
  make: (facts) => ({ name, kind: "around", run: make(facts) }),
})

/** Every step of a request's way through the handler, in order; the stage groups run in the order of the app's pipeline function. */
export const STEP_ROWS: readonly StepRow[] = [
  before("open", "ready", ({ at, setupContext }) => async (ctx) => {
    at(ctx.event, "request")
    await ready(setupContext)
    return undefined
  }),
  before("tenant", "tenant", (facts) => async (ctx) => {
    if (ctx.pass) return undefined
    const { event, request } = ctx
    try {
      await resolveRequestTenant(facts.setupContext.tenants, event)
    } finally {
      const { admittedHost, ownOrigin } = eventInternals(event)
      if (admittedHost !== undefined || ownOrigin !== undefined) {
        ctx.matched = ctx.state.matched = matchRules(facts, request, ctx.url, event)
        ctx.rule = ctx.matched.rule
      }
      noteIsr(facts.cacheContext, event, ctx.rule, request)
    }
    return undefined
  }),
  before("tenant", "tenant gate", ({ setupContext }) => async (ctx) => {
    if (ctx.pass || isPrerender(ctx.request)) return undefined
    const gated = await setupContext.tenantSource?.gate?.(ctx.event)
    if (gated) return gated
    return undefined
  }),
  before("draft", "draft mode", ({ buildId, dev, baseURL }) => async (ctx) => {
    if (!ctx.pass && !isPrerender(ctx.request))
      await readDraftMode(ctx.event, { buildId: await buildId, dev, path: baseURL })
    return undefined
  }),
  before("entry", "prerender entries", (facts) => {
    const context = buildEntriesContext(facts)
    return (ctx) => entriesStep(context, ctx)
  }),
  before("entry", "prerender not found", (facts) => {
    const context = buildNotFoundMarkContext(facts)
    return (ctx) => notFoundMarkStep(context, ctx)
  }),
  before("entry", "prerender error page", (facts) => {
    const context = buildErrorMarkContext(facts)
    return (ctx) => errorMarkStep(context, ctx)
  }),
  before("entry", "prerender redirect page", (facts) => {
    const context = buildRedirectMarkContext(facts)
    return (ctx) => redirectMarkStep(context, ctx)
  }),
  before("entry", "dev task", (facts) => {
    const context = buildDevTaskContext(facts)
    return (ctx) => devTaskStep(context, ctx)
  }),
  before("entry", "cron", (facts) => {
    const context = buildCronContext(facts)
    return (ctx) => cronStep(context, ctx)
  }),
  before("entry", "mcp metadata", (facts) => {
    const context = buildMcpMetadataContext(facts)
    return (ctx) => mcpMetadataStep(context, ctx)
  }),
  before("request hook", "request hook", (facts) => {
    const context = buildRequestHookContext(facts)
    return (ctx) => requestHookStep(context, ctx)
  }),
  before("access", "access rules", ({ accessContext, runsStage, staticContext }) => async (ctx) => {
    const { request, event, url, rule, below } = ctx
    const { files, builtAssets, builtBaseURL } = staticContext
    const asked = ruleRequest(request, url, () => ownRequestURL(event).hostname)
    const setApi = (value: boolean) => {
      ctx.api = value
    }
    const access = accessStep(accessContext, request, event, rule, below, asked, setApi)
    // Under a base moved at run time the server's own files also answer below the build's base, where the rules hold as well.
    const builtFile =
      files && builtAssets && url.pathname.startsWith(builtAssets)
        ? accessStep(accessContext, request, event, rule, stripBase(url.pathname, builtBaseURL), asked, setApi)
        : undefined
    await builtFile?.check(true)
    ctx.guardsFile = access.guardsFile || builtFile?.guardsFile === true
    if (access.fileDecides && runsStage("staticFiles", event)) {
      const lookedUp = (ctx.lookedUp = { file: await lookUpFile(ctx), taken: false })
      try {
        await access.check(lookedUp.file !== undefined)
      } catch (error) {
        await lookedUp.file?.body?.cancel()
        throw error
      }
    } else await access.check(false)
    return undefined
  }),
  // The default pipeline checks the origin at its place in routeRules(); any other fetch may answer first, so it is checked here.
  before(
    "early",
    "early checks",
    () => (ctx) =>
      fetchOf(ctx) === defaultPipeline || SAFE_METHODS.has(ctx.request.method) ? undefined : earlyChecks(ctx),
  ),
  before("pipeline", "pipeline", () => async (ctx) => {
    const { request, event } = ctx
    const { stages } = ctx.context.plan
    const unbind = bindSteps(event, (name, next) => {
      const bit = STAGE_BITS[name]
      if (ctx.ran & bit) throw new DiagnosticError(HAMUR_E2110, { stage: name })
      ctx.ran |= bit
      return runStage(stages[name], ctx, next)
    })
    try {
      const answer = await fetchOf(ctx)(request, { event, waitUntil: (promise) => event.waitUntil(promise) })
      if (!(answer instanceof Response))
        throw new DiagnosticError(HAMUR_E2111, { type: answer === null ? "null" : typeof answer })
      return answer
    } finally {
      unbind()
      if (ctx.lookedUp && !ctx.lookedUp.taken) await ctx.lookedUp.file?.body?.cancel().catch(() => {})
    }
  }),

  before("staticFiles", "public file", ({ log, assetAnswers, fileCsp, fileAnswers }) => async (ctx) => {
    const { lookedUp, event } = ctx
    const file = lookedUp ? lookedUp.file : await lookUpFile(ctx)
    if (lookedUp) lookedUp.taken = true
    if (file) {
      if (log.requestLog) assetAnswers.add(event)
      if (fileCsp) fileAnswers.add(event)
      return file
    }
    return undefined
  }),

  before(
    "routeRules",
    "maintenance",
    (facts) => (ctx) =>
      facts.maintenance && !ctx.pass && !isPrerender(ctx.request) && !facts.pageAsks.has(ctx.event)
        ? maintenanceStep(ctx, facts)
        : undefined,
  ),
  before("routeRules", "cors", () => (ctx) => {
    const { rule } = ctx
    if (!rule.cors || ctx.pass) return undefined
    const preflight = answerCors(ctx.event, corsPlan(rule.cors === true ? {} : rule.cors))
    if (preflight) return preflight
    return undefined
  }),
  before(
    "routeRules",
    "rate limit",
    () => (ctx) =>
      ctx.rule.rateLimit && !ctx.pass && !isPrerender(ctx.request) ? limitRate(ctx, ctx.rule.rateLimit) : undefined,
  ),
  before("routeRules", "body limit", () => (ctx) => {
    const { rule, event } = ctx
    if (rule.bodyLimit !== undefined) eventInternals(event).maxBodySize = rule.bodyLimit
    else if (ctx.pass) eventInternals(event).maxBodySize = ctx.bodyLimit
    return undefined
  }),
  around("routeRules", "deadline", () => (ctx, next) => {
    if (ctx.rule.timeout !== undefined && !ctx.pass) armDeadline(ctx.event, ctx.rule.timeout)
    return withinDeadline(ctx.event, Promise.resolve(next()))
  }),
  before("routeRules", "revalidation endpoint", () => revalidated),
  before("routeRules", "origin check", () => (ctx) => {
    origin(ctx)
    return undefined
  }),
  before("routeRules", "redirects file", ({ redirects, caseSensitive }) => (ctx) => {
    const { below, isData, pass, event } = ctx
    const listed =
      redirects?.size && below !== undefined && !isData && !pass
        ? redirects.get(redirectKey(below, caseSensitive))
        : undefined
    if (!listed) return undefined
    const headers = locationHeaders(listed.to, corsHeaders(event.response.headers))
    return new Response(null, { status: listed.status, headers })
  }),
  before("routeRules", "rule redirect", () => (ctx) => {
    const { rule, matched, url, event } = ctx
    if (!rule.redirect || ctx.isData || ctx.pass) return undefined
    const { to, status } = ruleRedirect(matched, url.search, envTarget(matched, "redirect"))!
    return new Response(null, { status, headers: locationHeaders(to, corsHeaders(event.response.headers)) })
  }),
  before(
    "routeRules",
    "reroute",
    ({ baseURL }) =>
      (ctx) =>
        !ctx.pass && !ctx.isData ? reroute(ctx, baseURL) : undefined,
  ),
  before(
    "routeRules",
    "rule rewrite",
    () => (ctx) => (ctx.rule.rewrite && !ctx.isData ? rewriteTo(ctx, ruleRewrite(ctx.matched)!) : undefined),
  ),
  before(
    "routeRules",
    "rule proxy",
    ({ proxied }) =>
      (ctx) =>
        ctx.rule.proxy && !ctx.isData ? ruleProxy(ctx, proxied) : undefined,
  ),

  before("middleware", "middleware origin check", ({ at }) => (ctx) => {
    origin(ctx)
    ctx.api = true
    at(ctx.event, "middleware")
    return undefined
  }),
  before(
    "middleware",
    "server middleware",
    (facts) => (ctx) =>
      facts.serverMiddleware.length || facts.setupContext.serverTiming ? runServerMiddleware(ctx, facts) : undefined,
  ),
  around("middleware", "request list", ({ steps, baseURL, caseSensitive, redirectAnswer }) => (ctx, next) => {
    if (!steps.length) return next()
    const { event, url, entered } = ctx
    const trace = sampledTrace(event)
    return runRequestList(event, {
      steps,
      pathname: url.pathname,
      baseURL,
      caseSensitive,
      entered,
      rest: next as () => Promise<Response>,
      answer: (value) =>
        isRewrite(value)
          ? rewritten(ctx, value)
          : isRedirect(value)
            ? redirectAnswer(value, event, url)
            : toResponse(value, event),
      after: (response, before) => withAddedHeaders(response, event, before),
      run: (step, work) =>
        trace
          ? inSpan(trace, `middleware ${step.name}`, { "hamur.middleware": step.name }, work)
          : Promise.resolve().then(work),
    })
  }),

  before("serverRoutes", "revalidation endpoint", () => revalidated),
  before("serverRoutes", "route origin check", ({ at }) => (ctx) => {
    origin(ctx)
    ctx.api = true
    at(ctx.event, "route")
    return undefined
  }),
  before("serverRoutes", "server component", ({ serverComponentContext }) => (ctx) => {
    const { event, request, rule, below } = ctx
    const component = serverComponentNameOf(below)
    if (component !== undefined) return serverComponentRoute(serverComponentContext, event, request, component, rule)
    const island = serverIslandNameOf(below)
    if (island !== undefined) return serverIslandRoute(serverComponentContext, event, request, island, rule)
    return undefined
  }),
  before(
    "serverRoutes",
    "endpoints",
    ({
      webManifest,
      siteOf,
      siteDefaults,
      baseURL,
      openapi,
      serverRoutes,
      graphql,
      synced,
      syncedHooks,
      devTasks,
      taskEndpoint,
    }) =>
      (ctx) => {
        const { request, event, below } = ctx
        const reads = request.method === "GET" || request.method === "HEAD"
        if (webManifest && reads && below === `/${MANIFEST_FILE}`) {
          const body = manifestBody(webManifest, siteOf(event) ?? siteDefaults, baseURL)
          return new Response(request.method === "HEAD" ? null : body, { headers: { "content-type": MANIFEST_TYPE } })
        }
        if (openapi && reads && below === openapi.path) return openapi.serve(event, serverRoutes, baseURL)
        if (openapi?.ui && reads && below === openapi.ui.path) return openapi.ui.serve(event, baseURL)
        if (graphql && below === graphql.path) return graphql.serve(event)
        if (synced && request.method === "GET" && below === synced.path) {
          eventStage(event).route = synced.path
          return upgradeSocket(event, syncedHooks(), "same")
        }
        const taskAnswer = devTasks ? undefined : taskEndpoint(event, below ?? "")
        if (taskAnswer) return taskAnswer
        return undefined
      },
  ),
  before("serverRoutes", "handler route", () => (ctx) => {
    const { found, request, state } = ctx
    const { terminal } = found
    if (terminal.kind === "malformed") throw createError({ status: 400 })
    if (terminal.kind !== "handler") return undefined
    if (terminal.negotiates) {
      state.negotiated = true
      if (acceptsHtml(request)) return undefined
    }
    return handlerRoute(ctx, { route: terminal.route, params: found.params })
  }),
  before("serverRoutes", "method not allowed", () => (ctx) => {
    const { request, rule, event, state } = ctx
    const { terminal } = ctx.found
    if (terminal.kind !== "options" && terminal.kind !== "not allowed") return undefined
    if (terminal.kind === "not allowed" && terminal.negotiates) {
      state.negotiated = true
      if (acceptsHtml(request)) return undefined
    }
    event.response.headers.set(
      "allow",
      terminal.kind === "not allowed" && rule.cors ? terminal.allowWithOptions : terminal.allow,
    )
    if (terminal.kind === "options" && !rule.cors)
      return new Response(null, { status: 204, headers: new Headers(event.response.headers) })
    throw createError({ status: 405 })
  }),
  before("serverRoutes", "server function", ({ at, matchContext, serverFunctionContext }) => (ctx) => {
    ctx.api = false
    at(ctx.event, "render")
    const functionId = functionIdOf(matchContext, ctx.url.pathname)
    if (functionId !== undefined) return serverFunction(serverFunctionContext, ctx.event, functionId)
    return undefined
  }),

  before("pages", "page origin check", ({ at }) => (ctx) => {
    origin(ctx)
    ctx.api = false
    at(ctx.event, "render")
    return undefined
  }),
  before("pages", "lower-case redirect", ({ caseSensitive, baseURL }) => (ctx) => {
    if (caseSensitive) return undefined
    const { lowerCased } = ctx.found
    if (!lowerCased) return undefined
    if (ctx.pass) return rewriteTo(ctx, stripBase(lowerCased, baseURL)!)
    const to = redirectTarget(`${lowerCased}${ctx.url.search}`)
    return new Response(null, { status: 301, headers: locationHeaders(to, ctx.event.response.headers) })
  }),
  before("pages", "trailing slash redirect", () => (ctx) => {
    if (ctx.pass) return undefined
    const { slashed } = ctx.found
    if (!slashed) return undefined
    const to = redirectTarget(`${slashed}${ctx.url.search}`)
    return new Response(null, { status: 308, headers: locationHeaders(to, ctx.event.response.headers) })
  }),
  before("pages", "page match", ({ matchContext, fallingThrough }) => (ctx) => {
    const { url, event, request, found } = ctx
    const { entry } = found
    if (
      !entry.concrete &&
      (fallingThrough.has(event) ||
        (forwards(ctx) && !ctx.state.negotiated) ||
        !pageMayAnswer(matchContext, request, url))
    )
      return NEXT_STAGE
    if (entry.malformed?.page) throw createError({ status: 400 })
    if (!found.page) return NEXT_STAGE
    return undefined
  }),
  before(
    "pages",
    "form post",
    ({ formContext }) =>
      (ctx) =>
        ctx.request.method !== "GET" && ctx.request.method !== "HEAD"
          ? post(formContext, ctx.event, ctx.rule)
          : undefined,
  ),
  before("pages", "page", () => pageAnswer),

  before("notFound", "not found origin check", ({ at }) => (ctx) => {
    origin(ctx)
    at(ctx.event, "render")
    return undefined
  }),
  before(
    "notFound",
    "fallback proxy",
    ({ fallbackPrefix, proxied }) =>
      (ctx) =>
        forwards(ctx) && !concrete(ctx) && !ctx.state.negotiated
          ? fallbackProxy(ctx, fallbackPrefix!, proxied)
          : undefined,
  ),
  before("notFound", "fall through", ({ fallingThrough }) => (ctx) => {
    if (fallingThrough.has(ctx.event) && !concrete(ctx)) throw FALL_THROUGH
    return undefined
  }),
  before("notFound", "not found", ({ matchContext, runsStage, errorsContext, documentContext, render }) => (ctx) => {
    const { event, request, url, rule } = ctx
    if (!concrete(ctx) && !pageMayAnswer(matchContext, request, url)) {
      ctx.api = true
      throw createError({ status: 404 })
    }
    if (request.method !== "GET" && request.method !== "HEAD") throw createError({ status: 404 })
    if (runsStage("pages", event)) return pageAnswer(ctx)
    if (ctx.found.entry.malformed?.page) throw createError({ status: 400 })
    if (!ctx.found.page) return pageAnswer(ctx)
    return rendered(errorsContext, event, async () =>
      responseHooks(documentContext, await render(event, rule, false, undefined, false, true), event),
    )
  }),
]

const keptByNone = (response: Response, { cdnCacheHeader, cdnTagHeader }: PlanFacts) =>
  withHeaders(response, [
    ["cache-control", "private, no-store"],
    ...[
      ...new Set([
        ...CDN_CACHE_HEADERS,
        ...(cdnCacheHeader ? [cdnCacheHeader.toLowerCase()] : []),
        ...(cdnTagHeader ? [cdnTagHeader] : []),
      ]),
    ].map((name): [string, false] => [name, false]),
  ])

const answerStep = (segment: Segment, name: string, run: AnswerStep["run"]): AnswerStep => ({ name, segment, run })

/** The answer half, in order: settle the answer, dress its headers, the `beforeResponse` hook, finish the request. */
export const ANSWER_STEPS: readonly AnswerStep[] = [
  answerStep("settle", "sessions", ({ context, request, event, state }, response) =>
    withSessionsWritten(context.errorsContext, response, request, event, state),
  ),
  answerStep("settle", "principal", ({ event }, response) => withPrincipal(event, response)),
  answerStep("settle", "head", ({ request }, response) => withoutBodyForHead(request, response)),
  answerStep("settle", "pretty json", ({ context, request }, response) =>
    context.dev ? prettyJson(response, request) : response,
  ),
  answerStep("settle", "sent", ({ context, event }, response) => {
    context.sent.add(event)
    return response
  }),

  answerStep("dress", "cdn cache control", ({ context, event, request, state }, response) =>
    cdnCacheControl(context.cdnContext, response, event, request, context.targetRules.get(event) ?? state.matched.rule),
  ),
  answerStep("dress", "bypass status", ({ event }, response) => withBypassStatus(response, event)),
  answerStep("dress", "build id", ({ context, below }, response) =>
    !context.dev && runsCode(below)
      ? context.buildId.then((id) => withHeaders(response, [[BUILD_HEADER, id]]))
      : response,
  ),
  answerStep("dress", "negotiated vary", ({ state }, response) =>
    state.negotiated ? withHeaders(response, [["vary", varyAccept(response.headers.get("vary"))]]) : response,
  ),
  answerStep("dress", "security headers", ({ context }, response) =>
    withSecurityHeaders(context.responseContext, response),
  ),
  answerStep("dress", "mcp challenge", ({ context, event, url }, response) => {
    const { mcpMetadata, baseURL } = context
    if (!mcpMetadata || response.status !== 401 || response.headers.has("www-authenticate")) return response
    const challenge = mcpMetadata.challenge(event, url.pathname, baseURL)
    return challenge ? withHeaders(response, [["www-authenticate", challenge]]) : response
  }),
  answerStep("dress", "file csp", ({ context, event }, response) => {
    const { fileCsp, fileAnswers, cspHeader, reportingHeader } = context
    if (
      fileCsp &&
      fileAnswers.has(event) &&
      !response.headers.has("content-security-policy") &&
      !response.headers.has(cspHeader!)
    )
      return withHeaders(response, [[cspHeader!, fileCsp], ...reportingHeader])
    return response
  }),
  answerStep("dress", "rule headers", ({ context, event, state }, response) => {
    const { noStoreAnswers, runsStage, targetRules } = context
    if (noStoreAnswers.has(event) || !runsStage("routeRules", event)) return response
    const targetRule = targetRules.get(event)
    return withHeaders(
      response,
      mergedVary(response, [...ruleHeaders(state.matched.rule), ...(targetRule ? ruleHeaders(targetRule) : [])]),
    )
  }),
  answerStep("dress", "robots", ({ context, event }, response) =>
    context.siteOf(event)?.indexable === false && /^text\/html/i.test(response.headers.get("content-type") ?? "")
      ? withHeaders(response, [["x-robots-tag", NOINDEX_VALUE]])
      : response,
  ),
  answerStep("dress", "session header use", ({ event }, response) => withSessionHeaderUse(response, event)),
  answerStep("dress", "nonce", ({ context, event, state, url }, response) =>
    hasNonce(response)
      ? withNoStore(
          context.responseContext,
          response,
          context.targetRules.get(event) ?? state.matched.rule,
          url.pathname,
        )
      : response,
  ),
  answerStep("dress", "shell", ({ context, event }, response) => {
    if (!context.shellAnswers.has(event)) return response
    const { cdnCacheHeader } = context
    return withHeaders(response, [
      ["cache-control", "private, no-store"],
      ...[...new Set([...CDN_CACHE_HEADERS, ...(cdnCacheHeader ? [cdnCacheHeader.toLowerCase()] : [])])].map(
        (name): [string, false] => [name, false],
      ),
    ])
  }),
  answerStep("dress", "answered", ({ event }, response) => {
    eventInternals(event).answer.answered = true
    return response
  }),
  answerStep("dress", "cdn tags", ({ context, event, request, state }, response) => {
    state.mayKeep = cdnMayKeep(context.cdnContext, event)
    return state.mayKeep ? withCdnTags(context.cdnContext, response, event, request) : keptByNone(response, context)
  }),
  answerStep("dress", "etag", ({ context, event, request }, response) =>
    withETag(context.responseContext, response, event, request),
  ),

  answerStep("hook", "before response hook", async ({ context, event }, response) => {
    await context.hooks
      .callHook("beforeResponse", event, response)
      .catch((error) => report(context.errorsContext, error, event, "hook", { handled: false }))
    return response
  }),
  // A read while the hook ran could still leave the caches, since no header was sent; one after this cannot.
  answerStep("hook", "kept after the hook", ({ context, event, state }, response) =>
    state.mayKeep && !cdnMayKeep(context.cdnContext, event) ? keptByNone(response, context) : response,
  ),

  answerStep("finish", "storable", ({ context, event }, response) => {
    eventInternals(event).answer.storable = isStorable(context.cdnContext, response)
    return response
  }),
  answerStep("finish", "request log", ({ context, event, request, url, state }, response) => {
    const { log, assetAnswers, devFetchLog, matchContext } = context
    const { requestLog } = log
    if (
      !state.warmup &&
      requestLog?.wants(url.pathname, assetAnswers.has(event)) &&
      !(devFetchLog && hasFetchRecord(request))
    )
      requestLog.write(
        event,
        response,
        state.start,
        routeOf(matchContext, request),
        functionLabelOf(matchContext, url.pathname),
      )
    return response
  }),
  answerStep("finish", "server timing", ({ context, event, state }, response) =>
    context.setupContext.serverTiming && response.status !== 101
      ? withServerTiming(response, event, state.start)
      : response,
  ),
  answerStep("finish", "metrics", ({ context, event, request, state }, response) => {
    const { counted, start } = state
    counted?.end(request.method, eventStage(event).route, response.status, (performance.now() - start) / 1000)
    if (counted && context.lifetime === "request") event.waitUntil(counted.flush())
    return response
  }),
  answerStep("finish", "request span", ({ context, event, request, state }, response) =>
    state.trace?.span
      ? endRequestSpan(context.tracingContext, state.trace.span, event, request, response, state.platform)
      : response,
  ),
  answerStep("finish", "request id", ({ context, event }, response) => {
    const { requestIdHeader } = context.telemetry
    const id = peekRequestId(event)
    if (id !== undefined && response.status !== 101 && !response.headers.has(requestIdHeader))
      return withHeaders(response, [[requestIdHeader, id]])
    return response
  }),
  answerStep("finish", "log flush", ({ context, event }, response) => {
    const { log } = context
    if (log.dirty) {
      log.dirty = false
      event.waitUntil(log.logger.flush())
    }
    return response
  }),
  answerStep("finish", "after response hook", ({ context, event }, response) => {
    event.waitUntil(
      Promise.resolve()
        .then(() => context.hooks.callHook("afterResponse", event, response))
        .catch((error) => report(context.errorsContext, error, event, "hook", { handled: false })),
    )
    return response
  }),
  answerStep("finish", "deadline body", ({ event }, response) =>
    eventInternals(event).deadline ? timedBody(event, response) : response,
  ),
  answerStep("finish", "after work", ({ event, request, state }, response) =>
    holdAfterWork(event, isStreamBody(response) && response.body !== null)
      ? afterSent(event, request, response, state.platform)
      : response,
  ),
  answerStep("finish", "network mark", ({ context, event }, response) => {
    if (context.proxied.has(event)) markNetworkAnswer(response)
    return response
  }),
]

/** The one plan every request runs: the request half, each stage group, the answer half and its finish, each composed once. */
export function makePlan(facts: PlanFacts): RoutePlan {
  const rows = STEP_ROWS.filter((row) => row.needed(facts))
  const groupOf = (taken: (group: Group) => boolean) =>
    compose(rows.filter((row) => taken(row.group)).map((row) => row.make(facts)))
  const stageGroups = new Set<Group>(STAGE_NAMES)
  return {
    request: groupOf((group) => !stageGroups.has(group)),
    stages: Object.fromEntries(STAGE_NAMES.map((name) => [name, groupOf((group) => group === name)])) as Record<
      StageName,
      Composed<PlanContext>
    >,
    answer: composeAnswer(ANSWER_STEPS.filter((step) => step.segment !== "finish")),
    finish: composeAnswer(ANSWER_STEPS.filter((step) => step.segment === "finish")),
  }
}
