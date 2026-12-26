import { isRedirect } from "../../app/redirect.ts"
import type { RouteRule } from "../../config/types.ts"
import { implicitTags } from "../../server/cache-tag.ts"
import { corsHeaders } from "../../server/cors.ts"
import { requestNonce } from "../../server/csp.ts"
import { skipsCaches } from "../../server/draft.ts"
import { eventInternals, eventStage, heldHeaders, writtenHeaders, type HamurEvent } from "../../server/event.ts"
import { handlerAnswer, runHandler, withWrittenHeaders, type EventHandler } from "../../server/handler.ts"
import { maintenanceAnswer } from "../../server/maintenance.ts"
import { originCheck as checkOrigin } from "../../server/origin.ts"
import { limitByRule } from "../../server/rate-limit.ts"
import { loadHandler, type LazyServerRoute } from "../../server/routes.ts"
import { addServerTiming } from "../../server/telemetry/server-timing.ts"
import { spanResult } from "../../server/telemetry/trace.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2482 } from "../../shared/diagnostics/server/HAMUR_E2482.ts"
import { fillEnvTarget } from "../../shared/env-ref.ts"
import { cachesAnswers, ruleTarget, type RouteRuleMatch } from "../../shared/route-rules.ts"
import { envValue } from "../env.ts"
import {
  pageCache,
  keptInFunction,
  noteBypass,
  collectsTags,
  withSeedTags,
  askedPath,
  routeName,
  routeCache,
  answersPerCaller,
} from "./cache.ts"
import { attempt, whenReady, NEXT_STAGE, type Answer, type MaybePromise } from "./compose.ts"
import { responseHooks } from "./document.ts"
import { defaultMiss, rendered } from "./errors.ts"
import { MODES, type PlanFacts, type PlanRoute } from "./facts.ts"
import type { Found } from "./find.ts"
import { functionIdOf } from "./match.ts"
import { noteKeptByCdnAlone, noteProxied } from "./notes.ts"
import type { PlanContext } from "./plan.ts"
import { withHeaders, withStepHeaders, proxy } from "./response.ts"
import { functionReply, routeHandler } from "./server-function.ts"
import { staticStep } from "./static.ts"
import { sampledTrace, timed } from "./tracing.ts"

/** Fills a target's leading `{env:NAME}` from the value `app/env.ts` read at start, for the key whose rule set it. */
export const envTarget =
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

