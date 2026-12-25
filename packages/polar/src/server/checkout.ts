import { fail, getRequestIP, type ActionFailure, type HamurEvent } from "hamur/server"
import type { HamurRedirect } from "hamur/app"
import { DiagnosticError, privateAddress } from "hamur/server/internal"
import { isAppPath } from "../app-path.ts"
import type { ProductName } from "../index.ts"
import type { PolarProduct } from "../types.ts"
import { CHECKOUTS as PATH, readCheckoutState, type CheckoutState } from "./checkout-state.ts"
import {
  addGuestCheckout,
  checkoutById,
  claimCheckout,
  markPaid,
  readCheckout,
  recordCheckout,
  releaseCheckout,
  type CheckoutKey,
} from "./checkouts.ts"
import { sellsSeats } from "./billing.ts"
import { bindPersonalOwner } from "./members.ts"
import { firstSeat } from "./first-seat.ts"
import { HAMUR_E7231 } from "../diagnostics/HAMUR_E7231.ts"
import { linkFor } from "./links.ts"
import type { Customer } from "./customer.ts"
import { isAbout, refused, unavailable, type PolarRefusal } from "./request.ts"
import { holds, isRunning, noteFailure, sendTo, type Shop } from "./shop.ts"
import { isObject, polarIdOf } from "./state.ts"
import { bounds, counted, type QuantityProblem } from "./quantity.ts"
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
  /**
   * `true` sells beside what the customer has: no check of a subscription and of what is owned. `"elsewhere"` sells beside a subscription
   * that would be the reason `elsewhere`, and checks the rest.
   */
  additional?: boolean | "elsewhere"
  /** Sells to a visitor without a customer too: Polar asks for the email address. */
  guest?: boolean
  /** Leave the first seat free for someone else. */
  seat?: false
  quantity?: number
}

/** Why there is no checkout. `product` is what they are subscribed to. */
export type CheckoutFailure =
  | QuantityProblem
  | { reason: "subscribed" | "unpaid"; product: ProductName }
  /** `elsewhere`: they are subscribed to a product the config does not list, such as one of another app of the organization. */
  | { reason: "elsewhere" | "owned" | "busy" | "discount" }
  /** The app has no email or has not verified it, Polar does not take it, or another customer has it. */
  | { reason: "email"; problem: "missing" | "unverified" | "refused" | "taken" }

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
const CUSTOMERS = "/v1/customers/"
const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

/** What a refusal of the address in `field` says; `undefined` for a refusal of something else. */
function emailFailure(answer: PolarRefusal, field: string): CheckoutFailure | undefined {
  if (!isAbout(answer, field)) return undefined
  // Polar has one error for a value it cannot read and another for one that does not go with its data.
  return { reason: "email", problem: answer.type === "PolarRequestValidationError" ? "taken" : "refused" }
}

const text = (value: unknown): value is string => typeof value === "string" && value !== ""

function pathOf(subject: string, value: unknown, otherwise: string): string {
  if (value === undefined) return otherwise
  if (isAppPath(value)) return value
  throw new DiagnosticError(HAMUR_E7213, {
    subject: `startCheckout: ${subject}`,
    shown: typeof value === "string" ? JSON.stringify(value) : typeof value,
  })
}

interface GuestSale {
  event: HamurEvent
  name: ProductName
  to: string
  back: string
  options: CheckoutOptions
}

interface Sale extends GuestSale {
  buyer: Customer
  product: PolarProduct
}

