import { currentOf } from "../../shared/request-input.ts"
import { BUILD_HEADER } from "../../app/app-update.ts"
import { holdAfterWork } from "../../server/after.ts"
import {
  ANSWER_PLACES,
  ask,
  noAnswerSteps,
  type AnswerMasks,
  type AnswerStepName,
  type Segment,
} from "../../server/answer-mask.ts"
import { withPrincipal } from "../../server/authz/expose.ts"
import { withBypassStatus } from "../../server/cache.ts"
import { eventInternals, eventStage } from "../../server/event.ts"
import { hasFetchRecord } from "../../server/fetch-log.ts"
import { markNetworkAnswer } from "../../server/fetch.ts"
import { SAFE_METHODS } from "../../server/origin.ts"
import { peekRequestId } from "../../server/telemetry/request-id.ts"
import { endSessions } from "../../server/session.ts"
import { isStreamBody } from "../../server/telemetry/trace.ts"
import { hasNonce } from "../../shared/prerender.ts"
import { CDN_CACHE_HEADERS } from "../../shared/shells.ts"
import { cdnCacheControl, cdnMayKeep, isStorable, sharedPastRule, withCdnTags } from "./cdn.ts"
import {
  runHook,
  attempt,
  goOn,
  composeAnswer,
  type MaybePromise,
  type AnswerHalf,
  type AnswerStep,
} from "./compose.ts"
import { NOINDEX_VALUE } from "./document.ts"
import { withSessionsWritten, report } from "./errors.ts"
import type { PlanFacts, PlanRoute } from "./facts.ts"
import { runsCode, functionLabelOf, routeOf } from "./match.ts"
import { reachesEndpoints, setBy } from "./needs.ts"
import type { PlanContext } from "./plan.ts"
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
} from "./response.ts"
import { withServerTiming, endRequestSpan } from "./tracing.ts"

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

/** The steps asked for by now, the foreign ones too unless the answer is still the one made with the prepared headers. */
function runSegment(
  segment: Segment,
  ctx: PlanContext,
  response: Response,
  next?: AnswerHalf<PlanContext>,
): MaybePromise<Response> {
  const masks = ctx.state
  const { foreign, made } = masks
  const mask = response === made ? masks[segment] : masks[segment] | foreign[segment]
  if (!mask) return next ? next(ctx, response) : response
  const answer = HALVES.composed(segment, mask)(ctx, response)
  return next ? goOn(ctx, answer, next) : answer
}

/** The settle, dress and hook segments. */
export function runAnswer(ctx: PlanContext, response: Response): MaybePromise<Response> {
  endSessions(ctx.event)
  return runSegment("settle", ctx, response, dress)
}

function dress(ctx: PlanContext, response: Response): MaybePromise<Response> {
  ctx.state.sent = true
  eventInternals(ctx.event).answer.answered = true
  return runSegment("dress", ctx, response, hook)
}

function hook(ctx: PlanContext, response: Response): MaybePromise<Response> {
  if (ctx.context.latest().hooked.beforeResponse) {
    ask(ctx.event, "before response hook")
    ask(ctx.event, "kept after the hook")
  }
  return runSegment("hook", ctx, response)
}

/** The finish segment, synchronous where its steps are. */
export function runFinish(ctx: PlanContext, response: Response): MaybePromise<Response> {
  const { event, state, context } = ctx
  const internals = eventInternals(event)
  internals.answer.storable = () => isStorable(context.cdnContext, response)
  // A platform's own waitUntil is called for each answer, whether or not a hook listens.
  if (state.platform.waitUntil || context.latest().hooked.afterResponse) ask(event, "after response hook")
  return runSegment("finish", ctx, response, handedOver)
}

function handedOver(ctx: PlanContext, response: Response): Response {
  eventInternals(ctx.event).handedOver = true
  return response
}

