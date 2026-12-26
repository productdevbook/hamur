import { defaultPipeline } from "../../pipeline/index.ts"
import { mayRunHook } from "../../hooks/index.ts"
import { stageOrder, type StageName } from "../../pipeline/stages.ts"
import { peekAppKey } from "../../server/crypto/app-key.ts"
import type { DraftBuild } from "../../server/draft.ts"
import { DEFAULT_MAX_BODY_SIZE } from "../../server/event.ts"
import { getReroute } from "../../shared/reroute.ts"
import type { ScopedRules } from "../../shared/route-rules.ts"
import type { RequestStep } from "../server-root.ts"
import type { RoutePlan } from "./plan.ts"
import type { Found, PlanEntry, Terminal } from "./find.ts"
import type { HandlerParts } from "./parts.ts"
import { JSON_TYPE } from "./server-function.ts"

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

/** A resolved, parameterless handler and its plan. The request supplies the URL if a step reads it. */
export interface Dispatch {
  pathname: string
  plan: RoutePlan
  found: Found
}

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
  /** Exact GET matches for this generation of hooks. Never holds an event or response. */
  dispatches: Map<string, Dispatch>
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
    dispatches: new Map(),
    prepared: preparedHeaders(responseContext.securityHeaders),
    latest,
  }
}
