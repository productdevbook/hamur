import { fail, getRequestIP, type ActionFailure, type HamurEvent } from "hamur/server"
import { redirect, type HamurRedirect } from "hamur/app"
import { DiagnosticError, privateAddress } from "hamur/server/internal"
import { isAppPath } from "../app-path.ts"
import type { ProductName } from "../index.ts"
import type { PolarProduct } from "../types.ts"
import {
  checkoutById,
  claimCheckout,
  markPaid,
  readCheckout,
  recordCheckout,
  releaseCheckout,
  type CheckoutKey,
} from "./checkouts.ts"
import type { Customer } from "./customer.ts"
import { refused, unavailable } from "./request.ts"
import { holds, isRunning, type Shop } from "./shop.ts"
import { isObject } from "./state.ts"
import { HAMUR_E7213 } from "../diagnostics/HAMUR_E7213.ts"

export interface CheckoutOptions {
  /** The page of the app after the payment; `polar.redirect.account` without it. */
  to?: string
  /** The page of the app for a buyer who does not pay; `polar.redirect.pricing` without it. */
  back?: string
  /** `false` sells without the trial of the product. */
  trial?: false
  /** The ID of a discount in Polar. */
  discount?: string
  metadata?: Record<string, string | number | boolean>
  /** Sells beside what the customer has: no check of a subscription and of what is owned. */
  additional?: boolean
}

/** Why there is no checkout. `product` is what they are subscribed to; `null` for a product the config does not list. */
export type CheckoutFailure =
  { reason: "subscribed" | "unpaid"; product: ProductName | null } | { reason: "owned" | "busy" }

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** Longer than `POST /v1/checkouts/` can take with its repeats, so a claim lapses only when its process is gone. */
const CLAIM = 60_000
const LONGEST_WAIT = 5_000
const STEP = 250
const MOST_ROUNDS = 40
const LONGEST_NAME = 256
/** The waits before each question on the way back: at 0, 1, 2 and 4 seconds. */
const PAUSES = [0, 1_000, 1_000, 2_000]
const PATH = "/v1/checkouts/"
const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

const text = (value: unknown): value is string => typeof value === "string" && value !== ""

function pathOf(subject: string, value: unknown, otherwise: string): string {
  if (value === undefined) return otherwise
  if (isAppPath(value)) return value
  throw new DiagnosticError(HAMUR_E7213, {
    subject: `startCheckout: ${subject}`,
    shown: typeof value === "string" ? JSON.stringify(value) : typeof value,
  })
}

interface Sale {
  event: HamurEvent
  buyer: Customer
  name: string
  product: PolarProduct
  to: string
  back: string
  options: CheckoutOptions
}

/** A failure on the way back shows no error page to someone who may have paid: a webhook stores what was not read here. */
function noteFailure(event: HamurEvent, error: unknown): void {
  // A Polar that is down is in the log already.
  if ((error as { status?: unknown }).status !== 503) event.log.child({ name: "polar" }).error((error as Error).message)
  event.response.headers.delete("retry-after")
}

