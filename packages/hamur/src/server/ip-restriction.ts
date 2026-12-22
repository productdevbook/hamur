import { createError } from "../app/error.ts"
import type { ServerStep } from "../app/server-function.ts"
import type { HamurEvent } from "./event.ts"
import { getRequestIP } from "./utils.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { HAMUR_W2027 } from "../shared/diagnostics/texts/server.ts"
import {
  contains,
  ipRestrictionPlan,
  parseAddress,
  type IPRestrictionOptions,
  type IPRestrictionPlan,
} from "../shared/ip-ranges.ts"

const warned = { missing: false, unparsed: false }

/** A deny list must fail closed: an address it cannot read would pass it, so no address and one that does not parse are refused. */
function check(event: HamurEvent, plan: IPRestrictionPlan): void {
  const given = getRequestIP(event)
  const address = given === undefined ? undefined : parseAddress(given)
  if (!address) {
    const kind = given === undefined ? "missing" : "unparsed"
    if (!warned[kind]) {
      warned[kind] = true
      event.log
        .child({ name: "hamur" })
        .warn(
          diagnostic(
            HAMUR_W2027,
            given === undefined
              ? { problem: "a request has no readable client address", hint: " (set server.requestIP)" }
              : { problem: `the client address ${JSON.stringify(given)} does not parse`, hint: "" },
          ),
        )
    }
    throw createError({ status: 403, message: "Forbidden" })
  }
  const refused =
    plan.deny.some((range) => contains(range, address)) ||
    (plan.allow !== undefined && !plan.allow.some((range) => contains(range, address)))
  if (refused) throw createError({ status: 403, message: "Forbidden" })
}

/** A request step that answers 403 to an address in `deny`, or outside `allow` when it is given. */
export function ipRestriction(options: IPRestrictionOptions): ServerStep {
  const plan = ipRestrictionPlan(options)
  return async ({ event }) => check(event, plan)
}

const rulePlans = new Map<string, IPRestrictionPlan>()

/** The `ipRestriction` route rule; the config load already checked the lists, and each merged rule is parsed once. */
export function restrictByRule(event: HamurEvent, rule: IPRestrictionOptions): void {
  const key = JSON.stringify([rule.allow, rule.deny])
  let plan = rulePlans.get(key)
  if (!plan) rulePlans.set(key, (plan = ipRestrictionPlan(rule)))
  check(event, plan)
}