export const originStep = (ctx: PlanContext): undefined => {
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
export function revalidated(ctx: PlanContext): MaybePromise<Answer> {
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
  return answer
}

export const lookUpFile = (ctx: PlanContext): MaybePromise<Answer> =>
  ctx.plan.route.file
    ? staticStep(ctx.context.staticContext, ctx.input, ctx.event, ctx.url, ctx.rule, ctx.mode.target, ctx.guardsFile)
    : undefined

// A rewrite's target pass, the prerender and renderPage answer here
export const forwards = ({ context, mode }: PlanContext) =>
  context.fallbackPrefix !== undefined && mode === MODES.request.first

export const concrete = (ctx: PlanContext): boolean =>
  (ctx.concrete ??= ctx.context.runsStage("pages", ctx.event) && ctx.found.entry.concrete)

/** A route-rule cache may answer without rendering, so the page's path is noted here for `http.route`. */
function notePageRoute(event: HamurEvent, found: Found): void {
  const { page } = found
  if (page || !found.entry.malformed?.page) eventStage(event).route = page?.chain.at(-1)?.path
}

export async function pageAnswer(ctx: PlanContext): Promise<Response> {
  const { event, rule, input: request, context } = ctx
  const { pageAsk } = ctx.state
  const { cacheContext, setupContext, errorsContext, documentContext, render } = context
  // A nonce page is rendered for its own request and never kept, so it neither reads nor refreshes an entry.
  const kept = keptInFunction(cacheContext, event, rule)
  const cached = requestNonce(event) || pageAsk ? undefined : pageCache(cacheContext, rule, request, kept)
  if (!requestNonce(event) && !kept && !skipsCaches(event) && !pageAsk) noteKeptByCdnAlone(event)
  if (!cached) noteBypass(cacheContext, event, rule, request)
  if (cached && setupContext.metrics) notePageRoute(event, ctx.found)
  if (
    !cached &&
    !ctx.found.asksApp &&
    !ctx.found.page &&
    !ctx.found.entry.malformed?.page &&
    !context.rootNotFound &&
    context.notFoundMode === "root" &&
    !collectsTags(cacheContext, event) &&
    !eventInternals(event).answer.keptByPlatform
  ) {
    const answer = defaultMiss(ctx)
    if (answer) return answer
  }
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
export async function releaseFile({ lookedUp }: PlanContext): Promise<void> {
  if (lookedUp && !lookedUp.taken) await lookedUp.file?.body?.cancel().catch(() => {})
}

type RouteAnswer = (event: HamurEvent, handler: EventHandler) => MaybePromise<Response>
type HandlerStepAnswer = Response | typeof NEXT_STAGE

/** One chain per plan. A request still chooses whether a cache applies and whether its trace is sampled. */
export function composeHandler(
  { setupContext, serverFunctionContext, cacheContext }: PlanFacts,
  route: LazyServerRoute,
  plan: PlanRoute,
) {
  const handler = routeHandler(serverFunctionContext, route)
  const { constant } = plan.rules
  const cacheable = (plan.method === "GET" || plan.method === "HEAD") && (!constant || cachesAnswers(constant.rule))
  const mark = setupContext.metrics || route.fn.websocket
  // Our own handler always returns a Response and has no handler hooks. A cache may supply a different handler.
  const direct: RouteAnswer = (event, chosen) =>
    chosen === handler ? handler.handler(event) : handlerAnswer(chosen, event)
  const answer: RouteAnswer = (event, chosen) =>
    collectsTags(cacheContext, event)
      ? withSeedTags(
          cacheContext,
          event,
          () => direct(event, chosen),
          () => implicitTags(askedPath(cacheContext, event), { layouts: true }),
        )
      : direct(event, chosen)
  const measured: RouteAnswer = setupContext.serverTiming
    ? (event, chosen) => timed(event, "handler", () => answer(event, chosen))
    : answer
  const run: RouteAnswer = setupContext.tracer
    ? (event, chosen) => {
        const trace = sampledTrace(event)
        return trace
          ? spanResult(trace, `handler ${route.path}`, { "http.route": route.path }, () => measured(event, chosen))
          : measured(event, chosen)
      }
    : measured
  const ended = (event: HamurEvent, chosen: EventHandler, response: Response): HandlerStepAnswer => {
    if (eventInternals(event).passedOn) return NEXT_STAGE
    if (chosen !== handler) return response
    const { notes } = eventInternals(event)
    const copied = notes?.copied
    if (copied?.response === response && copied.headers === writtenHeaders(event)) return response
    const held = heldHeaders(event)
    if (held && notes?.made === response) {
      // Work the handler left running wrote headers after the answer was made. They win over the app's defaults.
      notes.prepared?.forEach((_, name) => name !== "content-type" && response.headers.delete(name))
      notes.made = undefined
    }
    return withWrittenHeaders(response, held)
  }
  function answered(event: HamurEvent, chosen: EventHandler): MaybePromise<HandlerStepAnswer> {
    const response = run(event, chosen)
    return response instanceof Promise
      ? response.then((late) => ended(event, chosen, late))
      : ended(event, chosen, response)
  }
  return (ctx: PlanContext): MaybePromise<Response | typeof NEXT_STAGE> => {
    const { event, input, rule } = ctx
    event.params = ctx.found.params
    if (mark) eventStage(event).route = route.path
    if (!cacheable) return answered(event, handler)
    const kept = keptInFunction(cacheContext, event, rule)
    const cached = routeCache(cacheContext, route, handler, rule, input, kept)
    if (!kept && !skipsCaches(event)) noteKeptByCdnAlone(event)
    if (cached === handler) {
      if (!route.fn.websocket) noteBypass(cacheContext, event, rule, input)
      return answered(event, handler)
    }
    return answersPerCaller(route).then((perCaller) => {
      if (perCaller) noteBypass(cacheContext, event, rule, input)
      return answered(event, perCaller ? handler : cached)
    })
  }
}

export function runServerMiddleware(
  ctx: PlanContext,
  { setupContext, serverMiddleware, redirectAnswer }: PlanFacts,
): MaybePromise<Answer> {
  const { event, entered, url } = ctx
  const trace = sampledTrace(event)
  const middlewareStart = setupContext.serverTiming ? performance.now() : 0
  let index = 0
  function failed(error: unknown) {
    if (isRedirect(error)) return redirectAnswer(error, event, url)
    throw error
  }
  function resume(response?: Response): MaybePromise<Answer> {
    while (!response && index < serverMiddleware.length) {
      const entry = serverMiddleware[index++]!
      if (entered.has(entry)) continue
      entered.add(entry)
      const work = () =>
        attempt(
          () => whenReady(loadHandler(entry), (handler) => handlerAnswer(handler, event, "next")),
          (answer) => answer,
          failed,
        )
      const result = trace
        ? spanResult(trace, `middleware ${entry.name}`, { "hamur.middleware": entry.name }, work)
        : work()
      if (result instanceof Promise) return result.then(resume)
      response = result
    }
    if (setupContext.serverTiming) addServerTiming(event, "mw", performance.now() - middlewareStart)
    return response
  }
  return resume()
}

export async function maintenanceStep(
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

export async function limitRate(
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

export async function ruleProxy(ctx: PlanContext): Promise<Response> {
  const { rule, event, matched, url } = ctx
  ctx.api = true
  noteProxied(event)
  return withStepHeaders(
    await proxy(event, ruleTarget(rule.proxy!, matched, "proxy", envTarget(matched, "proxy")), url, rule.bodyLimit),
    event,
  )
}

export async function fallbackProxy(ctx: PlanContext, fallbackPrefix: string) {
  const { event, url, rule } = ctx
  ctx.api = true
  noteProxied(event)
  return withStepHeaders(
    await proxy(event, `${fallbackPrefix}${url.pathname}${url.search}`, url, rule.bodyLimit),
    event,
  )
}

export function earlyChecks(ctx: PlanContext): MaybePromise<Answer> {
  return whenReady(ctx.mode.target ? undefined : revalidated(ctx), (endpoint) => endpoint ?? originStep(ctx))
}