/** `startCheckout` and the address a buyer comes back to. */
export function createCheckout(shop: Shop) {
  const { server, redirect: targets, database, call, sleep, now } = shop

  async function statusOf(id: string): Promise<string> {
    const path = `${PATH}${encodeURIComponent(id)}`
    const answer = await call("GET", path)
    if (!answer.ok) {
      if (answer.status === 404) return "failed"
      throw refused("GET", path, answer)
    }
    const status = isObject(answer.data) ? answer.data.status : undefined
    if (typeof status !== "string") throw unavailable(`answered GET ${PATH}<id> without a status`, {})
    return status
  }

  /** Why `product` is not sold to the customer; `paidAt` when their last checkout for it is paid, which the copy may not know yet. */
  async function refusal({ buyer, name, product }: Sale, paidAt?: Date): Promise<CheckoutFailure | undefined> {
    const state = paidAt ? await shop.refresh(buyer.id) : await shop.stateOf(buyer.id)
    if (product.interval) {
      const subscribed = (held: Array<{ product: string | null }>): CheckoutFailure => ({
        reason: "subscribed",
        product: shop.nameOf((held.find((row) => row.product === name) ?? held[0]!).product),
      })
      if (state?.subscriptions.length) return subscribed(state.subscriptions)
      const open = await shop.subscriptionsOf(buyer.id)
      const running = open.filter(isRunning)
      if (running.length) return subscribed(running)
      if (open.length)
        return {
          reason: "unpaid",
          product: shop.nameOf((open.find((row) => row.product === name) ?? open[0]!).product),
        }
    }
    if (!product.benefits.length) return undefined
    if (holds(state, product)) return { reason: "owned" }
    // Paid, and Polar has not granted yet: a second checkout now would be a second payment.
    if (paidAt && !product.interval && now() - paidAt.getTime() < HOUR) return { reason: "owned" }
    return undefined
  }

  async function create({ event, buyer, name, back, options }: Sale) {
    const ip = getRequestIP(event)
    const body = {
      external_products: [name],
      external_customer_id: buyer.id,
      ...(text(buyer.email) ? { customer_email: buyer.email } : {}),
      ...(text(buyer.name) ? { customer_name: buyer.name.slice(0, LONGEST_NAME) } : {}),
      ...(ip !== undefined && !privateAddress(ip) ? { customer_ip_address: ip } : {}),
      // Polar puts the ID in the place of the braces, which must not be escaped.
      success_url: `${shop.addressOf(event, "/_hamur/polar/return")}?checkout_id={CHECKOUT_ID}`,
      return_url: shop.addressOf(event, back),
      ...(options.trial === false ? { allow_trial: false } : {}),
      ...(options.discount === undefined ? {} : { discount_id: options.discount }),
      ...(options.metadata === undefined ? {} : { metadata: options.metadata }),
    }
    const answer = await call("POST", PATH, { body })
    if (!answer.ok) throw refused("POST", PATH, answer)
    const { id, url, expires_at: expires }: Record<string, unknown> = isObject(answer.data) ? answer.data : {}
    if (!text(id) || !text(url) || !/^https?:\/\//.test(url))
      throw unavailable(`answered POST ${PATH} without a checkout`, {})
    const expiresAt = Date.parse(String(expires))
    return { id, url, expiresAt: new Date(Number.isNaN(expiresAt) ? now() + DAY : expiresAt) }
  }

  /** The address of the customer's one checkout for the product, made here or by another call; a buyer never gets one that no row has. */
  async function open(sale: Sale): Promise<string | CheckoutFailure> {
    const key: CheckoutKey = { server, customer: sale.buyer.id, product: sale.name }
    const { to, back } = sale
    let waited = 0
    let cleared: string | undefined
    for (let round = 0; round < MOST_ROUNDS; round++) {
      const row = await readCheckout(database(), key)
      if (row && row.url === undefined && row.expiresAt.getTime() > now()) {
        if (waited >= LONGEST_WAIT) break
        await sleep(STEP)
        waited += STEP
        continue
      }
      if (row?.url !== undefined && !row.paidAt) {
        if (waited > 0) return row.url
        const status = await statusOf(row.checkoutId!)
        if (status === "succeeded") {
          await markPaid(database(), server, row.checkoutId!, new Date(now()))
          continue
        }
        if (status !== "expired" && status !== "failed") return row.url
      }
      if (row?.paidAt && !sale.options.additional && cleared !== row.checkoutId) {
        const failure = await refusal(sale, row.paidAt)
        if (failure) return failure
        cleared = row.checkoutId
      }
      const until = new Date(now() + CLAIM)
      if (!(await claimCheckout(database(), key, row, { to, back, until }))) continue
      try {
        const made = await create(sale)
        if (await recordCheckout(database(), key, until, made)) return made.url
      } catch (error) {
        // Where this fails too, the claim lapses.
        await releaseCheckout(database(), key, until).catch(() => {})
        throw error
      }
    }
    return { reason: "busy" }
  }

  /** Reads the state until the product's benefits are in the copy, for as long as a buyer waits for a page. */
  async function awaitBenefits(id: string, product: PolarProduct | undefined): Promise<void> {
    for (const pause of PAUSES) {
      if (pause) await sleep(pause)
      const state = await shop.refresh(id)
      if (!product || holds(state, product)) return
    }
  }

  /** Whether the checkout is paid. One the buyer has just confirmed is asked about again, since the payment takes a moment. */
  async function isPaid(id: string): Promise<boolean> {
    for (const pause of PAUSES) {
      if (pause) await sleep(pause)
      const status = await statusOf(id)
      if (status !== "confirmed") return status === "succeeded"
    }
    return false
  }

  return {
    async startCheckout(
      event: HamurEvent,
      name: ProductName,
      options: CheckoutOptions = {},
    ): Promise<HamurRedirect | ActionFailure<CheckoutFailure>> {
      const product = shop.productOf("startCheckout", name)
      const to = pathOf("to", options.to, targets.account)
      const back = pathOf("back", options.back, targets.pricing)
      const sale: Sale = { event, buyer: await shop.buyer(event), name, product, to, back, options }
      const failure = options.additional ? undefined : await refusal(sale)
      const opened = failure ?? (await open(sale))
      if (typeof opened !== "string") return fail(409, opened)
      event.response.headers.set("cache-control", "private, no-store")
      return redirect(opened, { status: 303, external: true })
    },

    /**
     * The path of the app for a visitor whom Polar sent back. The checkout of the address says only which row to look at: what is read
     * and stored is the state of the visitor's own customer.
     */
    async comeBack(event: HamurEvent): Promise<string> {
      const visitor = await shop.customer(event)
      const id = event.url.searchParams.get("checkout_id")
      if (!visitor || id === null || !UUID.test(id)) return targets.account
      const row = await checkoutById(database(), server, id)
      if (!row || row.customer !== visitor.id) return targets.account
      try {
        if (!(await isPaid(id))) return row.back
      } catch (error) {
        noteFailure(event, error)
        return targets.account
      }
      await markPaid(database(), server, id, new Date(now()))
      const { products } = shop.names
      const product = Object.hasOwn(products, row.product) ? products[row.product] : undefined
      try {
        await awaitBenefits(visitor.id, product)
      } catch (error) {
        noteFailure(event, error)
      }
      return row.to
    },
  }
}