/** `startCheckout` and the address a buyer comes back to. */
export function createCheckout(shop: Shop) {
  const { server, redirect: targets, database, call, sleep, now } = shop

  const seats = sellsSeats(shop.names)
  const read = (id: string) => readCheckoutState(call, id)

  /** Whether the paid checkout `id` is the customer's own. Polar can sell to another one, who has the same email address. */
  async function isOwn(event: HamurEvent, id: string, { customer }: CheckoutState, buyer: string): Promise<boolean> {
    const own = await shop.customerAt(buyer)
    if (own && customer === own.id) return true
    event.log
      .child({ name: "polar" })
      .error(`the checkout ${id} was paid, and Polar gave it to another customer than the one it was made for`)
    return false
  }

  /** Why `product` is not sold to the customer; `paidAt` when their last checkout for it is paid, which the copy may not know yet. */
  async function refusal({ buyer, name, product, options }: Sale, paidAt?: Date): Promise<CheckoutFailure | undefined> {
    const state = paidAt ? await shop.refresh(buyer.id) : await shop.stateOf(buyer.id)
    if (product.interval) {
      const has = (reason: "subscribed" | "unpaid", held: Array<{ product: ProductName }>): CheckoutFailure => ({
        reason,
        product: (held.find((row) => row.product === name) ?? held[0]!).product,
      })
      const copied = shop.ownOf(state?.subscriptions ?? [])
      if (copied.length) return has("subscribed", copied)
      const open = await shop.subscriptionsOf(buyer.id, buyer.linked)
      const own = shop.ownOf(open)
      const running = own.filter(isRunning)
      if (running.length) return has("subscribed", running)
      if (own.length) return has("unpaid", own)
      // Whether Polar sells a second one is a setting of the organization, which the app knows and this call does not.
      if (open.length && options.additional !== "elsewhere") return { reason: "elsewhere" }
    }
    if (product.per || !product.benefits.length) return undefined
    if (holds(state, product, seats)) return { reason: "owned" }
    // Paid, and Polar has not granted yet: a second checkout now would be a second payment.
    if (paidAt && !product.interval && now() - paidAt.getTime() < HOUR) return { reason: "owned" }
    return undefined
  }

  /**
   * Makes the buyer a customer of Polar under the app's ID, with the email the app has now: Polar's own ID of them, or why that
   * cannot be. Polar sells a checkout for an ID it does not know to whoever has the email address, and it is asked each time: a
   * customer in the copy may be deleted there.
   */
  async function introduce({ id, linked, email, name }: Customer): Promise<string | CheckoutFailure> {
    const known = await shop.customerAt(id)
    // The address is the other app's to change, and a customer who has gone from Polar just now has no link the next time.
    if (linked) return known?.id === linked.polarId ? known.id : { reason: "busy" }
    if (known) {
      if (!text(email) || email.toLowerCase() === known.email?.toLowerCase()) return known.id
      const path = `${CUSTOMERS}${encodeURIComponent(known.id)}`
      const answer = await call("PATCH", path, { body: { email } })
      if (answer.ok) return known.id
      const failure = emailFailure(answer, "email")
      if (failure) return failure
      throw refused("PATCH", path, answer)
    }
    if (!text(email)) return { reason: "email", problem: "missing" }
    const body = { external_id: id, email, ...(text(name) ? { name: name.slice(0, LONGEST_NAME) } : {}) }
    const answer = await call("POST", CUSTOMERS, { body })
    if (answer.ok) {
      const made = polarIdOf(answer.data)
      if (made === undefined) throw unavailable(`answered POST ${CUSTOMERS} without a customer`, {})
      return made
    }
    // Another call for the same buyer may have been first.
    const other = answer.status === 422 ? await shop.customerAt(id) : undefined
    if (other) return other.id
    const failure = emailFailure(answer, "email")
    if (failure) return failure
    throw refused("POST", CUSTOMERS, answer)
  }

  /** Without a buyer it is the checkout of a guest. */
  async function create(
    { event, name, back, options }: GuestSale,
    buyer?: Customer,
  ): Promise<{ id: string; url: string; expiresAt: Date; checkedFrom?: Date } | CheckoutFailure> {
    const ip = getRequestIP(event)
    const own = buyer?.linked === undefined ? buyer : undefined
    const body = {
      external_products: [name],
      ...(options.quantity === undefined
        ? {}
        : { [counted(shop, "startCheckout", name, options.quantity)]: options.quantity }),
      ...(buyer ? { external_customer_id: buyer.id } : {}),
      ...(own && text(own.email) ? { customer_email: own.email } : {}),
      ...(own && text(own.name) ? { customer_name: own.name.slice(0, LONGEST_NAME) } : {}),
      ...(ip !== undefined && !privateAddress(ip) ? { customer_ip_address: ip } : {}),
      // Polar puts the ID in the place of the braces, which must not be escaped.
      success_url: `${shop.addressOf(event, "/_hamur/polar/return")}?checkout_id={CHECKOUT_ID}`,
      return_url: shop.addressOf(event, back),
      ...(options.trial === false ? { allow_trial: false } : {}),
      ...(options.discount === undefined ? {} : { discount_id: options.discount }),
      ...(options.metadata === undefined ? {} : { metadata: options.metadata }),
    }
    const answer = await call("POST", PATH, { body })
    if (!answer.ok) {
      if (isAbout(answer, "seats") || isAbout(answer, "units")) return bounds(shop, name)
      if (options.discount !== undefined && isAbout(answer, "discount_id")) return { reason: "discount" }
      const failure = emailFailure(answer, "customer_email")
      if (failure) return failure
      throw refused("POST", PATH, answer)
    }
    if (buyer?.linked && (!isObject(answer.data) || answer.data.customer_id !== buyer.linked.polarId))
      return { reason: "busy" }
    const {
      id,
      url,
      expires_at: expires,
      created_at: created,
    }: Record<string, unknown> = isObject(answer.data) ? answer.data : {}
    if (!text(id) || !text(url) || !/^https?:\/\//.test(url))
      throw unavailable(`answered POST ${PATH} without a checkout`, {})
    const expiresAt = Date.parse(String(expires))
    const checkedFrom =
      buyer && options.additional !== true && typeof created === "string" && Number.isFinite(Date.parse(created))
        ? new Date(created)
        : undefined
    return { id, url, checkedFrom, expiresAt: new Date(Number.isNaN(expiresAt) ? now() + DAY : expiresAt) }
  }

  /** The address of a checkout of its own for each call: nothing tells a guest from the next one. */
  async function openForGuest(sale: GuestSale): Promise<string | CheckoutFailure> {
    const made = await create(sale)
    if ("reason" in made) return made
    await addGuestCheckout(database(), server, { ...made, product: sale.name, to: sale.to, back: sale.back })
    return made.url
  }

  /** The path of the app for a guest: no copy has them, and what they paid for is Polar's to say. */
  async function guestBack(event: HamurEvent, id: string, { to, back }: { to: string; back: string }): Promise<string> {
    try {
      const { status } = await readSettled(id)
      if (status === "succeeded") await markPaid(database(), server, id, new Date(now()))
      return status === "succeeded" || status === "confirmed" ? to : back
    } catch (error) {
      noteFailure(event, error)
      return to
    }
  }

  /** A benefit may wait indefinitely for the buyer to connect an account. Even an older payment counts. */
  async function paidPurchase({ buyer, product, name, options }: Sale): Promise<boolean> {
    if (product.per || product.interval || !product.benefits.length || options.additional === true) return false
    const customer = buyer.linked ? { customer_id: buyer.linked.polarId } : { external_customer_id: buyer.id }
    const path = "/v1/orders/"
    const answer = await call("GET", path, {
      query: {
        ...customer,
        external_product_id: name,
        billing_reason: "purchase",
        status: ["paid", "partially_refunded"],
        limit: 1,
      },
    })
    if (!answer.ok) throw refused("GET", path, answer)
    if (!isObject(answer.data) || !Array.isArray(answer.data.items))
      throw unavailable(`answered GET ${path} without a list`, {})
    return answer.data.items.length > 0
  }

  /** The address of the customer's one checkout for the product, made here or by another call; a buyer never gets one that no row has. */
  async function open(sale: Sale): Promise<string | CheckoutFailure> {
    const person = sale.buyer.member ?? sale.buyer
    const seat =
      sale.product.per === "seat" && sale.options.seat !== false && text(person.email)
        ? { user: sale.buyer.member?.id ?? sale.buyer.linked?.id ?? sale.buyer.id, email: person.email }
        : undefined
    const key: CheckoutKey = { server, customer: sale.buyer.id, product: sale.name }
    const { to, back } = sale
    let waited = 0
    let cleared: string | undefined
    let polarId: string | undefined
    for (let round = 0; round < MOST_ROUNDS; round++) {
      const row = await readCheckout(database(), key)
      if (row && row.url === undefined && row.expiresAt.getTime() > now()) {
        if (waited >= LONGEST_WAIT) break
        await sleep(STEP)
        waited += STEP
        continue
      }
      let liveQuantity = row?.quantity
      let reuse = waited > 0 && !row?.paidAt ? row?.url : undefined
      if (row?.url !== undefined && !row.paidAt && reuse === undefined) {
        const found = await read(row.checkoutId!)
        liveQuantity = found.quantity ?? liveQuantity
        if (found.status !== "succeeded") {
          if (found.status !== "expired" && found.status !== "failed") {
            const own = await introduce(sale.buyer)
            if (typeof own !== "string") return own
            // Polar may have deleted the customer it was made for, and whoever pays it now would pay for that one.
            if (found.customer === own) reuse = row.url
            polarId = own
          }
        } else if (await isOwn(sale.event, row.checkoutId!, found, sale.buyer.id)) {
          await markPaid(database(), server, row.checkoutId!, new Date(now()))
          continue
        }
      }
      if (row?.paidAt && sale.options.additional !== true && cleared !== row.checkoutId) {
        const failure = await refusal(sale, row.paidAt)
        if (failure) return failure
        cleared = row.checkoutId
      }
      if (await paidPurchase(sale)) return { reason: "owned" }
      if (row?.paidAt && row.seatUser) return { reason: "busy" }
      if (reuse !== undefined) {
        if (row?.seatUser !== (seat?.user ?? null)) return { reason: "busy" }
        const quantity = sale.options.quantity
        if (quantity !== undefined && liveQuantity !== quantity) {
          const field = counted(shop, "startCheckout", sale.name, quantity)
          const path = PATH + encodeURIComponent(row.checkoutId!)
          const answer = await call("PATCH", path, { body: { [field]: quantity } })
          if (!answer.ok) {
            if (isAbout(answer, field)) return bounds(shop, sale.name)
            if (answer.status === 409) return { reason: "busy" }
            throw refused("PATCH", path, answer)
          }
          await database()
            .run`update polar_checkouts set quantity=${quantity} where server=${server} and checkout_id=${row.checkoutId!}`
        }
        // A later click can explicitly ask to buy again using the same address.
        if (sale.options.additional === true)
          await database()
            .run`update polar_checkouts set checked_from = null where server = ${server} and checkout_id = ${row!.checkoutId!}`
        return reuse
      }
      if (polarId === undefined) {
        const own = await introduce(sale.buyer)
        if (typeof own !== "string") return own
        polarId = own
      }
      const until = new Date(now() + CLAIM)
      if (!(await claimCheckout(database(), key, row, { to, back, until }))) continue
      try {
        // The reservation and adoption lock the same customer. A link won while we were introducing the buyer.
        if (!sale.buyer.linked && (await linkFor(database(), server, key.customer))) {
          await releaseCheckout(database(), key, until)
          return { reason: "busy" }
        }
        // A later grant alone cannot distinguish a personal owner from a team owner.
        if (sale.product.per === "seat" && !seat && (!sale.buyer.member || sale.buyer.member.id === key.customer))
          await bindPersonalOwner(
            database(),
            server,
            call,
            key.customer,
            polarId,
            sale.buyer.linked?.id ?? key.customer,
          )
        const made = await create(sale, sale.buyer)
        if ("reason" in made) {
          await releaseCheckout(database(), key, until)
          return made
        }
        if (await recordCheckout(database(), key, until, { ...made, seat, quantity: sale.options.quantity }))
          return made.url
      } catch (error) {
        // Where this fails too, the claim lapses.
        await releaseCheckout(database(), key, until).catch(() => {})
        throw error
      }
    }
    return { reason: "busy" }
  }

  /** Reads the state until the product's benefits are in the copy, for as long as a buyer waits for a page; whether they are. */
  async function awaitBenefits(id: string, product: PolarProduct | undefined, user?: string): Promise<boolean> {
    for (const pause of PAUSES) {
      if (pause) await sleep(pause)
      const state = await shop.refresh(id)
      // Without a benefit nothing in the state tells whether the payment is in it.
      if (!product?.benefits.length) return false
      if (holds(state, product, seats, user)) return true
    }
    return false
  }

  /** The checkout as it is now. One the buyer has just confirmed is asked about again, since the payment takes a moment. */
  async function readSettled(id: string): Promise<CheckoutState> {
    let found: CheckoutState = { status: "confirmed", customer: undefined }
    for (const pause of PAUSES) {
      if (pause) await sleep(pause)
      found = await read(id)
      if (found.status !== "confirmed") break
    }
    return found
  }

  return {
    async startCheckout(
      event: HamurEvent,
      name: ProductName,
      options: CheckoutOptions = {},
    ): Promise<HamurRedirect | ActionFailure<CheckoutFailure>> {
      const product = shop.productOf("startCheckout", name)
      if (options.quantity !== undefined) counted(shop, "startCheckout", name, options.quantity)
      const to = pathOf("to", options.to, targets.account)
      const back = pathOf("back", options.back, targets.pricing)
      if (options.guest && !(await shop.customer(event))) {
        if (product.per === "seat") throw new DiagnosticError(HAMUR_E7231, { product: name })
        await shop.limitGuest(event)
        const opened = await openForGuest({ event, name, to, back, options })
        return typeof opened === "string" ? sendTo(event, opened) : fail(409, opened)
      }
      const buyer = await shop.standing(event, await shop.buyer(event))
      if (product.per === "seat" && options.seat !== false) {
        const person = buyer.member ?? buyer
        if (!text(person.email)) return fail(409, { reason: "email", problem: "missing" })
        if (person.emailVerified !== undefined && !person.emailVerified)
          return fail(409, { reason: "email", problem: "unverified" })
      }
      const { email, emailVerified } = buyer
      // An address of someone else would take it from them at Polar. A database may have 0 or null for false.
      if (text(email) && emailVerified !== undefined && !emailVerified)
        return fail(409, { reason: "email", problem: "unverified" })
      const sale: Sale = { event, buyer, name, product, to, back, options }
      const failure = options.additional === true ? undefined : await refusal(sale)
      const opened = failure ?? (await open(sale))
      if (typeof opened !== "string") return fail(409, opened)
      return sendTo(event, opened)
    },

    /**
     * The path of the app for a visitor whom Polar sent back. The checkout of the address says only which row to look at: what is read
     * and stored is the state of the visitor's own customer.
     */
    async comeBack(event: HamurEvent): Promise<string> {
      const visitor = await shop.customer(event)
      const id = event.url.searchParams.get("checkout_id")
      if (id === null || !UUID.test(id)) return targets.account
      const row = await checkoutById(database(), server, id)
      if (row?.guest) return guestBack(event, id, row)
      if (!visitor || row?.customer !== visitor.id) return targets.account
      try {
        const found = await readSettled(id)
        // The payment is still on its way, and a webhook says when it has arrived.
        if (found.status === "confirmed") return row.to
        if (found.status !== "succeeded") return row.back
        if (!(await isOwn(event, id, found, visitor.id))) return row.to
      } catch (error) {
        noteFailure(event, error)
        return targets.account
      }
      await markPaid(database(), server, id, new Date(now()))
      const { products } = shop.names
      const product = Object.hasOwn(products, row.product) ? products[row.product] : undefined
      let granted = false
      try {
        if (product?.per === "seat")
          await firstSeat(database(), server, call, now, id, event.log.child({ name: "polar" }))
        granted = await awaitBenefits(visitor.id, product, visitor.member?.id ?? visitor.linked?.id ?? visitor.id)
      } catch (error) {
        noteFailure(event, error)
      }
      if (!granted) await shop.readAgain(visitor.id)
      return row.to
    },
  }
}
