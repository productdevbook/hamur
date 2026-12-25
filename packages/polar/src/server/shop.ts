import type { Database } from "@hamur/db"
import { redirect, type HamurRedirect } from "hamur/app"
import { createError, type HamurEvent } from "hamur/server"
import { absoluteUrl, clearMemo, DiagnosticError } from "hamur/server/internal"
import type { ProductName } from "../index.ts"
import type { PolarProduct, PolarServer } from "../types.ts"
import type { Names } from "./billing.ts"
import { checkBy, deletedAt, readCopy } from "./copy.ts"
import type { Customer } from "./customer.ts"
import type { Events } from "./events.ts"
import { removeLink } from "./links.ts"
import { customerPath } from "./read-state.ts"
import { isMissing, refused, unavailable, type PolarCall } from "./request.ts"
import { isObject, polarIdOf, type CustomerState, type DatedState } from "./state.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"
import { HAMUR_E7212 } from "../diagnostics/HAMUR_E7212.ts"

export interface ShopOptions {
  server: PolarServer
  names: Names
  redirect: { pricing: string; account: string }
  baseURL: string
  database(): Database
  call: PolarCall
  /** The state of a customer, asked of Polar. */
  read(id: string): Promise<DatedState>
  store: Events["store"]
  link: Events["link"]
  /** The external ID of the product with Polar's ID. */
  externalIdOf(polarId: string): Promise<string | null>
  /** The customer of the request, whose answer no cache keeps. */
  customer(event: HamurEvent): Promise<Customer | undefined>
  /** Counts a checkout of a guest by the address it is asked from, and throws a 429 above the limit. */
  getProducts: import("./products.ts").Products["getProducts"]
  limitGuest(event: HamurEvent): Promise<void>
  /** The origin that Polar sends the buyer back to. */
  origin(event: HamurEvent): string
  sleep(ms: number): Promise<void>
  now(): number
}

/** A subscription that is not over, as Polar lists it. */
export interface OpenSubscription {
  id: string
  /** The product's external ID. */
  product: string | null
  status: (typeof OPEN)[number]
  data: Record<string, unknown>
  /** It ends with its period. */
  cancelled: boolean
  /** What changes when the next period begins: Polar's ID of the product, and whether nothing but the customer's own change of it waits. */
  pending: { product: string | null; alone: boolean } | null
}

/** Polar's customer with an ID of the app. */
export interface PolarCustomer {
  /** Polar's own ID. */
  id: string
  email: string | undefined
}

const MINUTE = 60_000

/** All but those that are over: a payment that failed can still go through, and a paused one can go on. */
const OPEN = ["active", "trialing", "past_due", "unpaid", "paused", "trial_ended"] as const

/** Read every page before revoking anything, since a revocation changes the pages. */
export async function openSubscriptions(
  call: PolarCall,
  customer: { customer_id: string } | { external_customer_id: string },
  status: readonly string[] = OPEN,
) {
  const path = "/v1/subscriptions/"
  const result: Array<Record<string, unknown> & { id: string }> = []
  for (let page = 1; ; page++) {
    const answer = await call("GET", path, { query: { ...customer, status, limit: 100, page } })
    if (!answer.ok) throw refused("GET", path, answer)
    const data = answer.data
    if (!isObject(data) || !Array.isArray(data.items)) throw unavailable(`answered GET ${path} without a list`, {})
    for (const item of data.items) {
      if (!isObject(item) || typeof item.id !== "string")
        throw unavailable(`answered GET ${path} with what is no subscription`, {})
      result.push({ ...item, id: item.id })
    }
    const last = isObject(data.pagination) ? data.pagination.max_page : undefined
    if (typeof last !== "number" || page >= last || !data.items.length) return result
  }
}

/** What else can wait for the next period, or say that the seller planned it. */
const PLANNED = ["seats", "units", "discount_id", "catalog_migration_id"]

function pendingOf(update: unknown): OpenSubscription["pending"] {
  if (!isObject(update)) return null
  const { product_id: product, discount_unset: unset } = update
  return {
    product: typeof product === "string" ? product : null,
    alone: unset !== true && PLANNED.every((field) => update[field] === null || update[field] === undefined),
  }
}

export const isRunning = ({ status }: { status: string }): boolean => status === "active" || status === "trialing"

export type Shop = ReturnType<typeof createShop>

