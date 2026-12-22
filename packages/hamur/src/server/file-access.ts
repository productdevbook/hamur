import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2432 } from "../shared/diagnostics/texts/server.ts"
import { isHamurError } from "../app/error.ts"
import { isPrerender } from "../shared/prerender.ts"
import { accessRuleOf, createAccessRules, type RouteRule, type RouteRuleTable } from "../shared/route-rules.ts"
import { markNoStore, noteAccessRule } from "./cache.ts"
import { requireBasicAuth } from "./crypto/basic-auth.ts"
import type { HamurEvent } from "./event.ts"
import { restrictByRule } from "./ip-restriction.ts"

type AccessRule = Pick<RouteRule, "basicAuth" | "ipRestriction">

interface FileAccess {
  enforce(event: HamurEvent, path: string): Promise<boolean>
  allowed(event: HamurEvent, paths: () => string[]): Promise<((path: string) => boolean) | undefined>
  ruleOf: ReturnType<typeof accessRuleOf>
}

async function check(event: HamurEvent, rule: AccessRule): Promise<void> {
  if (rule.ipRestriction) restrictByRule(event, rule.ipRestriction)
  if (rule.basicAuth) await requireBasicAuth(event, rule.basicAuth)
}

/** Whether `event` passes `rule`, with nothing written to the event. */
async function passes(event: HamurEvent, rule: AccessRule): Promise<boolean> {
  try {
    if (rule.ipRestriction) restrictByRule(event, rule.ipRestriction)
    if (rule.basicAuth) {
      const probe = { request: event.request, response: { headers: new Headers() }, context: {} }
      await requireBasicAuth(probe as unknown as HamurEvent, rule.basicAuth)
    }
    return true
  } catch (error) {
    if (isHamurError(error) && (error.status === 401 || error.status === 403)) return false
    throw error
  }
}

/** The access rules of the table, for what is read by path and not asked for at its own address; `undefined` when it has none. */
export function createFileAccess(table: RouteRuleTable, caseSensitive: boolean): FileAccess | undefined {
  const ruleOf = accessRuleOf(table, caseSensitive)
  if (ruleOf.empty) return undefined
  const ips = createAccessRules(table, "ipRestriction", caseSensitive)
  const auths = createAccessRules(table, "basicAuth", caseSensitive)
  /** Each rule a GET of `path` can meet, by its JSON. */
  const rulesOf = (path: string): Map<string, AccessRule> => {
    const ip = ips.match(path)
    const auth = auths.match(path)
    const rules: AccessRule[] = [
      ...[...ip.files, ip.route].map((ipRestriction) => ({ ipRestriction })),
      ...[...auth.files, auth.route].map((basicAuth) => ({ basicAuth })),
    ].filter((rule: AccessRule) => rule.ipRestriction || rule.basicAuth)
    return new Map(rules.map((rule) => [JSON.stringify(rule), rule]))
  }
  const unstored = (event: HamurEvent, path: string): void => {
    markNoStore(event)
    const guard = () => {
      const found = ruleOf(path)
      return found ? `route rule ${JSON.stringify(found.pattern)} ${found.key}` : "an access rule"
    }
    noteAccessRule(event, guard, path)
  }
  const known = new Map<string, Map<string, AccessRule>>()
  const pageRules = (path: string): Map<string, AccessRule> => {
    let rules = known.get(path)
    if (!rules) known.set(path, (rules = rulesOf(path)))
    return rules
  }
  return {
    ruleOf,
    async enforce(event, path) {
      const rules = rulesOf(path)
      if (!rules.size || isPrerender(event.request)) return false
      unstored(event, path)
      for (const rule of rules.values()) await check(event, rule)
      return true
    },
    async allowed(event, paths) {
      const asked = paths()
      const rules = new Map(asked.flatMap((path) => [...pageRules(path)]))
      if (!rules.size) return undefined
      unstored(
        event,
        asked.find((path) => pageRules(path).size)!,
      )
      const passed = new Set<string>()
      for (const [id, rule] of rules) if (await passes(event, rule)) passed.add(id)
      return (path) => [...pageRules(path).keys()].every((id) => passed.has(id))
    },
  }
}

let app: { access: FileAccess | undefined } | undefined

/** Called by the app handler with the access rules of the `routeRules` it was given. */
export function setFileAccess(access: FileAccess | undefined): void {
  app = { access }
}

function current(name: string): FileAccess | undefined {
  if (!app) throw new DiagnosticError(HAMUR_E2432, { call: name, hint: "" })
  return app.access
}

/**
 * Applies the `ipRestriction` and `basicAuth` rules of the page or public file at `path`, below `app.baseURL`, to `event`: throws
 * the 403 or 401 of the rule. True when a rule covers the path; the answer is then for this caller only and no cache stores it. A 500
 * where the platform keeps the answer for everyone.
 */
export async function requireFileAccess(event: HamurEvent, path: string): Promise<boolean> {
  return (await current("requireFileAccess")?.enforce(event, path)) ?? false
}

/**
 * Which of `paths` the request passes the access rules of; `undefined` when none of them has one. Otherwise the answer is for
 * this caller only and no cache stores it.
 */
export async function allowedPaths(
  event: HamurEvent,
  paths: () => string[],
): Promise<((path: string) => boolean) | undefined> {
  return current("allowedPaths")?.allowed(event, paths)
}

/** `accessRuleOf` over the rules of the running app; `undefined` when it has no access rule. */
export function appAccessRuleOf(): ReturnType<typeof accessRuleOf> | undefined {
  return current("appAccessRuleOf")?.ruleOf
}
