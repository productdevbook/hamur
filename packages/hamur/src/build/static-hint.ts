import { createRouter } from "../router/router.ts"
import { expandOptional } from "../router/pattern.ts"
import { splitRuleKey, hasConstraint, type RuleEntry } from "../shared/route-rules.ts"
import type { HamurContext } from "./context.ts"
import { doorTable, serverRootOrder } from "./functions.ts"
import { isDynamicPage, leaves, pageUrl } from "./prerender.ts"

export const STATIC_HINT = `All routes are prerendered and nothing runs on the server; preset "static" would ship no server bundle`

/** The keys a static host takes as `_headers` and `_redirects`, and the build's own `prerender`. */
const FILE_KEYS = new Set(["prerender", "headers", "redirect"])

function ruleServes(hamur: HamurContext): boolean {
  return Object.entries(hamur.routeRules ?? {}).some(([key, value]) => {
    const { method, pattern } = splitRuleKey(key)
    const entries: RuleEntry[] = Array.isArray(value) ? value : [value]
    const scoped = method !== undefined || hasConstraint(pattern) || entries.some((entry) => entry.when !== undefined)
    return entries.some(
      (rule) =>
        rule.prerender === "shell" ||
        Object.entries(rule).some(
          ([name, setting]) =>
            name !== "when" &&
            setting !== undefined &&
            setting !== false &&
            (!FILE_KEYS.has(name) || (scoped && name !== "prerender")),
        ),
    )
  })
}

/** A page route counts as prerendered when its path was written; a dynamic one only when `dynamicParams = false` closes its set, so no other URL falls through to the server. */
function pagesPrerendered(hamur: HamurContext, written: string[]): boolean {
  const pages = leaves(hamur.routes)
  if (!pages.length) return false
  return pages.every((route) => {
    if (!isDynamicPage(route.path)) return written.includes(pageUrl(route.path))
    if (!route.fixedParams) return false
    const router = createRouter<true>({ caseSensitive: hamur.options.app.caseSensitive, escapes: true })
    for (const path of expandOptional(route.path)) router.insert(path, true)
    return written.some((path) => router.match(path) !== undefined)
  })
}

/** Whether a server-preset build served nothing dynamic, reading the scan, the rule table and the paths the prerender wrote. */
export function staticWouldDo(hamur: HamurContext, written: string[]): boolean {
  if (hamur.serverRoutes.length) return false
  if (Object.keys(hamur.options.scheduledTasks).length || hamur.options.tasks.runOnStart.length) return false
  if (serverRootOrder(doorTable(hamur)).some(({ root }) => root.middleware.length)) return false
  if (ruleServes(hamur)) return false
  return pagesPrerendered(hamur, written)
}
