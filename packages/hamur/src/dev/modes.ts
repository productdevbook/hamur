import type { HamurContext } from "../build/context.ts"
import { isDynamicPage, leaves, pageUrl, probeOf } from "../build/prerender.ts"
import { modeText, routeMode } from "../build/route-report.ts"
import { createRouteRules } from "../shared/route-rules.ts"

/** What the badge of a route shows, by route name; `path` lets a page with no router find its route. */
export type DevModes = Record<string, { path: string; mode: string }>

/** The route report's mode of each page route from its rules; `hamur dev` renders every request, so `prerendered` is a rule that asks for a prerender. */
export function devModes(hamur: HamurContext): DevModes {
  const rules = createRouteRules(hamur.routeRules, hamur.options.app.caseSensitive)
  const modes: DevModes = {}
  for (const route of leaves(hamur.routes)) {
    const rule = rules.match(isDynamicPage(route.path) ? probeOf(route.path) : pageUrl(route.path)).rule
    const prerendered = rule.prerender === true || rule.prerender === "shell"
    modes[route.name] = { path: route.path, mode: modeText(routeMode(hamur.options, rule, prerendered), rule) }
  }
  return modes
}
