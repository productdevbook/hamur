import { currentOf, requestOf, type RequestInput } from "../../shared/request-input.ts"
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
import { bindSteps, STAGE_NAMES, type StageName } from "../../pipeline/stages.ts"
import type { AnswerMasks } from "../../server/answer-mask.ts"
import { alreadyRead } from "../../server/body.ts"
import { notePlatformKept } from "../../server/cache.ts"
import { answerCors } from "../../server/cors.ts"
import { corsPlan } from "../../shared/cors-plan.ts"
import { armDeadline, withinDeadline } from "../../server/deadline.ts"
import { readDraftMode } from "../../server/draft.ts"
import type { ErrorPhase } from "../../server/error-context.ts"
import { inputOf, eventInternals, eventStage, type HamurEvent } from "../../server/event.ts"
import { acceptsHtml, toResponse } from "../../server/handler.ts"
import { SAFE_METHODS } from "../../server/origin.ts"
import type { ServerMetrics } from "../../server/telemetry/metrics.ts"
import { keepCaller } from "../../server/telemetry/request-id.ts"
import { spanResult, type TraceState } from "../../server/telemetry/trace.ts"
import { resolveRequestTenant } from "../../server/tenant-source.ts"
import { ownRequestURL } from "../../server/utils.ts"
import { upgradeSocket } from "../../server/websocket.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2109 } from "../../shared/diagnostics/server/HAMUR_E2109.ts"
import { HAMUR_E2110 } from "../../shared/diagnostics/server/HAMUR_E2110.ts"
import { HAMUR_E2111 } from "../../shared/diagnostics/server/HAMUR_E2111.ts"
import { HAMUR_E2170 } from "../../shared/diagnostics/server/HAMUR_E2170.ts"
import { MANIFEST_FILE, manifestBody, MANIFEST_TYPE } from "../../shared/manifest.ts"
import { carryMarks, isPrerender } from "../../shared/prerender.ts"
import { redirectKey } from "../../shared/redirects.ts"
import { rerouteInput } from "../../shared/reroute.ts"
import { appliesWithin, requestMatcher } from "../../shared/route-match.ts"
import {
  cachesAnswers,
  rewriteQuery,
  RULE_METHODS,
  ruleRedirect,
  ruleRewrite,
  type RouteRuleMatch,
} from "../../shared/route-rules.ts"
import { locationHeaders, redirectTarget, stripBase, rewriteTarget } from "../../shared/url.ts"
import { ruleRequest } from "../rule-request.ts"
import { serverComponentNameOf } from "../server-components.ts"
import { serverIslandNameOf } from "../server-islands.ts"
import { composeRequestList } from "../server-root.ts"
import { accessStep } from "./access.ts"
import { ANSWER_STEPS, masksOf } from "./answer-steps.ts"
import {
  NEXT_STAGE,
  runHook,
  attempt,
  toTail,
  compose,
  noAnswer,
  run,
  type Answer,
  type MaybePromise,
  type BeforeStep,
  type AroundStep,
  type PlanStep,
  type Composed,
} from "./compose.ts"
import { buildCronContext, cronStep } from "./cron.ts"
import { buildDevTaskContext, devTaskStep } from "./dev-task.ts"
import { responseHooks } from "./document.ts"
import { buildEntriesContext, entriesStep } from "./entries.ts"
import { buildErrorMarkContext, errorMarkStep } from "./error-mark.ts"
import { FALL_THROUGH, rendered, failed, defaultMiss } from "./errors.ts"
import { MODES, type Dispatch, type Mode, type PlanFacts, type PlanRoute } from "./facts.ts"
import type { Found, PlanEntry, Terminal } from "./find.ts"
import { actionCallOf, functionIdOf, pageMayAnswer } from "./match.ts"
import { buildMcpMetadataContext, mcpMetadataStep } from "./mcp-metadata.ts"
import {
  always,
  firstPass,
  servedFirst,
  askedFirst,
  generated,
  unsafe,
  reordered,
  settles,
  mayRender,
  mayBeMissing,
  reaches,
  reachesEndpoints,
  setBy,
} from "./needs.ts"
import { noteFile, noteNegotiated, noteShell, type RequestNotes } from "./notes.ts"
import { buildNotFoundMarkContext, notFoundMarkStep } from "./not-found-mark.ts"
import { buildRedirectMarkContext, redirectMarkStep } from "./redirect-mark.ts"
import { withAddedHeaders, type Platform } from "./response.ts"
import { serverComponentRoute, serverIslandRoute } from "./server-component.ts"
import { serverFunction } from "./server-function.ts"
import {
  envTarget,
  originStep,
  revalidated,
  lookUpFile,
  forwards,
  concrete,
  pageAnswer,
  releaseFile,
  composeHandler,
  runServerMiddleware,
  maintenanceStep,
  limitRate,
  ruleProxy,
  fallbackProxy,
  earlyChecks,
} from "./steps.ts"
import { sampledTrace } from "./tracing.ts"

