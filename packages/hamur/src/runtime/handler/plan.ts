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
import { defaultPipeline } from "../../pipeline/index.ts"
import { mayRunHook } from "../../hooks/index.ts"
import { bindSteps, STAGE_NAMES, stageOrder, type StageName } from "../../pipeline/stages.ts"
import { holdAfterWork } from "../../server/after.ts"
import {
  ANSWER_PLACES,
  ask,
  noAnswerSteps,
  SEGMENTS,
  type AnswerMasks,
  type AnswerStepName,
  type Segment,
} from "../../server/answer-mask.ts"
import { withPrincipal } from "../../server/authz/expose.ts"
import { alreadyRead } from "../../server/body.ts"
import { implicitTags } from "../../server/cache-tag.ts"
import { notePlatformKept, withBypassStatus } from "../../server/cache.ts"
import { corsHeaders, answerCors } from "../../server/cors.ts"
import { corsPlan } from "../../shared/cors-plan.ts"
import { requestNonce } from "../../server/csp.ts"
import { armDeadline, withinDeadline } from "../../server/deadline.ts"
import { peekAppKey } from "../../server/crypto/app-key.ts"
import { readDraftMode, skipsCaches, type DraftBuild } from "../../server/draft.ts"
import type { ErrorPhase } from "../../server/error-context.ts"
import { DEFAULT_MAX_BODY_SIZE, eventInternals, eventStage, type HamurEvent } from "../../server/event.ts"
import { hasFetchRecord } from "../../server/fetch-log.ts"
import { markNetworkAnswer } from "../../server/fetch.ts"
import { acceptsHtml, runHandler, toResponse } from "../../server/handler.ts"
import { maintenanceAnswer } from "../../server/maintenance.ts"
import { originCheck as checkOrigin, SAFE_METHODS } from "../../server/origin.ts"
import { limitByRule } from "../../server/rate-limit.ts"
import { loadHandler, type ServerRouteMatch } from "../../server/routes.ts"
import type { ServerMetrics } from "../../server/telemetry/metrics.ts"
import { keepCaller, peekRequestId } from "../../server/telemetry/request-id.ts"
import { endSessions } from "../../server/session.ts"
import { addServerTiming } from "../../server/telemetry/server-timing.ts"
import { isStreamBody, inSpan, type TraceState } from "../../server/telemetry/trace.ts"
import { resolveRequestTenant } from "../../server/tenant-source.ts"
import { ownRequestURL } from "../../server/utils.ts"
import { upgradeSocket } from "../../server/websocket.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2109 } from "../../shared/diagnostics/server/HAMUR_E2109.ts"
import { HAMUR_E2110 } from "../../shared/diagnostics/server/HAMUR_E2110.ts"
import { HAMUR_E2111 } from "../../shared/diagnostics/server/HAMUR_E2111.ts"
import { HAMUR_E2170 } from "../../shared/diagnostics/server/HAMUR_E2170.ts"
import { HAMUR_E2482 } from "../../shared/diagnostics/server/HAMUR_E2482.ts"
import { fillEnvTarget } from "../../shared/env-ref.ts"
import { MANIFEST_FILE, manifestBody, MANIFEST_TYPE } from "../../shared/manifest.ts"
import { hasNonce, carryMarks } from "../../shared/prerender.ts"
import { redirectKey } from "../../shared/redirects.ts"
import { getReroute, rerouteInput } from "../../shared/reroute.ts"
import { appliesToRequest, appliesWithin } from "../../shared/route-match.ts"
import {
  cachesAnswers,
  rewriteQuery,
  RULE_METHODS,
  ruleRedirect,
  ruleRewrite,
  ruleTarget,
  type RouteRuleMatch,
  type ScopedRules,
} from "../../shared/route-rules.ts"
import { CDN_CACHE_HEADERS } from "../../shared/shells.ts"
import { locationHeaders, redirectTarget, stripBase, rewriteTarget } from "../../shared/url.ts"
import { envValue } from "../env.ts"
import { ruleRequest } from "../rule-request.ts"
import { serverComponentNameOf } from "../server-components.ts"
import { serverIslandNameOf } from "../server-islands.ts"
import { runRequestList, type RequestStep } from "../server-root.ts"
import { accessStep } from "./access.ts"
import {
  pageCache,
  keptInFunction,
  noteBypass,
  withSeedTags,
  askedPath,
  routeName,
  routeCache,
  answersPerCaller,
} from "./cache.ts"
import { cdnCacheControl, cdnMayKeep, isStorable, sharedPastRule, withCdnTags } from "./cdn.ts"
import { buildCronContext, cronStep } from "./cron.ts"
import { buildDevTaskContext, devTaskStep } from "./dev-task.ts"
import { NOINDEX_VALUE, responseHooks } from "./document.ts"
import { buildEntriesContext, entriesStep } from "./entries.ts"
import { buildErrorMarkContext, errorMarkStep } from "./error-mark.ts"
import { FALL_THROUGH, withSessionsWritten, report, rendered, failed } from "./errors.ts"
import { post } from "./form.ts"
import type { Found, PlanEntry, Terminal } from "./find.ts"
import { runsCode, functionLabelOf, functionIdOf, pageMayAnswer, routeOf } from "./match.ts"
import { buildMcpMetadataContext, mcpMetadataStep } from "./mcp-metadata.ts"
import { noteFile, noteKeptByCdnAlone, noteNegotiated, noteProxied, type RequestNotes } from "./notes.ts"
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
import type { HandlerParts } from "./parts.ts"
import { serverComponentRoute, serverIslandRoute } from "./server-component.ts"
import { functionReply, JSON_TYPE, routeHandler, serverFunction } from "./server-function.ts"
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

export type Group =
  "rules" | "open" | "tenant" | "draft" | "entry" | "request hook" | "access" | "early" | "pipeline" | StageName

/** Who runs a plan, and whether for a rewrite's target. */
export interface Mode {
  from: "request" | "renderPage" | "prerender"
  target: boolean
  /** Its place in the plans of an entry. */
  index: number
}

const modesOf = (from: Mode["from"], index: number): { first: Mode; target: Mode } => ({
  first: { from, target: false, index },
  target: { from, target: true, index: index + 1 },
})

export const MODES: Record<Mode["from"], { first: Mode; target: Mode }> = {
  request: /* @__PURE__ */ modesOf("request", 0),
  renderPage: /* @__PURE__ */ modesOf("renderPage", 2),
  prerender: /* @__PURE__ */ modesOf("prerender", 4),
}

type AnswerHalf<C> = (ctx: C, response: Response) => MaybePromise<Response>

/** What the start settled, made once setup and the plugins are done and again when a hook gains its first listener or loses its last. */
export interface PlanFacts extends HandlerParts {
  /** The build id. */
  build: string
  /** The error of a failed start. */
  startError: { error: unknown } | undefined
  /** The app has its own `fetch`, so its stages may stand in another order, and one of them may be missing. */
  custom: boolean
  /** The stages in their order; absent where the app's own code runs them. */
  order: readonly StageName[] | undefined
  /** The hooks a request may have to call. */
  hooked: { request: boolean; beforeResponse: boolean; afterResponse: boolean }
  tenants: boolean
  appKey: boolean
  draftBuild: DraftBuild
  /** `app/reroute.ts` has an `input`. */
  reroutes: boolean
  bodyLimit: number
  /** Every row and every answer step is in every plan. */
  everything: boolean
  /** Keeps the plans of the paths whose entry is not known before their stages ask. */
  unknown: Pick<PlanEntry, "methods" | "plans">
  /** The headers of a JSON answer whose request set none; absent where a security header is one an answer step reads or writes. */
  prepared: Headers | undefined
  /** The facts as they are now, for the answer half of a request that began under earlier ones. */
  latest: () => PlanFacts
}

/** What a plan is composed for; `entry` and `terminal` are absent where only the request tells them. */
export interface PlanRoute {
  entry: PlanEntry | undefined
  method: string
  terminal: Terminal | undefined
  /** A public file may answer its requests; without one no step looks a file up. */
  file: boolean
  /** The route rules that may match its requests. */
  rules: ScopedRules
  /** The steps of the request list that may run for them, and those among them that always do. */
  list: { steps: readonly RequestStep[]; always: ReadonlySet<RequestStep> }
}

/** What an error thrown from a step on is answered and reported as; without `api` it stays as the stage before left it. */
interface Marks {
  phase: ErrorPhase
  api?: boolean
}

