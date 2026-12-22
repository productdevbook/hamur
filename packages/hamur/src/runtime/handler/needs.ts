import type { RouteRule } from "../../config/types.ts"
import { SAFE_METHODS } from "../../server/origin.ts"
import { MODES, type Mode, type PlanFacts, type PlanRoute } from "./facts.ts"

export const always = (): boolean => true

export const firstPass = ({ target }: Mode): boolean => !target
/** The first pass of a request that is served, not prerendered. */
export const servedFirst = ({ from, target }: Mode): boolean => !target && from !== "prerender"
export const askedFirst = (mode: Mode): boolean => mode === MODES.request.first
export const generated = (mode: Mode): boolean => mode === MODES.prerender.first

export const unsafe = ({ originCheck }: PlanFacts, { method }: PlanRoute): boolean =>
  originCheck !== false && !SAFE_METHODS.has(method)

/** The default stages check the origin in `routeRules()`, before any that asks again; an app's own order may lack it or have it later. */
export const reordered = (facts: PlanFacts, route: PlanRoute): boolean => facts.custom && unsafe(facts, route)

/** The handler routes of the entry end every request, so no stage after them answers. */
export const settles = ({ terminal }: PlanRoute): boolean =>
  terminal !== undefined &&
  terminal.kind !== "none" &&
  (terminal.kind === "options" || terminal.kind === "malformed" || !terminal.negotiates)

export const mayRender = (route: PlanRoute): boolean =>
  !settles(route) && (!route.entry || route.entry.page !== undefined || route.entry.malformed?.page === true)

export const mayBeMissing = (route: PlanRoute): boolean => !settles(route) && !route.entry?.concrete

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
export const reaches = ({ entry }: PlanRoute, path: string, under = false): boolean =>
  !entry || [entry.route, entry.page?.[0]].every((pattern) => pattern === undefined || mayMatch(pattern, path, under))

export const reachesEndpoints = (route: PlanRoute): boolean => reaches(route, "/_hamur", true)

export const setBy =
  (...keys: Array<keyof RouteRule>) =>
  (_facts: PlanFacts, { rules }: PlanRoute): boolean =>
    keys.some((key) => rules.keys.has(key))
