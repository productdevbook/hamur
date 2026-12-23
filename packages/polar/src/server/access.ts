import type { Database } from "@hamur/db"
import { useEvent, type HamurEvent } from "hamur/server"
import { callerOf, DiagnosticError, isCacheFork, leaveCache } from "hamur/server/internal"
import type { BenefitName } from "../index.ts"
import type { PolarServer } from "../types.ts"
import { benefitsOf, billingOf, type Billing, type Names } from "./billing.ts"
import { readCopy, storeState, type CustomerCopy } from "./copy.ts"
import { customerId, requestCustomer, type CustomerSources } from "./customer.ts"
import type { DatedState } from "./read-state.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"
import { HAMUR_E7212 } from "../diagnostics/HAMUR_E7212.ts"

/** The customer of a request, or one by the ID the app gives, for a task or a listener. */
export type Who = HamurEvent | { customer: string }

export interface AccessOptions extends CustomerSources {
  server: PolarServer
  names: Names
  database(): Database
  /** The state of a customer, asked of Polar. */
  read(id: string): Promise<DatedState>
  now(): number
}

export interface Access {
  hasAccess(who: Who, benefit: BenefitName): Promise<boolean>
  getBilling(who: Who): Promise<Billing>
  refreshBilling(who: Who): Promise<Billing>
  /** Throws for a name the config does not list. */
  checkBenefit(call: string, benefit: unknown): void
  /** Whether the request's customer has `benefit`; `undefined` without a customer. */
  opens(event: HamurEvent, benefit: BenefitName): Promise<boolean | undefined>
}

/** Who is asked about, and the event the copy is read for; no event in a task. */
interface Asked {
  id: string
  event: HamurEvent | undefined
}

const REFRESH_EVERY = 5_000
/** The paths this instance logged, so one asked again does not log again. */
const LOGGED_MAX = 1_000

function runningEvent(): HamurEvent | undefined {
  try {
    return useEvent()
  } catch {
    return undefined
  }
}

/** Whether the answer is made for every visitor: the event, or a request that called it in process, fills a cache. */
function isForEveryone(event: HamurEvent): boolean {
  for (let at: HamurEvent | undefined = event; at; at = callerOf(at.request)) if (isCacheFork(at)) return true
  return false
}

export function createAccess({ server, names, database, read, now, ...sources }: AccessOptions): Access {
  const benefits = benefitsOf(names)
  const copies = new WeakMap<HamurEvent, Map<string, Promise<CustomerCopy>>>()
  const refreshed = new Map<string, number>()
  const logged = new Set<string>()

  const lateRead = (event: HamurEvent) => {
    const path = event.url.pathname
    if (logged.has(path)) return
    if (logged.size >= LOGGED_MAX) logged.clear()
    logged.add(path)
    event.log
      .child({ name: "polar" })
      .warn(
        `polar: ${path} asked what a customer has after its cached answer had begun, so it was answered as for a visitor without one; take the cache off the route, or ask before the page streams`,
      )
  }

  /** The request leaves every cache before it is known who asks, so no answer about one customer is stored for another. */
  async function askedOf(call: string, who: Who): Promise<Asked | undefined> {
    const given: unknown = who
    if (typeof given !== "object" || given === null)
      throw new DiagnosticError(HAMUR_E7201, {
        subject: `${call}: the first argument`,
        expected: "the event or { customer: id }",
        shown: given === null ? "null" : typeof given,
      })
    const did = "asked what a customer has"
    if (!("request" in who)) {
      const id = customerId(`${call}: customer`, who.customer)
      const event = runningEvent()
      if (event) leaveCache(event, did)
      return { id, event }
    }
    if (!leaveCache(who, did)) {
      lateRead(who)
      return undefined
    }
    if (isForEveryone(who)) return undefined
    const id = await requestCustomer(who, sources)
    return id === undefined ? undefined : { id, event: who }
  }

  /** The copy, read once for an event; `again` reads it anew for what the event asks from now on. */
  function copyOf({ id, event }: Asked, again = false): Promise<CustomerCopy> {
    if (!event) return readCopy(database(), server, id)
    const known = copies.get(event) ?? new Map<string, Promise<CustomerCopy>>()
    copies.set(event, known)
    const before = again ? undefined : known.get(id)
    if (before) return before
    const reading = readCopy(database(), server, id)
    known.set(id, reading)
    reading.catch(() => {
      if (known.get(id) === reading) known.delete(id)
    })
    return reading
  }

  /** Takes the one read of 5 seconds for `id`; no other call of this instance gets it, since nothing is awaited here. */
  function mayRefresh(id: string): boolean {
    const at = now()
    const last = refreshed.get(id)
    if (last !== undefined && at - last < REFRESH_EVERY) return false
    // Set anew it stands last, so those that are over are in front.
    refreshed.delete(id)
    refreshed.set(id, at)
    for (const [key, then] of refreshed) {
      if (at - then < REFRESH_EVERY) break
      refreshed.delete(key)
    }
    return true
  }

  const billing = ({ state }: CustomerCopy) => billingOf(state, names)

  function checkBenefit(call: string, benefit: unknown): void {
    if (typeof benefit === "string" && benefits.includes(benefit)) return
    throw new DiagnosticError(HAMUR_E7212, {
      call,
      name: typeof benefit === "string" ? JSON.stringify(benefit) : typeof benefit,
      list: "the benefits of polar.products",
      known: benefits.join(", "),
    })
  }

  async function opened(call: string, who: Who, benefit: BenefitName): Promise<boolean | undefined> {
    checkBenefit(call, benefit)
    const asked = await askedOf(call, who)
    if (!asked) return undefined
    const { state } = await copyOf(asked)
    return state?.benefits.some((granted) => granted.benefit === benefit) ?? false
  }

  return {
    checkBenefit,
    opens: (event, benefit) => opened("requireAccess", event, benefit),
    hasAccess: async (who, benefit) => (await opened("hasAccess", who, benefit)) ?? false,
    async getBilling(who) {
      const asked = await askedOf("getBilling", who)
      return asked ? billing(await copyOf(asked)) : billingOf(undefined, names)
    },
    async refreshBilling(who) {
      const asked = await askedOf("refreshBilling", who)
      if (!asked) return billingOf(undefined, names)
      if (!mayRefresh(asked.id)) return billing(await copyOf(asked, true))
      const copy = await copyOf(asked, true)
      // Another instance may have asked: the row says when Polar last did.
      if (copy.asOf && Math.abs(now() - copy.asOf.getTime()) < REFRESH_EVERY) return billing(copy)
      const { state, asOf } = await read(asked.id)
      await storeState(database(), server, asked.id, state, asOf)
      return billing(await copyOf(asked, true))
    },
  }
}