/** One row of the list: where it stands, when a plan has it, and the step made with what the start already knows. */
export interface StepRow {
  name: string
  group: Group
  /** The modes it exists in. */
  runs(mode: Mode): boolean
  /** Whether a plan needs it: false only where the start or the entry proves that it would let every request go on. */
  needed(facts: PlanFacts, route: PlanRoute, mode: Mode): boolean
  marks: Marks | undefined
  make(facts: PlanFacts, mode: Mode): PlanStep
}

export interface AnswerStep<C = PlanContext> {
  name: string
  segment: Segment
  run(ctx: C, response: Response): MaybePromise<Response>
}

/**
 * Whether a plan asks for an answer step before the request runs: `false` where the step reads what only a request writes, whose
 * writer calls `ask`, and `"foreign"` for each answer but one made with the prepared headers, whose own have nothing the step looks for.
 */
export type Need = boolean | "foreign"

export interface AnswerRow<C = PlanContext> extends AnswerStep<C> {
  name: AnswerStepName
  /** Its bit in the mask of its segment. */
  bit: number
  needed(facts: PlanFacts, route: PlanRoute): Need
}

/** What runs when every step let the request go on. */
export type Tail<C> = (ctx: C) => MaybePromise<Answer>
export type Composed<C> = (ctx: C, tail: Tail<C>) => MaybePromise<Answer>

export interface RoutePlan {
  route: PlanRoute
  /** The names of its steps in order, those of the answer half after those of the request half. */
  steps: readonly string[]
  request: Composed<PlanContext>
  /** Each stage by itself, where the app's own `fetch` calls them. */
  stages: Record<StageName, Composed<PlanContext>> | undefined
  /** The answer steps it asks for. */
  asked: AnswerMasks
  /** Those it asks for when the answer is foreign. */
  foreign: AnswerMasks
  /** No app code reads a handler's answer before the answer half does, so it may be made with the prepared headers. */
  prepares: boolean
  /** The stages after a handler that always answers, composed once such a handler passed a request on. */
  rest: Composed<PlanContext> | undefined
}

/** The plans of an entry, by mode, method and whether a public file may answer, for the facts they were composed with. */
export interface EntryPlans {
  facts: PlanFacts
  modes: Array<Map<string, RoutePlan> | undefined>
}

/** What a target pass carries; `entered` holds the request steps and server middleware already run, `bodyLimit` the limit before any rule's. */
export interface TargetPass {
  visited: string[]
  entered: Set<object>
  bodyLimit: number
  /** The pass one of whose stages waits for this one; absent where that pass had settled with the rewrite. */
  within: PlanContext | undefined
}

/** What the answer of a request is made with beside its event; `matched` is the request's own rule, not a rewrite target's, `NO_RULE` until its plan has it. */
export interface AnswerState extends RequestNotes {
  matched: RouteRuleMatch
  platform: Platform
  trace: TraceState | undefined
  warmup: boolean
  counted: ServerMetrics | undefined
  start: number
  /** No cache outside the app may keep the answer, and its headers say so. */
  keptByNone?: boolean
  /** The answer steps the plans of its passes and what ran so far ask for, and those they ask for when the answer is foreign. */
  masks: AnswerMasks
  foreign: AnswerMasks
}

/** One pass of a request through the plan; a rewrite's target pass has its own, sharing the event and the answer state. */
export class PlanContext {
  context: PlanFacts
  mode: Mode
  plan: RoutePlan
  request: Request
  /** The URL the pass answers; no step writes on it. */
  url: URL
  event: HamurEvent
  state: AnswerState
  matched: RouteRuleMatch
  rule: RouteRule
  found: Found
  pass: TargetPass | undefined
  bodyLimit: number
  api: boolean
  originChecked: boolean
  revalidateTried: boolean
  lookedUp: { file: Response | undefined; taken: boolean } | undefined
  /** An access rule covers a file that answers the path, so the file's answer is `private`. */
  guardsFile: boolean
  ran: number
  concrete: boolean | undefined
  /** Its stages have settled, in a plan whose app code may still go on. */
  closed: boolean
  /** A target pass took the request over. */
  rewritten: boolean
  #entered: Set<object> | undefined

  constructor(
    context: PlanFacts,
    mode: Mode,
    request: Request,
    url: URL,
    event: HamurEvent,
    state: AnswerState,
    found: Found,
    pass?: TargetPass,
  ) {
    this.context = context
    this.mode = mode
    this.plan = planOf(context, found, request.method, mode)
    for (const segment of SEGMENTS) {
      state.masks[segment] |= this.plan.asked[segment]
      state.foreign[segment] |= this.plan.foreign[segment]
    }
    if (!this.plan.prepares) state.prepared = undefined
    this.request = request
    this.url = url
    this.event = event
    this.state = state
    this.matched = NO_RULE
    this.rule = NO_RULE.rule
    this.found = found
    this.pass = pass
    this.bodyLimit = pass?.bodyLimit ?? context.bodyLimit
    this.api = false
    this.originChecked = false
    this.revalidateTried = false
    this.lookedUp = undefined
    this.guardsFile = false
    this.ran = 0
    this.concrete = undefined
    this.closed = false
    this.rewritten = false
    this.#entered = pass?.entered
  }