const keptByNone = (response: Response, { cdnCacheHeader, cdnTagHeader }: PlanFacts) =>
  withHeaders(response, [
    ["cache-control", "private, no-store"],
    ...[
      ...new Set([
        ...CDN_CACHE_HEADERS,
        "x-accel-expires",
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
    ({ input }, response) => withoutBodyForHead(input, response),
  ),
  answerStep(
    "pretty json",
    ({ dev }) => dev,
    ({ context, request }, response) => (context.dev ? prettyJson(response, request) : response),
  ),

  answerStep("cdn cache control", asked, ({ context, event, input, state }, response) =>
    cdnCacheControl(context.cdnContext, response, event, input, state.targetRule ?? state.matched.rule),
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
  answerStep("nonce", foreign, (ctx, response) => {
    if (!hasNonce(response)) return response
    const { context, state, url } = ctx
    return withNoStore(context.responseContext, response, state.targetRule ?? state.matched.rule, url.pathname)
  }),
  answerStep("shell", asked, ({ context, state }, response) => {
    return state.shell && !state.file ? keptByNone(response, context) : response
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
    ({ context, event, input }, response) => withETag(context.responseContext, response, event, input),
  ),

  answerStep("before response hook", asked, ({ context, event }, response) =>
    attempt(
      () => runHook(context.hooks, "beforeResponse", event, response),
      () => response,
      (error) => report(context.errorsContext, error, event, "hook", { handled: false }).then(() => response),
    ),
  ),
  // A read while the hook ran could still leave the caches, since no header was sent; one after this cannot.
  answerStep("kept after the hook", asked, ({ context, event, state }, response) =>
    (
      state.keptByNone && !eventInternals(event).answer.readNoStore
        ? sharedPastRule(context.cdnContext, response, event)
        : !cdnMayKeep(context.cdnContext, response, event)
    )
      ? keptByNone(response, context)
      : response,
  ),

  answerStep(
    "request log",
    ({ log }) => log.requestLog !== undefined,
    ({ context, event, input, url, state }, response) => {
      const { log, devFetchLog, matchContext } = context
      const { requestLog } = log
      if (
        !state.warmup &&
        requestLog?.wants(url.pathname, state.file === true) &&
        !(devFetchLog && hasFetchRecord(currentOf(input)))
      )
        requestLog.write(
          event,
          response,
          state.start,
          routeOf(matchContext, input),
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
    ({ context, event, input, state }, response) => {
      const { counted, start } = state
      counted?.end(input.method, eventStage(event).route, response.status, (performance.now() - start) / 1000)
      if (counted && context.lifetime === "request") event.waitUntil(counted.flush())
      return response
    },
  ),
  answerStep(
    "request span",
    ({ setupContext }) => setupContext.tracer !== undefined,
    ({ context, event, input, state }, response) =>
      state.trace?.span
        ? endRequestSpan(context.tracingContext, state.trace.span, event, input, response, state.platform)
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
    let returned = false
    const failed = (error: unknown) => report(context.errorsContext, error, event, "hook", { handled: false })
    event.waitUntil(
      Promise.resolve()
        .then(() => {
          const result = runHook(context.hooks, "afterResponse", event, response)
          returned = true
          return result
        })
        // A local fetch receives its answer before the error hook sees even a synchronous throw.
        .catch((error) => (returned ? failed(error) : Promise.resolve().then(() => failed(error)))),
    )
    return response
  }),
  answerStep("deadline body", asked, ({ event }, response) =>
    eventInternals(event).deadline ? timedBody(event, response) : response,
  ),
  answerStep("after work", foreign, ({ event, input, state }, response) =>
    holdAfterWork(event, isStreamBody(response) && response.body !== null)
      ? afterSent(event, input, response, state.platform)
      : response,
  ),
  answerStep("network mark", asked, ({ state }, response) => {
    if (state.proxied) markNetworkAnswer(response)
    return response
  }),
]

/** Shared by every handler of the process: a step reads what it needs from its context. */
export const HALVES = /* @__PURE__ */ answerHalves(ANSWER_STEPS)

export const masksOf = (taken: (row: AnswerRow) => boolean): AnswerMasks => {
  const masks = noAnswerSteps()
  for (const row of ANSWER_STEPS) if (taken(row)) masks[row.segment] |= row.bit
  return masks
}