export type Group =
  "rules" | "open" | "tenant" | "draft" | "entry" | "request hook" | "access" | "early" | "pipeline" | StageName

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
  make(facts: PlanFacts, mode: Mode, route: PlanRoute): PlanStep
}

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
  foreign: Readonly<AnswerMasks>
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
export interface AnswerState extends RequestNotes, AnswerMasks {
  matched: RouteRuleMatch
  platform: Platform
  trace: TraceState | undefined
  warmup: boolean
  counted: ServerMetrics | undefined
  start: number
  /** No cache outside the app may keep the answer, and its headers say so. */
  keptByNone?: boolean
  /** Additional steps for foreign responses across all passes of this request. */
  foreign: Readonly<AnswerMasks>
}

/** Preserve steps requested by earlier passes and by the event itself. */
function mergeMasks(into: AnswerMasks, from: Readonly<AnswerMasks>): void {
  into.settle |= from.settle
  into.dress |= from.dress
  into.hook |= from.hook
  into.finish |= from.finish
}

/** One pass of a request through the plan; a rewrite's target pass has its own, sharing the event and the answer state. */
export class PlanContext {
  context: PlanFacts
  mode: Mode
  plan: RoutePlan
  readonly input: RequestInput
  /** The URL the pass answers; no step writes on it. */
  #url: URL | undefined
  get url(): URL {
    return (this.#url ??= new URL(this.input.url))
  }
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
  /** Each rewrite has a fresh pass and therefore a fresh path matcher. */
  matchesRequest?: ReturnType<typeof requestMatcher>
  #entered: Set<object> | undefined

  constructor(
    context: PlanFacts,
    mode: Mode,
    request: RequestInput,
    url: URL | Dispatch,
    event: HamurEvent,
    state: AnswerState,
    pass?: TargetPass,
  ) {
    this.context = context
    this.mode = mode
    if (url instanceof URL) {
      this.#url = url
      this.found = context.matchContext.find(url.pathname, request.method)
      this.plan = planOf(context, this.found, request.method, mode)
    } else {
      this.found = url.found
      this.plan = url.plan
    }
    mergeMasks(state, this.plan.asked)
    // Only rewrites combine plans. The first pass can borrow its plan's immutable masks.
    if (pass) {
      const combined = { ...state.foreign }
      mergeMasks(combined, this.plan.foreign)
      state.foreign = combined
    } else state.foreign = this.plan.foreign
    if (!this.plan.prepares) state.prepared = undefined
    this.input = request
    this.event = event
    this.state = state
    this.matched = NO_RULE
    this.rule = NO_RULE.rule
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

  get request(): Request {
    return requestOf(this.input)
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
    plan.route,
  )
  return plan.rest(ctx, noAnswer)
}

async function caught(ctx: PlanContext, error: unknown): Promise<Response> {
  if (error === FALL_THROUGH) throw error
  const { errorsContext } = ctx.context
  const { input: request, event, url } = ctx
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
  if (rule.prerender === "shell" && mayRender(ctx.plan.route) && !isPrerender(ctx.input)) noteShell(event)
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
  const { below, plan, input: request, url, event } = ctx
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
  eventInternals(event).actionCall = () => actionCallOf(context.matchContext, next)
  event.url = target
  event.params = {}
  if (status !== undefined) event.response.status = status
  ctx.state.rewritten = { from: visited[0]!, to: path }
  const asked = new URL(next.url)
  context.at(event, "request")
  ctx.rewritten = true
  return runPass(
    new PlanContext(context, MODES[ctx.mode.from].target, next, asked, event, ctx.state, {
      visited: [...visited, path],
      entered: ctx.entered,
      bodyLimit: ctx.bodyLimit,
      within,
    }),
  )
}

const rewritten = (ctx: PlanContext, value: HamurRewrite, within: PlanContext | undefined) =>
  rewriteTo(ctx, rewriteAppPath(value, ctx.context.routes), within, value.status)

async function runStage(
  stage: Composed<PlanContext>,
  ctx: PlanContext,
  next: () => Promise<Response>,
): Promise<Response> {
  return (await stage(ctx, next)) as Response
}

async function reroute(ctx: PlanContext, baseURL: string): Promise<Response | undefined> {
  const { url, below } = ctx
  const mapped = await rerouteInput(url, baseURL)
  if (mapped !== undefined && rewriteQuery(rewriteTarget(mapped), url.search) !== `${below}${url.search}`)
    return await rewriteTo(ctx, mapped, ctx)
  return undefined
}

type When = Pick<StepRow, "needed"> & Partial<Pick<StepRow, "runs" | "marks">>

const before = (
  group: Group,
  name: string,
  { needed, runs = always, marks }: When,
  make: (facts: PlanFacts, mode: Mode, route: PlanRoute) => BeforeStep["run"],
): StepRow => ({
  name,
  group,
  runs,
  needed,
  marks,
  make: (facts, mode, route) => ({ name, kind: "before", run: make(facts, mode, route) }),
})

const around = (
  group: Group,
  name: string,
  { needed, runs = always, marks }: When,
  make: (facts: PlanFacts, mode: Mode, route: PlanRoute) => AroundStep["run"],
): StepRow => ({
  name,
  group,
  runs,
  needed,
  marks,
  make: (facts, mode, route) => ({ name, kind: "around", run: make(facts, mode, route) }),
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

/** Whether the cors step answers a preflight before a handler or a page could; an app's own code is taken to run `routeRules()` first. */
const answersPreflight = ({ context, mode }: PlanContext): boolean => {
  const stages = stagesOf(context, mode)
  return (
    !mode.target &&
    context.runsStage("routeRules") &&
    stages.slice(0, stages.indexOf("routeRules")).every((name) => name === "staticFiles" || name === "middleware")
  )
}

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
      const { event, input } = ctx
      try {
        await resolveRequestTenant(facts.setupContext.tenants, event)
      } finally {
        const { admittedHost, ownOrigin } = eventInternals(event)
        if ((admittedHost !== undefined || ownOrigin !== undefined) && !ctx.plan.route.rules.constant) matchRules(ctx)
        const current = currentOf(input)
        if (current) notePlatformKept(event, current)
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
      ({ input, event }) =>
        input.headers.has("cookie") ? readDraftMode(event, draftBuild).then(() => undefined) : undefined,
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
  before(
    "request hook",
    "request hook",
    { runs: firstPass, needed: ({ hooked }) => hooked.request },
    ({ hooks }) =>
      ({ event }) =>
        runHook(hooks, "request", event),
  ),
  before("access", "access rules", GUARDED, ({ accessContext, runsStage, staticContext }) => async (ctx) => {
    const { request, event, url, rule, below } = ctx
    const { files, builtAssets, builtBaseURL } = staticContext
    const asked = ruleRequest(request, url, () => ownRequestURL(event).hostname)
    const setApi = (value: boolean) => {
      ctx.api = value
    }
    const preflights = () => answersPreflight(ctx)
    const access = accessStep(accessContext, request, event, rule, below, asked, preflights, setApi)
    // Under a base moved at run time the server's own files also answer below the build's base, where the rules hold as well.
    const builtFile =
      files && builtAssets && url.pathname.startsWith(builtAssets)
        ? accessStep(
            accessContext,
            request,
            event,
            rule,
            stripBase(url.pathname, builtBaseURL),
            asked,
            preflights,
            setApi,
          )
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
        custom && !SAFE_METHODS.has(ctx.input.method) ? earlyChecks(ctx) : undefined,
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

  before("staticFiles", "public file", WITH_FILES, ({ hooked }) => async (ctx) => {
    const { lookedUp, event } = ctx
    // Concurrent request hooks start before the first call into the file reader.
    if (!lookedUp && hooked.request && ctx.plan.route.file) await Promise.resolve()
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
    return withinDeadline(ctx.event, next())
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
        const headers = locationHeaders(listed.to, event.response.headers)
        return new Response(null, { status: listed.status, headers })
      },
  ),
  before("routeRules", "rule redirect", { runs: firstPass, needed: setBy("redirect") }, () => (ctx) => {
    const { rule, matched, url, event } = ctx
    if (!rule.redirect || ctx.isData) return undefined
    const { to, status } = ruleRedirect(matched, url.search, envTarget(matched, "redirect"))!
    return new Response(null, { status, headers: locationHeaders(to, event.response.headers) })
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
    (facts) =>
      facts.serverMiddleware.length || facts.setupContext.serverTiming
        ? (ctx) => runServerMiddleware(ctx, facts)
        : () => undefined,
  ),
  around(
    "middleware",
    "request list",
    { needed: (_facts, { list }) => list.steps.length > 0, marks: IN_MIDDLEWARE },
    ({ baseURL, caseSensitive, redirectAnswer, setupContext }, _mode, { list }) => {
      if (!list.steps.length) return (_ctx, next) => next()
      const run = composeRequestList<PlanContext>({
        ...list,
        applies: (ctx, step) => {
          const matches = (ctx.matchesRequest ??= requestMatcher(ctx.url.pathname, baseURL, caseSensitive))
          return matches(step, inputOf(ctx.event).method)
        },
        answer: (ctx, value) =>
          isRewrite(value)
            ? rewritten(ctx, value, ctx)
            : isRedirect(value)
              ? redirectAnswer(value, ctx.event, ctx.url)
              : toResponse(value, ctx.event),
        after: withAddedHeaders,
        run: setupContext.tracer
          ? ({ event }, step, work) => {
              const trace = sampledTrace(event)
              return trace
                ? spanResult(trace, `middleware ${step.name}`, { "hamur.middleware": step.name }, work)
                : work()
            }
          : (_ctx, _step, work) => work(),
      })
      return (ctx, next) => run(ctx, next as () => MaybePromise<Response>)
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
        const { event, rule, below } = ctx
        const component = serverComponentNameOf(below)
        if (component !== undefined)
          return serverComponentRoute(serverComponentContext, event, ctx.request, component, rule)
        const island = serverIslandNameOf(below)
        if (island !== undefined) return serverIslandRoute(serverComponentContext, event, ctx.request, island, rule)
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
        const { input: request, event, below } = ctx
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
    (facts, _mode, plan) => {
      const handler = (terminal: Terminal): BeforeStep["run"] => {
        if (terminal.kind === "malformed")
          return () => {
            throw createError({ status: 400 })
          }
        if (terminal.kind !== "handler") return () => undefined
        const run = composeHandler(facts, terminal.route, plan)
        if (!terminal.negotiates) return run
        return (ctx) => {
          noteNegotiated(ctx.event)
          return acceptsHtml(ctx.input) ? undefined : run(ctx)
        }
      }
      if (plan.terminal) return handler(plan.terminal)
      const handlers = new Map<Terminal, BeforeStep["run"]>()
      // An app matcher decides which terminal runs only when this stage asks.
      return (ctx) => {
        const { terminal } = ctx.found
        let run = handlers.get(terminal)
        if (!run) {
          run = handler(terminal)
          handlers.set(terminal, run)
        }
        return run(ctx)
      }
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
      const { rule, event } = ctx
      const { terminal } = ctx.found
      if (terminal.kind !== "options" && terminal.kind !== "not allowed") return undefined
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
        const { url, input: request, found, state } = ctx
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
    ({ pages }) =>
      (ctx) =>
        ctx.input.method !== "GET" && ctx.input.method !== "HEAD" ? pages?.post(ctx.event, ctx.rule) : undefined,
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
        const { event, input: request, url, rule } = ctx
        if (!concrete(ctx) && !pageMayAnswer(matchContext, request, url)) {
          ctx.api = true
          const answer = defaultMiss(ctx)
          if (answer) return answer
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

function stepOf(row: StepRow, facts: PlanFacts, mode: Mode, route: PlanRoute): PlanStep {
  const step = row.make(facts, mode, route)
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
  route: PlanRoute,
  end?: Composed<PlanContext>,
) =>
  compose(
    rows.filter(({ group }) => taken(group)).map((row) => stepOf(row, facts, mode, route)),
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
  (ctx, tail) =>
    attempt(
      () => stages(ctx, tail),
      (answer) => {
        ctx.closed = true
        return answer
      },
      (error) => {
        ctx.closed = true
        throw error
      },
    )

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
  route: PlanRoute,
): Composed<PlanContext> => {
  const refuses = outlivesAnswer(rows)
  const stages = names.reduceRight<Composed<PlanContext>>((rest, name) => {
    const stage = composeGroup((group) => group === name, rows, facts, mode, route, rest)
    return refuses && stage !== rest ? refusable(name, stage) : stage
  }, toTail)
  return refuses ? closing(stages) : stages
}

function composePlan(facts: PlanFacts, route: PlanRoute, mode: Mode): RoutePlan {
  const taken = rowsOf(facts, route, mode)
  const rows = facts.startError ? taken.filter(({ group }) => group === "rules" || group === "open") : taken
  const needs = new Map(ANSWER_STEPS.map((row) => [row, facts.everything || row.needed(facts, route)]))
  const apart = rows.some(({ group }) => group === "pipeline")
  const stages = apart ? undefined : composeStages(stagesOf(facts, mode), rows, facts, mode, route)
  return {
    route,
    steps: [...rows, ...ANSWER_STEPS.filter((row) => needs.get(row))].map(({ name }) => name),
    request: composeGroup(
      (group) => !isStage(group),
      rows,
      facts,
      mode,
      route,
      stages && composedByApp(facts, mode) ? releasing(stages) : stages,
    ),
    stages: apart
      ? (Object.fromEntries(
          STAGE_NAMES.map((name) => [name, composeGroup((group) => group === name, rows, facts, mode, route)]),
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