  get entered(): Set<object> {
    return (this.#entered ??= new Set())
  }

  /** The path of `url` below `app.baseURL`. */
  get below(): string | undefined {
    return stripBase(this.url.pathname, this.context.baseURL)
  }

  get isData(): boolean {
    return functionIdOf(this.context.matchContext, this.url.pathname) !== undefined
  }
}

const isPromise = <T>(value: MaybePromise<T>): value is Promise<T> => value instanceof Promise

const toTail = <C>(ctx: C, tail: Tail<C>): MaybePromise<Answer> => tail(ctx)

/** Folds from the right: a before step's undefined runs the rest, `NEXT_STAGE` goes to `end`; an around step gets the rest as `next`. */
export function compose<C>(steps: readonly PlanStep<C>[], end: Composed<C> = toTail): Composed<C> {
  return steps.reduceRight<Composed<C>>(
    (rest, step) => (step.kind === "around" ? aroundLink(step, rest) : beforeLink(step, rest, end)),
    end,
  )
}

function aroundLink<C>(step: AroundStep<C>, rest: Composed<C>): Composed<C> {
  return (ctx, tail) => step.run(ctx, () => rest(ctx, tail))
}

function beforeLink<C>(step: BeforeStep<C>, rest: Composed<C>, end: Composed<C>): Composed<C> {
  const go = (answer: Answer | typeof NEXT_STAGE, ctx: C, tail: Tail<C>) =>
    answer === undefined ? rest(ctx, tail) : answer === NEXT_STAGE ? end(ctx, tail) : answer
  return (ctx, tail) => {
    const answer = step.run(ctx)
    return isPromise(answer) ? answer.then((value) => go(value, ctx, tail)) : go(answer, ctx, tail)
  }
}

const goOn = (
  answer: MaybePromise<Response>,
  next: (response: Response) => MaybePromise<Response>,
): MaybePromise<Response> => (isPromise(answer) ? answer.then(next) : next(answer))

export function composeAnswer<C>(steps: readonly AnswerStep<C>[]): AnswerHalf<C> {
  return steps.reduceRight<AnswerHalf<C>>(
    (rest, step) => (ctx, response) => goOn(step.run(ctx, response), (value) => rest(ctx, value)),
    (_ctx, response) => response,
  )
}

/** The answer half of `rows` by segment and mask, each composed at its first use and kept. */
export function answerHalves<C>(rows: readonly AnswerRow<C>[]) {
  const kept: Record<Segment, Map<number, AnswerHalf<C>>> = {
    settle: new Map(),
    dress: new Map(),
    hook: new Map(),
    finish: new Map(),
  }
  return {
    kept,
    composed(segment: Segment, mask: number): AnswerHalf<C> {
      let half = kept[segment].get(mask)
      if (!half)
        kept[segment].set(
          mask,
          (half = composeAnswer(rows.filter((row) => row.segment === segment && (mask & row.bit) !== 0))),
        )
      return half
    },
  }
}

const noAnswer = (): Answer => undefined

/** Runs a composed list with one catch: a synchronous throw and a rejection both reach `caught`. */
export function run<C>(
  composed: Composed<C>,
  ctx: C,
  caught: (ctx: C, error: unknown) => MaybePromise<Answer>,
  tail: Tail<C> = noAnswer,
): MaybePromise<Answer> {
  let answer: MaybePromise<Answer>
  try {
    answer = composed(ctx, tail)
  } catch (error) {
    return caught(ctx, error)
  }
  return isPromise(answer) ? answer.catch((error: unknown) => caught(ctx, error)) : answer
}

/** One pass of the request half; its last step always answers, so the answer is a Response. */
export function runPass(ctx: PlanContext): MaybePromise<Response> {
  const { constant } = ctx.plan.route.rules
  if (constant) setRule(ctx, constant)
  return run(ctx.plan.request, ctx, caught, passedOn) as MaybePromise<Response>
}

/** A handler that always answers called its `next()`: the stages the plan left out behind it run. */
function passedOn(ctx: PlanContext): MaybePromise<Answer> {
  const { context, plan, mode } = ctx
  plan.rest ??= composeStages(
    ["pages", "notFound"],
    rowsOf(context, { ...plan.route, terminal: { kind: "none" } }, mode),
    context,
    mode,
  )
  return plan.rest(ctx, noAnswer)
}

/** The steps asked for by now, the foreign ones too unless the answer is still the one made with the prepared headers. */
function runSegment(segment: Segment, ctx: PlanContext, response: Response): MaybePromise<Response> {
  const { masks, foreign, made } = ctx.state
  const mask = response === made ? masks[segment] : masks[segment] | foreign[segment]
  return mask === 0 ? response : HALVES.composed(segment, mask)(ctx, response)
}

/** The settle, dress and hook segments. */
export function runAnswer(ctx: PlanContext, response: Response): MaybePromise<Response> {
  const { event, state, context } = ctx
  endSessions(event)
  return goOn(runSegment("settle", ctx, response), (settled) => {
    state.sent = true
    eventInternals(event).answer.answered = true
    return goOn(runSegment("dress", ctx, settled), (dressed) => {
      if (context.latest().hooked.beforeResponse) {
        ask(event, "before response hook")
        ask(event, "kept after the hook")
      }
      return runSegment("hook", ctx, dressed)
    })
  })
}

/** The finish segment, synchronous where its steps are. */
export function runFinish(ctx: PlanContext, response: Response): MaybePromise<Response> {
  const { event, state, context } = ctx
  const internals = eventInternals(event)
  internals.answer.storable = () => isStorable(context.cdnContext, response)
  // A platform's own waitUntil is called for each answer, whether or not a hook listens.
  if (state.platform.waitUntil || context.latest().hooked.afterResponse) ask(event, "after response hook")
  return goOn(runSegment("finish", ctx, response), (sent) => {
    internals.handedOver = true
    return sent
  })
}

async function caught(ctx: PlanContext, error: unknown): Promise<Response> {
  if (error === FALL_THROUGH) throw error
  const { errorsContext } = ctx.context
  const { request, event, url } = ctx
  if (!isRewrite(error)) {
    eventStage(event).phase ??= "request"
    return failed(errorsContext, error, request, event, url, ctx.api)
  }
  try {
    return await rewritten(ctx, error, ctx.pass?.within)
  } catch (refused) {
    return failed(errorsContext, refused, request, event, url, true)
  }
}

export const NO_RULE: RouteRuleMatch = /* @__PURE__ */ Object.freeze({
  rule: /* @__PURE__ */ Object.freeze({}),
  matches: [],
})

/** Makes `matched` the rule of the pass: what its steps, its answer and `getRouteRules(event)` read. */
function setRule(ctx: PlanContext, matched: RouteRuleMatch): void {
  const { context, mode, event, state } = ctx
  const { rule, matches } = matched
  const internals = eventInternals(event)
  ctx.matched = matched
  ctx.rule = rule
  internals.routeRule = rule
  internals.frozenRouteRule = undefined
  if (mode.target) state.targetRule = rule
  else {
    state.matched = matched
    if (context.dev)
      internals.cachePattern = cachesAnswers(rule)
        ? matches.findLast((entry) => cachesAnswers(entry.rule))?.pattern
        : undefined
  }
}

/** Matches the route rules by the request's host as `ownRequestURL` gives it, which the tenant step may change. */
function matchRules(ctx: PlanContext): undefined {
  const { below, plan, request, url, event } = ctx
  setRule(
    ctx,
    below === undefined
      ? NO_RULE
      : plan.route.rules.match(
          below,
          ruleRequest(request, url, () => ownRequestURL(event).hostname),
        ),
  )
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

/** The stages `renderPage` runs. */
const PAGES_ALONE = ["pages", "notFound"] as const

const STAGE_BITS = /* @__PURE__ */ Object.fromEntries(STAGE_NAMES.map((name, index) => [name, 1 << index])) as Record<
  StageName,
  number
>

/** Refuses what app code asks for once this pass, or one that waits for it, is answered. */
function refuseOnceClosed(ctx: PlanContext | undefined, name: StageName): void {
  for (let pass = ctx; pass; pass = pass.pass?.within) if (pass.closed) throw new DiagnosticError(HAMUR_E2170, { name })
}

/** `within` is `ctx` where one of its stages waits for the answer, and the pass around it where its stages have settled. */
function rewriteTo(
  ctx: PlanContext,
  to: string,
  within: PlanContext | undefined,
  status?: number,
): MaybePromise<Response> {
  refuseOnceClosed(within, "staticFiles")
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
  const goOn = (body: BodyInit | null | undefined) => targetPass(ctx, target, path, visited, body, within, status)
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
  within: PlanContext | undefined,
  status?: number,
): MaybePromise<Response> {
  const { context, request, event } = ctx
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
  ctx.state.rewritten = { from: visited[0]!, to: path }
  const asked = new URL(next.url)
  context.at(event, "request")
  ctx.rewritten = true
  return runPass(
    new PlanContext(
      context,
      MODES[ctx.mode.from].target,
      next,
      asked,
      event,
      ctx.state,
      context.matchContext.find(asked.pathname, next.method),
      { visited: [...visited, path], entered: ctx.entered, bodyLimit: ctx.bodyLimit, within },
    ),
  )
}

const rewritten = (ctx: PlanContext, value: HamurRewrite, within: PlanContext | undefined) =>
  rewriteTo(ctx, rewriteAppPath(value, ctx.context.routes), within, value.status)

const originStep = (ctx: PlanContext): undefined => {
  origin(ctx)
  return undefined
}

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
  const { event, below } = ctx
  const { runsStage, revalidate, setupContext } = ctx.context
  const answer = runsStage("serverRoutes", event)
    ? revalidate?.(event, below, setupContext.revalidateSecret)
    : undefined
  if (!answer) return undefined
  ctx.api = true
  ctx.state.ownCacheControl = true
  return await answer
}

const lookUpFile = (ctx: PlanContext): MaybePromise<Answer> =>
  ctx.plan.route.file
    ? staticStep(ctx.context.staticContext, ctx.request, ctx.event, ctx.url, ctx.rule, ctx.mode.target, ctx.guardsFile)
    : undefined

// A rewrite's target pass, the prerender and renderPage answer here
const forwards = ({ context, mode }: PlanContext) =>
  context.fallbackPrefix !== undefined && mode === MODES.request.first

const concrete = (ctx: PlanContext): boolean =>
  (ctx.concrete ??= ctx.context.runsStage("pages", ctx.event) && ctx.found.entry.concrete)

/** A route-rule cache may answer without rendering, so the page's path is noted here for `http.route`. */
function notePageRoute(event: HamurEvent, found: Found): void {
  const { page } = found
  if (page || !found.entry.malformed?.page) eventStage(event).route = page?.chain.at(-1)?.path
}

async function pageAnswer(ctx: PlanContext): Promise<Response> {
  const { event, rule, request, context } = ctx
  const { pageAsk } = ctx.state
  const { cacheContext, setupContext, errorsContext, documentContext, render } = context
  // A nonce page is rendered for its own request and never kept, so it neither reads nor refreshes an entry.
  const kept = keptInFunction(cacheContext, event, rule)
  const cached = requestNonce(event) || pageAsk ? undefined : pageCache(cacheContext, rule, request, kept)
  if (!requestNonce(event) && !kept && !skipsCaches(event) && !pageAsk) noteKeptByCdnAlone(event)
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

/** A file looked up for the access rules that no stage took. */
async function releaseFile({ lookedUp }: PlanContext): Promise<void> {
  if (lookedUp && !lookedUp.taken) await lookedUp.file?.body?.cancel().catch(() => {})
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
  const kept = keptInFunction(cacheContext, event, rule)
  let cached =
    request.method === "GET" || request.method === "HEAD"
      ? routeCache(cacheContext, match.route, handler, rule, request, kept)
      : handler
  if (cached !== handler && (await answersPerCaller(match.route))) cached = handler
  if (cached === handler && (request.method === "GET" || request.method === "HEAD") && !match.route.fn.websocket)
    noteBypass(cacheContext, event, rule, request)
  if ((request.method === "GET" || request.method === "HEAD") && !kept && !skipsCaches(event)) noteKeptByCdnAlone(event)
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
  { shownErrors, matchContext, serverFunctionContext, baseURL }: PlanFacts,
): Promise<Response | undefined> {
  const { event, url, below } = ctx
  const answer = await maintenanceAnswer(event, below, baseURL)
  if (answer) ctx.state.ownCacheControl = true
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
    return await rewriteTo(ctx, mapped, ctx)
  return undefined
}

async function ruleProxy(ctx: PlanContext): Promise<Response> {
  const { rule, event, matched, url } = ctx
  ctx.api = true
  noteProxied(event)
  return withHeaders(
    await proxy(event, ruleTarget(rule.proxy!, matched, "proxy", envTarget(matched, "proxy")), url, rule.bodyLimit),
    corsHeaders(event.response.headers),
  )
}

async function fallbackProxy(ctx: PlanContext, fallbackPrefix: string) {
  const { event, url, rule } = ctx
  ctx.api = true
  noteProxied(event)
  return withHeaders(
    await proxy(event, `${fallbackPrefix}${url.pathname}${url.search}`, url, rule.bodyLimit),
    corsHeaders(event.response.headers),
  )
}

async function earlyChecks(ctx: PlanContext): Promise<Response | undefined> {
  const endpoint = ctx.mode.target ? undefined : await revalidated(ctx)
  if (endpoint) return endpoint
  origin(ctx)
  return undefined
}

const always = (): boolean => true

const firstPass = ({ target }: Mode): boolean => !target
/** The first pass of a request that is served, not prerendered. */
const servedFirst = ({ from, target }: Mode): boolean => !target && from !== "prerender"
const askedFirst = (mode: Mode): boolean => mode === MODES.request.first
const generated = (mode: Mode): boolean => mode === MODES.prerender.first

const unsafe = ({ originCheck }: PlanFacts, { method }: PlanRoute): boolean =>
  originCheck !== false && !SAFE_METHODS.has(method)

/** The default stages check the origin in `routeRules()`, before any that asks again; an app's own order may lack it or have it later. */
const reordered = (facts: PlanFacts, route: PlanRoute): boolean => facts.custom && unsafe(facts, route)

/** The handler routes of the entry end every request, so no stage after them answers. */
const settles = ({ terminal }: PlanRoute): boolean =>
  terminal !== undefined &&
  terminal.kind !== "none" &&
  (terminal.kind === "options" || terminal.kind === "malformed" || !terminal.negotiates)

const mayRender = (route: PlanRoute): boolean =>
  !settles(route) && (!route.entry || route.entry.page !== undefined || route.entry.malformed?.page === true)

const mayBeMissing = (route: PlanRoute): boolean => !settles(route) && !route.entry?.concrete

const LITERAL = /^[\w\-.~]+$/
const segmentsOf = (path: string) => path.split("/").filter(Boolean)

/** Whether `path`, or with `under` a path below it, may match `pattern`; false only for a literal segment against another. */
function mayMatch(pattern: string, path: string, under: boolean): boolean {
  const own = segmentsOf(pattern)
  const asked = segmentsOf(path)
  for (const [index, segment] of own.entries()) {
    if (!LITERAL.test(segment)) return true
    if (index >= asked.length) return under
    if (!LITERAL.test(asked[index]!)) return true
    if (segment.toLowerCase() !== asked[index]!.toLowerCase()) return false
  }
  return own.length === asked.length
}

/** Whether the endpoint at `path` may be asked for by a path of the entry. */
const reaches = ({ entry }: PlanRoute, path: string, under = false): boolean =>
  !entry || [entry.route, entry.page?.[0]].every((pattern) => pattern === undefined || mayMatch(pattern, path, under))

const reachesEndpoints = (route: PlanRoute): boolean => reaches(route, "/_hamur", true)

const setBy =
  (...keys: Array<keyof RouteRule>) =>
  (_facts: PlanFacts, { rules }: PlanRoute): boolean =>
    keys.some((key) => rules.keys.has(key))

type When = Pick<StepRow, "needed"> & Partial<Pick<StepRow, "runs" | "marks">>

const before = (
  group: Group,
  name: string,
  { needed, runs = always, marks }: When,
  make: (facts: PlanFacts, mode: Mode) => BeforeStep["run"],
): StepRow => ({
  name,
  group,
  runs,
  needed,
  marks,
  make: (facts, mode) => ({ name, kind: "before", run: make(facts, mode) }),
})

const around = (
  group: Group,
  name: string,
  { needed, runs = always, marks }: When,
  make: (facts: PlanFacts, mode: Mode) => AroundStep["run"],
): StepRow => ({
  name,
  group,
  runs,
  needed,
  marks,
  make: (facts, mode) => ({ name, kind: "around", run: make(facts, mode) }),
})

/** A file answers under the rules of other paths too (`/admin.html` for `/admin`), so where one may answer every access rule may match. */
const GUARDED: When = {
  needed: (facts, route) => {
    const { ipRestrictionRules, basicAuthRules } = facts.accessContext
    return route.file
      ? !ipRestrictionRules.empty || !basicAuthRules.empty
      : setBy("ipRestriction", "basicAuth")(facts, route)
  },
}
const WITH_FILES: When = { needed: (_facts, { file }) => file }

const IN_MIDDLEWARE: Marks = { phase: "middleware", api: true }
const IN_ROUTES: Marks = { phase: "route", api: true }
const IN_PAGES: Marks = { phase: "render", api: false }
const IN_NOT_FOUND: Marks = { phase: "render" }

/** Every step of a request's way through the handler, in order; the stage groups run in the order of the app's pipeline function. */
export const STEP_ROWS: readonly StepRow[] = [
  // First, so the answer of an error has the rule's headers whichever step throws it.
  before("rules", "rules", { needed: (_facts, { rules }) => !rules.constant }, () => matchRules),
  before("open", "start failure", { needed: ({ startError }) => startError !== undefined }, ({ startError }) => () => {
    if (startError) throw startError.error
    return undefined
  }),
  before(
    "tenant",
    "tenant",
    { runs: firstPass, needed: ({ tenants, runtime }) => tenants || runtime.name === "vercel" },
    (facts) => async (ctx) => {
      const { event, request } = ctx
      try {
        await resolveRequestTenant(facts.setupContext.tenants, event)
      } finally {
        const { admittedHost, ownOrigin } = eventInternals(event)
        if ((admittedHost !== undefined || ownOrigin !== undefined) && !ctx.plan.route.rules.constant) matchRules(ctx)
        notePlatformKept(event, request)
      }
      return undefined
    },
  ),
  before(
    "tenant",
    "tenant gate",
    { runs: servedFirst, needed: ({ setupContext }) => setupContext.tenantSource?.gate !== undefined },
    ({ setupContext }) =>
      async (ctx) => {
        const gated = await setupContext.tenantSource?.gate?.(ctx.event)
        if (gated) return gated
        return undefined
      },
  ),
  before(
    "draft",
    "draft mode",
    { runs: servedFirst, needed: ({ appKey }) => appKey },
    ({ draftBuild }) =>
      ({ request, event }) =>
        request.headers.has("cookie") ? readDraftMode(event, draftBuild).then(() => undefined) : undefined,
  ),
  before("entry", "prerender entries", { runs: generated, needed: always }, (facts) => {
    const context = buildEntriesContext(facts)
    return (ctx) => entriesStep(context, ctx)
  }),
  before("entry", "prerender not found", { runs: generated, needed: always }, (facts) => {
    const context = buildNotFoundMarkContext(facts)
    return (ctx) => notFoundMarkStep(context, ctx)
  }),
  before("entry", "prerender error page", { runs: generated, needed: always, marks: { phase: "request" } }, (facts) => {
    const context = buildErrorMarkContext(facts)
    return (ctx) => errorMarkStep(context, ctx)
  }),
  before(
    "entry",
    "prerender redirect page",
    { runs: generated, needed: always, marks: { phase: "request" } },
    (facts) => {
      const context = buildRedirectMarkContext(facts)
      return (ctx) => redirectMarkStep(context, ctx)
    },
  ),
  before("entry", "dev task", { runs: firstPass, needed: ({ devTasks }) => devTasks }, (facts) => {
    const context = buildDevTaskContext(facts)
    return (ctx) => devTaskStep(context, ctx)
  }),
  before("entry", "cron", { runs: firstPass, needed: ({ cronEndpoint }) => cronEndpoint !== undefined }, (facts) => {
    const context = buildCronContext(facts)
    return (ctx) => cronStep(context, ctx)
  }),
  before(
    "entry",
    "mcp metadata",
    { runs: firstPass, needed: ({ mcpMetadata }) => mcpMetadata !== undefined },
    (facts) => {
      const context = buildMcpMetadataContext(facts)
      return (ctx) => mcpMetadataStep(context, ctx)
    },
  ),
  before("request hook", "request hook", { runs: firstPass, needed: ({ hooked }) => hooked.request }, (facts) => {
    const context = buildRequestHookContext(facts)
    return (ctx) => requestHookStep(context, ctx)
  }),
  before("access", "access rules", GUARDED, ({ accessContext, runsStage, staticContext }) => async (ctx) => {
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
    {
      runs: ({ from }) => from !== "renderPage",
      needed: ({ custom }, { method }) => custom && !SAFE_METHODS.has(method),
    },
    ({ custom }) =>
      (ctx) =>
        custom && !SAFE_METHODS.has(ctx.request.method) ? earlyChecks(ctx) : undefined,
  ),
  around(
    "pipeline",
    "pipeline",
    { runs: ({ from }) => from !== "renderPage", needed: ({ order }) => order === undefined },
    ({ appFetch }) =>
      async (ctx) => {
        const { request, event, plan } = ctx
        const stages = plan.stages!
        const unbind = bindSteps(event, (name, next) => {
          const bit = STAGE_BITS[name]
          if (ctx.ran & bit) throw new DiagnosticError(HAMUR_E2110, { stage: name })
          ctx.ran |= bit
          return runStage(stages[name], ctx, next)
        })
        try {
          const answer = await appFetch(request, { event, waitUntil: (promise) => event.waitUntil(promise) })
          if (!(answer instanceof Response))
            throw new DiagnosticError(HAMUR_E2111, { type: answer === null ? "null" : typeof answer })
          return answer
        } finally {
          unbind()
          await releaseFile(ctx)
        }
      },
  ),

  before("staticFiles", "public file", WITH_FILES, () => async (ctx) => {
    const { lookedUp, event } = ctx
    const file = lookedUp ? lookedUp.file : await lookUpFile(ctx)
    if (lookedUp) lookedUp.taken = true
    if (file) {
      noteFile(event)
      return file
    }
    return undefined
  }),

  before(
    "routeRules",
    "maintenance",
    { runs: askedFirst, needed: ({ maintenance }) => maintenance !== undefined },
    (facts) => (ctx) => (facts.maintenance ? maintenanceStep(ctx, facts) : undefined),
  ),
  before("routeRules", "cors", { runs: firstPass, needed: setBy("cors") }, () => (ctx) => {
    const { rule } = ctx
    if (!rule.cors) return undefined
    const preflight = answerCors(ctx.event, corsPlan(rule.cors === true ? {} : rule.cors))
    if (preflight) return preflight
    return undefined
  }),
  before(
    "routeRules",
    "rate limit",
    { runs: servedFirst, needed: setBy("rateLimit") },
    () => (ctx) => (ctx.rule.rateLimit ? limitRate(ctx, ctx.rule.rateLimit) : undefined),
  ),
  // The first pass may have lowered the limit without a rule, through assertBodySize().
  before(
    "routeRules",
    "body limit",
    { needed: (facts, route, { target }) => target || setBy("bodyLimit")(facts, route) },
    (_facts, { target }) =>
      (ctx) => {
        const { rule, event } = ctx
        if (rule.bodyLimit !== undefined) eventInternals(event).maxBodySize = rule.bodyLimit
        else if (target) eventInternals(event).maxBodySize = ctx.bodyLimit
        return undefined
      },
  ),
  around("routeRules", "deadline", { needed: setBy("timeout") }, (_facts, { target }) => (ctx, next) => {
    if (ctx.rule.timeout !== undefined && !target) armDeadline(ctx.event, ctx.rule.timeout)
    return withinDeadline(ctx.event, Promise.resolve(next()))
  }),
  before(
    "routeRules",
    "revalidation endpoint",
    { runs: firstPass, needed: ({ revalidate }) => revalidate !== undefined },
    () => revalidated,
  ),
  before("routeRules", "origin check", { needed: unsafe }, () => originStep),
  before(
    "routeRules",
    "redirects file",
    { runs: firstPass, needed: ({ redirects }) => (redirects?.size ?? 0) > 0 },
    ({ redirects, caseSensitive }) =>
      (ctx) => {
        const { below, isData, event } = ctx
        const listed =
          redirects?.size && below !== undefined && !isData
            ? redirects.get(redirectKey(below, caseSensitive))
            : undefined
        if (!listed) return undefined
        const headers = locationHeaders(listed.to, corsHeaders(event.response.headers))
        return new Response(null, { status: listed.status, headers })
      },
  ),
  before("routeRules", "rule redirect", { runs: firstPass, needed: setBy("redirect") }, () => (ctx) => {
    const { rule, matched, url, event } = ctx
    if (!rule.redirect || ctx.isData) return undefined
    const { to, status } = ruleRedirect(matched, url.search, envTarget(matched, "redirect"))!
    return new Response(null, { status, headers: locationHeaders(to, corsHeaders(event.response.headers)) })
  }),
  before(
    "routeRules",
    "reroute",
    { runs: firstPass, needed: ({ reroutes }) => reroutes },
    ({ baseURL }) =>
      (ctx) =>
        !ctx.isData ? reroute(ctx, baseURL) : undefined,
  ),
  before(
    "routeRules",
    "rule rewrite",
    { needed: setBy("rewrite") },
    () => (ctx) => (ctx.rule.rewrite && !ctx.isData ? rewriteTo(ctx, ruleRewrite(ctx.matched)!, ctx) : undefined),
  ),
  before(
    "routeRules",
    "rule proxy",
    { needed: setBy("proxy") },
    () => (ctx) => (ctx.rule.proxy && !ctx.isData ? ruleProxy(ctx) : undefined),
  ),

  before("middleware", "middleware origin check", { needed: reordered }, () => originStep),
  before(
    "middleware",
    "server middleware",
    {
      needed: ({ serverMiddleware, setupContext }) => serverMiddleware.length > 0 || setupContext.serverTiming,
      marks: IN_MIDDLEWARE,
    },
    (facts) => (ctx) =>
      facts.serverMiddleware.length || facts.setupContext.serverTiming ? runServerMiddleware(ctx, facts) : undefined,
  ),
  around(
    "middleware",
    "request list",
    { needed: (_facts, { list }) => list.steps.length > 0, marks: IN_MIDDLEWARE },
    ({ baseURL, caseSensitive, redirectAnswer }) =>
      (ctx, next) => {
        const { event, url, entered, plan } = ctx
        const { steps, always } = plan.route.list
        if (!steps.length) return next()
        const trace = sampledTrace(event)
        return runRequestList(event, {
          steps,
          applies: (step) =>
            always.has(step) || appliesToRequest(step, url.pathname, event.request.method, baseURL, caseSensitive),
          entered,
          rest: next as () => Promise<Response>,
          answer: (value) =>
            isRewrite(value)
              ? rewritten(ctx, value, ctx)
              : isRedirect(value)
                ? redirectAnswer(value, event, url)
                : toResponse(value, event),
          after: (response, before) => withAddedHeaders(response, event, before),
          run: (step, work) =>
            trace
              ? inSpan(trace, `middleware ${step.name}`, { "hamur.middleware": step.name }, work)
              : Promise.resolve().then(work),
        })
      },
  ),

  before(
    "serverRoutes",
    "revalidation endpoint",
    { runs: firstPass, needed: ({ revalidate }) => revalidate !== undefined },
    () => revalidated,
  ),
  before("serverRoutes", "route origin check", { needed: reordered }, () => originStep),
  before(
    "serverRoutes",
    "server component",
    { needed: (_facts, route) => reachesEndpoints(route), marks: IN_ROUTES },
    ({ serverComponentContext }) =>
      (ctx) => {
        const { event, request, rule, below } = ctx
        const component = serverComponentNameOf(below)
        if (component !== undefined)
          return serverComponentRoute(serverComponentContext, event, request, component, rule)
        const island = serverIslandNameOf(below)
        if (island !== undefined) return serverIslandRoute(serverComponentContext, event, request, island, rule)
        return undefined
      },
  ),
  before(
    "serverRoutes",
    "endpoints",
    {
      needed: ({ webManifest, openapi, graphql, synced, devTasks }, route) =>
        (webManifest !== undefined && reaches(route, MANIFEST_FILE)) ||
        [openapi?.path, openapi?.ui?.path, graphql?.path, synced?.path].some(
          (path) => path !== undefined && reaches(route, path),
        ) ||
        (!devTasks && reachesEndpoints(route)),
      marks: IN_ROUTES,
    },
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
  before(
    "serverRoutes",
    "handler route",
    {
      needed: (_facts, { terminal }) => !terminal || terminal.kind === "handler" || terminal.kind === "malformed",
      marks: IN_ROUTES,
    },
    () => (ctx) => {
      const { found, request, event } = ctx
      const { terminal } = found
      if (terminal.kind === "malformed") throw createError({ status: 400 })
      if (terminal.kind !== "handler") return undefined
      if (terminal.negotiates) {
        noteNegotiated(event)
        if (acceptsHtml(request)) return undefined
      }
      return handlerRoute(ctx, { route: terminal.route, params: found.params })
    },
  ),
  before(
    "serverRoutes",
    "method not allowed",
    {
      needed: (_facts, { terminal }) => !terminal || terminal.kind === "options" || terminal.kind === "not allowed",
      marks: IN_ROUTES,
    },
    () => (ctx) => {
      const { request, rule, event } = ctx
      const { terminal } = ctx.found
      if (terminal.kind !== "options" && terminal.kind !== "not allowed") return undefined
      if (terminal.kind === "not allowed" && terminal.negotiates) {
        noteNegotiated(event)
        if (acceptsHtml(request)) return undefined
      }
      event.response.headers.set(
        "allow",
        terminal.kind === "not allowed" && rule.cors ? terminal.allowWithOptions : terminal.allow,
      )
      if (terminal.kind === "options" && !rule.cors)
        return new Response(null, { status: 204, headers: new Headers(event.response.headers) })
      throw createError({ status: 405 })
    },
  ),
  before(
    "serverRoutes",
    "server function",
    { needed: (_facts, route) => !settles(route) && reachesEndpoints(route), marks: IN_PAGES },
    ({ matchContext, serverFunctionContext }) =>
      (ctx) => {
        const functionId = functionIdOf(matchContext, ctx.url.pathname)
        if (functionId !== undefined) return serverFunction(serverFunctionContext, ctx.event, functionId)
        return undefined
      },
  ),

  before("pages", "page origin check", { needed: reordered }, () => originStep),
  before(
    "pages",
    "lower-case redirect",
    { needed: ({ caseSensitive }, route) => !caseSensitive && mayRender(route), marks: IN_PAGES },
    ({ caseSensitive, baseURL }) =>
      (ctx) => {
        if (caseSensitive) return undefined
        const { lowerCased } = ctx.found
        if (!lowerCased) return undefined
        if (ctx.pass) return rewriteTo(ctx, stripBase(lowerCased, baseURL)!, ctx)
        const to = redirectTarget(`${lowerCased}${ctx.url.search}`)
        return new Response(null, { status: 301, headers: locationHeaders(to, ctx.event.response.headers) })
      },
  ),
  before(
    "pages",
    "trailing slash redirect",
    {
      runs: firstPass,
      needed: ({ trailingSlash }, route) => trailingSlash !== "ignore" && !settles(route),
      marks: IN_PAGES,
    },
    () => (ctx) => {
      const { slashed } = ctx.found
      if (!slashed) return undefined
      const to = redirectTarget(`${slashed}${ctx.url.search}`)
      return new Response(null, { status: 308, headers: locationHeaders(to, ctx.event.response.headers) })
    },
  ),
  before(
    "pages",
    "page match",
    { needed: (_facts, route) => mayRender(route), marks: IN_PAGES },
    ({ matchContext }) =>
      (ctx) => {
        const { url, request, found, state } = ctx
        const { entry } = found
        if (
          !entry.concrete &&
          (state.platform.fallthrough ||
            (forwards(ctx) && !state.negotiated) ||
            !pageMayAnswer(matchContext, request, url))
        )
          return NEXT_STAGE
        if (entry.malformed?.page) throw createError({ status: 400 })
        if (!found.page) return NEXT_STAGE
        return undefined
      },
  ),
  before(
    "pages",
    "form post",
    {
      needed: (_facts, route) => mayRender(route) && route.method !== "GET" && route.method !== "HEAD",
      marks: IN_PAGES,
    },
    ({ formContext }) =>
      (ctx) =>
        ctx.request.method !== "GET" && ctx.request.method !== "HEAD"
          ? post(formContext, ctx.event, ctx.rule)
          : undefined,
  ),
  before("pages", "page", { needed: (_facts, route) => mayRender(route), marks: IN_PAGES }, () => pageAnswer),

  before("notFound", "not found origin check", { needed: reordered }, () => originStep),
  before(
    "notFound",
    "fallback proxy",
    {
      runs: askedFirst,
      needed: ({ fallbackPrefix }, route) => fallbackPrefix !== undefined && mayBeMissing(route),
      marks: IN_NOT_FOUND,
    },
    ({ fallbackPrefix }) =>
      (ctx) =>
        forwards(ctx) && !concrete(ctx) && !ctx.state.negotiated ? fallbackProxy(ctx, fallbackPrefix!) : undefined,
  ),
  before(
    "notFound",
    "fall through",
    { needed: (_facts, route) => mayBeMissing(route), marks: IN_NOT_FOUND },
    () => (ctx) => {
      if (ctx.state.platform.fallthrough && !concrete(ctx)) throw FALL_THROUGH
      return undefined
    },
  ),
  before(
    "notFound",
    "not found",
    { needed: (_facts, route) => mayBeMissing(route), marks: IN_NOT_FOUND },
    ({ matchContext, runsStage, errorsContext, documentContext, render }) =>
      (ctx) => {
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
      },
  ),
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

const answerStep = (name: AnswerStepName, needed: AnswerRow["needed"], run: AnswerStep["run"]): AnswerRow => ({
  name,
  ...ANSWER_PLACES[name],
  needed,
  run,
})

/** Its state is written while the request runs, by code that calls `ask`. */
const asked = (): boolean => false
const foreign = (): Need => "foreign"
/** A route rule may set any header, also on an answer made with the prepared ones. */
const foreignOrRuled = (facts: PlanFacts, route: PlanRoute): Need => setBy("headers")(facts, route) || "foreign"

/** The answer half, in order: settle the answer, dress its headers, the `beforeResponse` hook, finish the request. */
export const ANSWER_STEPS: readonly AnswerRow[] = [
  answerStep("sessions", asked, ({ context, request, event }, response) =>
    withSessionsWritten(context.errorsContext, response, request, event),
  ),
  answerStep(
    "principal",
    (_facts, { method }) => !SAFE_METHODS.has(method),
    ({ event }, response) => withPrincipal(event, response),
  ),
  answerStep(
    "head",
    (_facts, { method }) => method === "HEAD",
    ({ request }, response) => withoutBodyForHead(request, response),
  ),
  answerStep(
    "pretty json",
    ({ dev }) => dev,
    ({ context, request }, response) => (context.dev ? prettyJson(response, request) : response),
  ),

  answerStep("cdn cache control", asked, ({ context, event, request, state }, response) =>
    cdnCacheControl(context.cdnContext, response, event, request, state.targetRule ?? state.matched.rule),
  ),
  answerStep("bypass status", asked, ({ event }, response) => withBypassStatus(response, event)),
  answerStep(
    "build id",
    ({ dev }, route) => !dev && reachesEndpoints(route),
    ({ context, below }, response) =>
      !context.dev && runsCode(below) ? withHeaders(response, [[BUILD_HEADER, context.build]]) : response,
  ),
  answerStep("negotiated vary", asked, ({ state }, response) =>
    state.negotiated ? withHeaders(response, [["vary", varyAccept(response.headers.get("vary"))]]) : response,
  ),
  answerStep(
    "security headers",
    ({ responseContext }) => responseContext.securityHeaders.length > 0 && "foreign",
    ({ context }, response) => withSecurityHeaders(context.responseContext, response),
  ),
  answerStep(
    "mcp challenge",
    ({ mcpMetadata }) => mcpMetadata !== undefined,
    ({ context, event, url }, response) => {
      const { mcpMetadata, baseURL } = context
      if (!mcpMetadata || response.status !== 401 || response.headers.has("www-authenticate")) return response
      const challenge = mcpMetadata.challenge(event, url.pathname, baseURL)
      return challenge ? withHeaders(response, [["www-authenticate", challenge]]) : response
    },
  ),
  answerStep("file csp", asked, ({ context, state }, response) => {
    const { fileCsp, cspHeader, reportingHeader } = context
    if (fileCsp && state.file && !response.headers.has("content-security-policy") && !response.headers.has(cspHeader!))
      return withHeaders(response, [[cspHeader!, fileCsp], ...reportingHeader])
    return response
  }),
  answerStep("rule headers", setBy("headers", "noindex"), ({ context, event, state }, response) => {
    const { matched, ownCacheControl, targetRule } = state
    if (ownCacheControl || !context.runsStage("routeRules", event)) return response
    return withHeaders(
      response,
      mergedVary(response, [...ruleHeaders(matched.rule), ...(targetRule ? ruleHeaders(targetRule) : [])]),
    )
  }),
  answerStep(
    "robots",
    (facts, route) =>
      (facts.tenants || facts.setupContext.resolvedSite?.indexable === false) && foreignOrRuled(facts, route),
    ({ context, event }, response) =>
      context.siteOf(event)?.indexable === false && /^text\/html/i.test(response.headers.get("content-type") ?? "")
        ? withHeaders(response, [["x-robots-tag", NOINDEX_VALUE]])
        : response,
  ),
  answerStep("session header use", asked, ({ event }, response) => withSessionHeaderUse(response, event)),
  answerStep("nonce", foreign, ({ context, state, url }, response) =>
    hasNonce(response)
      ? withNoStore(context.responseContext, response, state.targetRule ?? state.matched.rule, url.pathname)
      : response,
  ),
  answerStep("shell", asked, ({ context, state }, response) => {
    if (!state.shell) return response
    const { cdnCacheHeader } = context
    return withHeaders(response, [
      ["cache-control", "private, no-store"],
      ...[...new Set([...CDN_CACHE_HEADERS, ...(cdnCacheHeader ? [cdnCacheHeader.toLowerCase()] : [])])].map(
        (name): [string, false] => [name, false],
      ),
    ])
  }),
  answerStep(
    "cdn tags",
    ({ cdnTagHeader }) => cdnTagHeader !== undefined,
    ({ context, event, request, state }, response) => {
      if (cdnMayKeep(context.cdnContext, response, event))
        return withCdnTags(context.cdnContext, response, event, request)
      state.keptByNone = true
      return keptByNone(response, context)
    },
  ),
  answerStep(
    "etag",
    (facts, route) =>
      (route.method === "GET" || route.method === "HEAD") &&
      (Boolean(facts.server.etag) || foreignOrRuled(facts, route)),
    ({ context, event, request }, response) => withETag(context.responseContext, response, event, request),
  ),

  answerStep("before response hook", asked, async ({ context, event }, response) => {
    await context.hooks
      .callHook("beforeResponse", event, response)
      .catch((error) => report(context.errorsContext, error, event, "hook", { handled: false }))
    return response
  }),
  // A read while the hook ran could still leave the caches, since no header was sent; one after this cannot.
  answerStep("kept after the hook", asked, ({ context, event, state }, response) =>
    (
      state.keptByNone
        ? sharedPastRule(context.cdnContext, response, event)
        : !cdnMayKeep(context.cdnContext, response, event)
    )
      ? keptByNone(response, context)
      : response,
  ),

  answerStep(
    "request log",
    ({ log }) => log.requestLog !== undefined,
    ({ context, event, request, url, state }, response) => {
      const { log, devFetchLog, matchContext } = context
      const { requestLog } = log
      if (
        !state.warmup &&
        requestLog?.wants(url.pathname, state.file === true) &&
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
    },
  ),
  answerStep(
    "server timing",
    ({ setupContext }) => setupContext.serverTiming,
    ({ context, event, state }, response) =>
      context.setupContext.serverTiming && response.status !== 101
        ? withServerTiming(response, event, state.start)
        : response,
  ),
  answerStep(
    "metrics",
    ({ setupContext }) => setupContext.metrics !== undefined,
    ({ context, event, request, state }, response) => {
      const { counted, start } = state
      counted?.end(request.method, eventStage(event).route, response.status, (performance.now() - start) / 1000)
      if (counted && context.lifetime === "request") event.waitUntil(counted.flush())
      return response
    },
  ),
  answerStep(
    "request span",
    ({ setupContext }) => setupContext.tracer !== undefined,
    ({ context, event, request, state }, response) =>
      state.trace?.span
        ? endRequestSpan(context.tracingContext, state.trace.span, event, request, response, state.platform)
        : response,
  ),
  // The request log and the span above read the id, too late to ask for it.
  answerStep(
    "request id",
    ({ log, setupContext }) => log.requestLog !== undefined || setupContext.tracer !== undefined,
    ({ context, event }, response) => {
      const { requestIdHeader } = context.telemetry
      const id = peekRequestId(event)
      if (id !== undefined && response.status !== 101 && !response.headers.has(requestIdHeader))
        return withHeaders(response, [[requestIdHeader, id]])
      return response
    },
  ),
  answerStep(
    "log flush",
    ({ lifetime }) => lifetime === "request",
    ({ context, event }, response) => {
      const { log } = context
      if (log.dirty) {
        log.dirty = false
        event.waitUntil(log.logger.flush())
      }
      return response
    },
  ),
  answerStep("after response hook", asked, ({ context, event, state }, response) => {
    if (!state.platform.waitUntil && !context.latest().hooked.afterResponse) return response
    event.waitUntil(
      Promise.resolve()
        .then(() => context.hooks.callHook("afterResponse", event, response))
        .catch((error) => report(context.errorsContext, error, event, "hook", { handled: false })),
    )
    return response
  }),
  answerStep("deadline body", asked, ({ event }, response) =>
    eventInternals(event).deadline ? timedBody(event, response) : response,
  ),
  answerStep("after work", foreign, ({ event, request, state }, response) =>
    holdAfterWork(event, isStreamBody(response) && response.body !== null)
      ? afterSent(event, request, response, state.platform)
      : response,
  ),
  answerStep("network mark", asked, ({ state }, response) => {
    if (state.proxied) markNetworkAnswer(response)
    return response
  }),
]

/** Shared by every handler of the process: a step reads what it needs from its context. */
export const HALVES = /* @__PURE__ */ answerHalves(ANSWER_STEPS)

const masksOf = (taken: (row: AnswerRow) => boolean): AnswerMasks => {
  const masks = noAnswerSteps()
  for (const row of ANSWER_STEPS) if (taken(row)) masks[row.segment] |= row.bit
  return masks
}

let everything = false

/** For tests: every plan composed from now on has every row of its mode and every answer step, which must change no answer. */
export function composeEverything(on: boolean): void {
  everything = on
}

/** The security headers no answer step reads or writes, so they may be on an answer before the step that adds them. */
const APART_HEADERS: ReadonlySet<string> = /* @__PURE__ */ new Set([
  "x-content-type-options",
  "referrer-policy",
  "x-frame-options",
  "strict-transport-security",
  "permissions-policy",
  "cross-origin-opener-policy",
  "cross-origin-embedder-policy",
])

function preparedHeaders(securityHeaders: ReadonlyArray<[string, string]>): Headers | undefined {
  if (!securityHeaders.every(([name]) => APART_HEADERS.has(name.toLowerCase()))) return undefined
  return new Headers([["content-type", JSON_TYPE], ...securityHeaders])
}

/** The facts of a server whose setup and plugins are done; `build` is its build id. */
export function makeFacts(context: HandlerParts, build: string, latest: () => PlanFacts): PlanFacts {
  const { setupContext, hooks, server, dev, baseURL, appFetch, responseContext } = context
  return {
    ...context,
    build,
    startError: setupContext.startFailure,
    custom: appFetch !== defaultPipeline,
    order: stageOrder(appFetch),
    hooked: {
      request: mayRunHook(hooks, "request"),
      beforeResponse: mayRunHook(hooks, "beforeResponse"),
      afterResponse: mayRunHook(hooks, "afterResponse"),
    },
    tenants: setupContext.tenants?.active === true,
    appKey: Boolean(peekAppKey()),
    draftBuild: { buildId: build, dev, path: baseURL },
    reroutes: getReroute()?.input !== undefined,
    bodyLimit: server.maxBodySize ?? DEFAULT_MAX_BODY_SIZE,
    everything,
    unknown: { methods: new Map(), plans: undefined },
    prepared: preparedHeaders(responseContext.securityHeaders),
    latest,
  }
}

const isStage = (group: Group): group is StageName => (STAGE_NAMES as readonly string[]).includes(group)

const stagesOf = ({ order = STAGE_NAMES }: PlanFacts, { from }: Mode): readonly StageName[] =>
  from === "renderPage" ? PAGES_ALONE : order

/** Whether the app's own `fetch` says which stages run, and in which order. */
const composedByApp = ({ custom }: PlanFacts, { from }: Mode): boolean => custom && from !== "renderPage"

/** The rows of a plan in the order they run. What a stage needs is told for the default order, so in an app's own every row of it is needed. */
function rowsOf(facts: PlanFacts, route: PlanRoute, mode: Mode): StepRow[] {
  const byApp = composedByApp(facts, mode)
  const taken = STEP_ROWS.filter(
    (row) => row.runs(mode) && (facts.everything || (byApp && isStage(row.group)) || row.needed(facts, route, mode)),
  )
  return [
    ...taken.filter(({ group }) => !isStage(group)),
    ...stagesOf(facts, mode).flatMap((name) => taken.filter(({ group }) => group === name)),
  ]
}

function stepOf(row: StepRow, facts: PlanFacts, mode: Mode): PlanStep {
  const step = row.make(facts, mode)
  if (!row.marks) return step
  const { phase } = row.marks
  // Only an app's own order can reach the not-found stage as a handler's stage left it.
  const api = row.marks.api ?? (composedByApp(facts, mode) ? undefined : false)
  const mark = (ctx: PlanContext) => {
    if (api !== undefined) ctx.api = api
    facts.at(ctx.event, phase)
  }
  return step.kind === "around"
    ? {
        ...step,
        run: (ctx: PlanContext, next: () => MaybePromise<Answer>) => {
          mark(ctx)
          return step.run(ctx, next)
        },
      }
    : {
        ...step,
        run: (ctx: PlanContext) => {
          mark(ctx)
          return step.run(ctx)
        },
      }
}

const composeGroup = (
  taken: (group: Group) => boolean,
  rows: readonly StepRow[],
  facts: PlanFacts,
  mode: Mode,
  end?: Composed<PlanContext>,
) =>
  compose(
    rows.filter(({ group }) => taken(group)).map((row) => stepOf(row, facts, mode)),
    end,
  )

/** Whether app code before the handler may go on once the request is answered: it holds a `next()`, or a timeout answered first. */
function outlivesAnswer(rows: readonly StepRow[]): boolean {
  const has = (name: string) => rows.some((row) => row.name === name)
  return has("request list") || (has("deadline") && (has("server middleware") || has("reroute")))
}

const refusable =
  (name: StageName, stage: Composed<PlanContext>): Composed<PlanContext> =>
  (ctx, tail) => {
    if (ctx.rewritten) throw new DiagnosticError(HAMUR_E2170, { name })
    refuseOnceClosed(ctx, name)
    return stage(ctx, tail)
  }

const closing =
  (stages: Composed<PlanContext>): Composed<PlanContext> =>
  async (ctx, tail) => {
    try {
      return await stages(ctx, tail)
    } finally {
      ctx.closed = true
    }
  }

const releasing =
  (stages: Composed<PlanContext>): Composed<PlanContext> =>
  async (ctx, tail) => {
    try {
      return await stages(ctx, tail)
    } finally {
      await releaseFile(ctx)
    }
  }

/** `names` in one function: a stage that lets the request go on, or ends itself early, goes to the stage after it. */
const composeStages = (
  names: readonly StageName[],
  rows: readonly StepRow[],
  facts: PlanFacts,
  mode: Mode,
): Composed<PlanContext> => {
  const refuses = outlivesAnswer(rows)
  const stages = names.reduceRight<Composed<PlanContext>>((rest, name) => {
    const stage = composeGroup((group) => group === name, rows, facts, mode, rest)
    return refuses ? refusable(name, stage) : stage
  }, toTail)
  return refuses ? closing(stages) : stages
}

function composePlan(facts: PlanFacts, route: PlanRoute, mode: Mode): RoutePlan {
  const taken = rowsOf(facts, route, mode)
  const rows = facts.startError ? taken.filter(({ group }) => group === "rules" || group === "open") : taken
  const needs = new Map(ANSWER_STEPS.map((row) => [row, facts.everything || row.needed(facts, route)]))
  const apart = rows.some(({ group }) => group === "pipeline")
  const stages = apart ? undefined : composeStages(stagesOf(facts, mode), rows, facts, mode)
  return {
    route,
    steps: [...rows, ...ANSWER_STEPS.filter((row) => needs.get(row))].map(({ name }) => name),
    request: composeGroup(
      (group) => !isStage(group),
      rows,
      facts,
      mode,
      stages && composedByApp(facts, mode) ? releasing(stages) : stages,
    ),
    stages: apart
      ? (Object.fromEntries(
          STAGE_NAMES.map((name) => [name, composeGroup((group) => group === name, rows, facts, mode)]),
        ) as Record<StageName, Composed<PlanContext>>)
      : undefined,
    asked: masksOf((row) => needs.get(row) === true),
    foreign: masksOf((row) => needs.get(row) === "foreign"),
    prepares: !apart && !rows.some(({ name }) => name === "request list"),
    rest: undefined,
  }
}

/** What a plan is composed for, with the route rules and the request list cut to what may match a request of the entry. */
function routeFor(
  facts: PlanFacts,
  entry: PlanEntry | undefined,
  method: string,
  terminal: Terminal | undefined,
  file: boolean,
): PlanRoute {
  const { rules, steps, caseSensitive } = facts
  const scope = { method, shapes: entry?.shapes ?? [] }
  const scoped = rules.within(scope)
  if (facts.everything)
    return {
      entry,
      method,
      terminal,
      file: true,
      rules: { ...scoped, constant: undefined, match: rules.match },
      list: { steps, always: new Set() },
    }
  const applies = new Map(steps.map((step) => [step, appliesWithin(step, scope, caseSensitive)]))
  return {
    entry,
    method,
    terminal,
    file,
    rules: scoped,
    list: {
      steps: steps.filter((step) => applies.get(step) !== false),
      always: new Set(steps.filter((step) => applies.get(step))),
    },
  }
}

/** A method that no route of an entry and no key of a route rule names, all of which are answered alike. */
const OTHER = "*"

/** The plan of an entry, a method, a mode and whether a public file may answer, composed at their first request and kept on the entry until the facts change. */
export function planOf(facts: PlanFacts, found: Found, method: string, mode: Mode): RoutePlan {
  const known = !found.asksApp
  const kept = known ? found.entry : facts.unknown
  if (kept.plans?.facts !== facts) kept.plans = { facts, modes: [] }
  const plans = (kept.plans.modes[mode.index] ??= new Map<string, RoutePlan>())
  const named = kept.methods.has(method) || RULE_METHODS.includes(method) ? method : OTHER
  const key = found.file ? `${named} file` : named
  let plan = plans.get(key)
  if (!plan) {
    const terminal: Terminal | undefined =
      mode.from === "renderPage" ? { kind: "none" } : known ? found.terminal : undefined
    plan = composePlan(facts, routeFor(facts, known ? found.entry : undefined, method, terminal, found.file), mode)
    plans.set(key, plan)
  }
  return plan
}
