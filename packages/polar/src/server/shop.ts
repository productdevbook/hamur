import type { Database } from "@hamur/db"
import { redirect, type HamurRedirect } from "hamur/app"
import { createError, type HamurEvent } from "hamur/server"
import { absoluteUrl, DiagnosticError } from "hamur/server/internal"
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
  /** The external ID of the product with Polar's ID. */
  externalIdOf(polarId: string): Promise<string | null>
  /** The customer of the request, whose answer no cache keeps. */
  customer(event: HamurEvent): Promise<Customer | undefined>
  /** Counts a checkout of a guest by the address it is asked from, and throws a 429 above the limit. */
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
  status: string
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
export const OPEN = ["active", "trialing", "past_due", "unpaid", "paused"]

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
    async buyer(event: HamurEvent): Promise<Customer> {
      const found = await customer(event)
      if (!found || (await deletedAt(database(), server, found.id)))
        throw createError({ status: 401, message: "Unauthorized" })
      return found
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
    async standing(buyer: Customer): Promise<Customer> {
      const { id, linked } = buyer
      if (linked === undefined || (await customerAt(id))) return buyer
      await removeLink(database(), server, { id: linked, customer: id })
      return { ...buyer, id: linked, linked: undefined }
    },

    async subscriptionsOf(id: string): Promise<OpenSubscription[]> {
      const path = "/v1/subscriptions/"
      const answer = await call("GET", path, { query: { external_customer_id: id, status: OPEN, limit: 100 } })
      if (!answer.ok) throw refused("GET", path, answer)
      const items = isObject(answer.data) ? answer.data.items : undefined
      if (!Array.isArray(items)) throw unavailable(`answered GET ${path} without a list`, {})
      return items.map((item: unknown) => {
        if (!isObject(item) || typeof item.id !== "string" || typeof item.status !== "string")
          throw unavailable(`answered GET ${path} with what is no subscription`, {})
        const product = isObject(item.product) ? item.product.external_id : undefined
        return {
          id: item.id,
          status: item.status,
          cancelled: item.cancel_at_period_end === true,
          product: typeof product === "string" ? product : null,
          pending: pendingOf(item.pending_update),
        }
      })
    },
  }
}

/** Whether every benefit of the product is open. */
export function holds(state: CustomerState | undefined, { benefits }: PolarProduct): boolean {
  const granted = new Set(state?.benefits.map(({ benefit }) => benefit))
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