/** What the checkout, the portal and the change of a plan share. */
export function createShop(options: ShopOptions) {
  const { server, names, baseURL, database, call, read, store, customer, origin, now } = options

  /** The customer, asked of Polar; `undefined` for one it does not know. */
  async function customerAt(id: string): Promise<PolarCustomer | undefined> {
    const path = customerPath(id)
    const answer = await call("GET", path)
    if (!answer.ok) {
      if (isMissing(answer)) return undefined
      throw refused("GET", path, answer)
    }
    const polarId = polarIdOf(answer.data)
    if (polarId === undefined) throw unavailable("answered GET /v1/customers/external/<id> without a customer", {})
    const email = isObject(answer.data) ? answer.data.email : undefined
    return { id: polarId, email: typeof email === "string" ? email : undefined }
  }

  return {
    ...options,

    /** The customer of the request; a 401 without one, and for one whose account is deleted, whose session elsewhere may still go on. */
    async buyer(event: HamurEvent, portal = false): Promise<Customer> {
      const found = await customer(event)
      if (!found || (await deletedAt(database(), server, found.linked?.id ?? found.id)))
        throw createError({ status: 401, message: "Unauthorized" })
      if (found.member && (await deletedAt(database(), server, found.member.id)))
        throw createError({ status: 401, message: "Unauthorized" })
      if (!portal && found.pays === false)
        throw createError({ status: 403, message: "This needs someone who pays for the team" })
      return found
    },

    checkPlan(caller: string, name: unknown): void {
      if (!this.productOf(caller, name).interval)
        throw new DiagnosticError(HAMUR_E7201, {
          subject: caller + ": product",
          expected: "a product with an interval",
          shown: JSON.stringify(name),
        })
    },

    async afterPlan(event: HamurEvent, id: string, changed: boolean): Promise<HamurRedirect> {
      try {
        await this.refresh(id)
      } catch (error) {
        noteFailure(event, error)
      }
      if (changed) await this.readAgain(id)
      clearMemo(event)
      return redirect(options.redirect.account, 303)
    },

    productOf(caller: string, name: unknown): PolarProduct {
      if (typeof name === "string" && Object.hasOwn(names.products, name)) return names.products[name]!
      throw new DiagnosticError(HAMUR_E7212, {
        call: caller,
        name: typeof name === "string" ? JSON.stringify(name) : typeof name,
        list: "polar.products",
        known: Object.keys(names.products).join(", "),
      })
    },

    /** Those of a product the config lists. The others may belong to another app of the organization. */
    ownOf: <T extends { product: string | null }>(held: readonly T[]): Array<T & { product: ProductName }> =>
      held.filter(
        (row): row is T & { product: ProductName } =>
          row.product !== null && Object.hasOwn(names.products, row.product),
      ),

    addressOf: (event: HamurEvent, path: string): string => absoluteUrl(origin(event), baseURL, path),

    stateOf: async (id: string): Promise<CustomerState | undefined> => (await readCopy(database(), server, id)).state,

    /** Asks Polar for the state and stores it; the copy after that, which may be a later one. */
    async refresh(id: string): Promise<CustomerState | undefined> {
      await store(id, await read(id))
      return (await readCopy(database(), server, id)).state
    },

    /** For a state that may be the one before a change: has it read again in a minute, since the webhook that corrects it may be lost. */
    readAgain: (id: string): Promise<void> => checkBy(database(), server, id, new Date(now() + MINUTE)),

    customerAt,

    /** The buyer, whose link ends here when the other app's customer is gone from Polar: whoever came back under that ID would be deleted by that app again. */
    async standing(event: HamurEvent, buyer: Customer): Promise<Customer> {
      const { id, linked } = buyer
      if (!linked || (await customerAt(id))?.id === linked.polarId) return buyer
      await removeLink(database(), server, linked)
      clearMemo(event)
      return { ...buyer, id: linked.id, linked: undefined }
    },

    async subscriptionsOf(id: string, linked?: { polarId: string }): Promise<OpenSubscription[]> {
      const customer = linked ? { customer_id: linked.polarId } : { external_customer_id: id }
      const items = await openSubscriptions(call, customer)
      return items.map((item) => {
        const status = OPEN.find((status) => status === item.status)
        if (!status) throw unavailable(`answered GET /v1/subscriptions/ with what is no subscription`, {})
        const product = isObject(item.product) ? item.product.external_id : undefined
        return {
          id: item.id,
          data: item,
          status,
          cancelled: item.cancel_at_period_end === true,
          product: typeof product === "string" ? product : null,
          pending: pendingOf(item.pending_update),
        }
      })
    },
  }
}

/** Whether every benefit of the product is open. */
export function holds(
  state: CustomerState | undefined,
  { benefits, per }: PolarProduct,
  seats: boolean,
  user?: string,
): boolean {
  const granted = new Set(
    state?.benefits
      .filter((g) => !seats || (per === "seat" ? g.to === "member" && !!user && g.user === user : g.to !== "member"))
      .map(({ benefit }) => benefit),
  )
  return benefits.every((benefit) => granted.has(benefit))
}

/** The answer that sends the visitor to a page of Polar. Its address opens the checkout or the portal to whoever has it. */
export function sendTo(event: HamurEvent, url: string): HamurRedirect {
  event.response.headers.set("cache-control", "private, no-store")
  return redirect(url, { status: 303, external: true })
}

/** A state that could not be read shows no error page to someone who may have paid: a webhook stores it later. */
export function noteFailure(event: HamurEvent, error: unknown): void {
  // A Polar that is down is in the log already.
  if ((error as { status?: unknown }).status !== 503) event.log.child({ name: "polar" }).error((error as Error).message)
  event.response.headers.delete("retry-after")
}
