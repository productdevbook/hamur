import type { RouteRule } from "../../config/types.ts"
import type { HamurEvent } from "../../server/event.ts"
import type { accessRuleOf, createAccessRules, RuleRequest } from "../../shared/route-rules.ts"
import { isCorsPreflight } from "../../server/cors.ts"
import { noteAccessRule } from "../../server/cache.ts"
import { requireBasicAuth } from "../../server/crypto/basic-auth.ts"
import { restrictByRule } from "../../server/ip-restriction.ts"
import { isPrerender } from "../../shared/prerender.ts"

/** What the access step reads: the `ipRestriction` and `basicAuth` rules of the route rules. */
export interface AccessContext {
  ipRestrictionRules: ReturnType<typeof createAccessRules<"ipRestriction">>
  basicAuthRules: ReturnType<typeof createAccessRules<"basicAuth">>
  /** The key an access rule of a path comes from, read for an error message only. */
  accessRule: (path: string) => ReturnType<ReturnType<typeof accessRuleOf>>
}

/** The access rules of a request. `check` sets `api` while a rule runs, so its refusal is answered as an API error. */
export interface AccessCheck {
  /** A file name stands for its route only when that file answers, so the rule is known once the file is looked up. */
  fileDecides: boolean
  /** A rule covers a file that answers the path, so the file's answer is `private`. */
  guardsFile: boolean
  check(served: boolean): Promise<void>
}

/** The access step: the rules that match `below`, checked against the file that answers or the route. */
export function accessStep(
  context: AccessContext,
  request: Request,
  event: HamurEvent,
  rule: RouteRule,
  below: string | undefined,
  asked: RuleRequest,
  /** Whether the cors step answers a preflight of this pass. */
  answersPreflight: () => boolean,
  setApi: (api: boolean) => void,
): AccessCheck {
  const { ipRestrictionRules, basicAuthRules } = context
  const restriction =
    below === undefined || ipRestrictionRules.empty ? undefined : ipRestrictionRules.match(below, asked)
  const guard = below === undefined || basicAuthRules.empty ? undefined : basicAuthRules.match(below, asked)
  const check = async (served: boolean) => {
    if (isPrerender(request)) return
    const met = <T>(found: { files: T[]; route: T | false | undefined } | undefined): T[] =>
      !found ? [] : served ? found.files : found.route ? [found.route] : []
    const [ips, auths] = [met(restriction), met(guard)]
    if (ips.length || auths.length)
      noteAccessRule(event, () => {
        const { pattern, key } = context.accessRule(below!) ?? {
          pattern: below!,
          key: ips.length ? "ipRestriction" : "basicAuth",
        }
        return `route rule ${JSON.stringify(pattern)} ${key}`
      })
    for (const ip of ips) {
      setApi(true)
      restrictByRule(event, ip)
      setApi(false)
    }
    if (rule.cors && isCorsPreflight(event) && answersPreflight()) return
    for (const auth of auths) {
      setApi(true)
      await requireBasicAuth(event, auth)
      setApi(false)
    }
  }
  // The access rules of a path apply whoever answers it.
  const decides = (found: { files: unknown[]; route: unknown } | undefined) =>
    found !== undefined && JSON.stringify(found.files) !== JSON.stringify(found.route ? [found.route] : [])
  return {
    fileDecides: decides(restriction) || decides(guard),
    guardsFile: Boolean(restriction?.files.length || guard?.files.length),
    check,
  }
}
