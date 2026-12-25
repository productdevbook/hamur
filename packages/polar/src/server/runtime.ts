/// <reference path="../env.d.ts" />
import { polar } from "#hamur/polar/access"
import { baseURL, meters, products as listed, redirect, siteUrl } from "#hamur/polar/config"
import { customerFile, sessionUser } from "#hamur/polar/customer"
import { useDatabase } from "@hamur/db/server"
import { after, emitAppEvent, useLogger, useSiteConfig, type HamurEvent } from "hamur/server"
import { DiagnosticError, ownRequestURL } from "hamur/server/internal"
import { createAccess, runningEvent } from "./access.ts"
import { createCheckout } from "./checkout.ts"
import { createClaim } from "./claim.ts"
import { createDeletions } from "./deletions.ts"
import { createEvents } from "./events.ts"
import { createLicenses } from "./licenses.ts"
import { createDownloads } from "./downloads.ts"
import { createHistory } from "./history.ts"
import { createGuestLimit, createFileLimit } from "./guests.ts"
import { createRefundOrder } from "./refund-order.ts"
import { createOrders } from "./orders.ts"
import { createPlans } from "./plans.ts"
import { createPortal } from "./portal.ts"
import { createProducts } from "./products.ts"
import { readState } from "./read-state.ts"
import { callPolar, tokenOf, type PolarCall } from "./request.ts"
import { SETTLE } from "./settle.ts"
import { createSeats } from "./seats.ts"
import { createShop } from "./shop.ts"
import { createSync } from "./sync.ts"
import { createUsage } from "./usage.ts"
import { HAMUR_E7207 } from "../diagnostics/HAMUR_E7207.ts"

/** Never the `Host` of a request to a built server, which whoever sends it chooses; `hamur dev` has no other address. */
function origin(event: HamurEvent): string {
  if (import.meta.dev) return ownRequestURL(event).origin
  const url = useSiteConfig(event).url ?? siteUrl
  if (!url) throw new DiagnosticError(HAMUR_E7207, {})
  return url
}

const call: PolarCall = (method, path, options) => callPolar(polar, method, path, options)

/** The fake never says that a benefit is gone when it is not. */
const settle = polar.server === "fake" ? 0 : SETTLE

export const seats = Object.values(listed).some((p) => p.per === "seat")
const base = {
  server: polar.server,
  names: { products: listed, meters },
  database: () => useDatabase(),
  read: (id: string) => readState(polar, id, undefined, seats),
  now: () => Date.now(),
}

const telling = {
  call,
  ...base,
  settle,
  emit: emitAppEvent,
  log: () => useLogger(runningEvent()).child({ name: "polar" }),
}

function later(work: () => Promise<void>): Promise<void> | void {
  const event = runningEvent()
  return event ? after(event, work) : work()
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export const events = createEvents({ ...telling, later })

const shared = { ...base, store: events.store }

export const access = createAccess({ ...shared, customerFile, sessionUser })

export const usage = createUsage({ ...telling, call, asked: access.asked, later, sleep })

export const deletions = createDeletions({ ...telling, call, usage, later })

export const products = createProducts({ ...shared, call })

const ordering = { ...shared, call, externalIdOf: products.externalIdOf, settle, log: telling.log }

export const refundOrder = createRefundOrder(ordering)
export const orders = createOrders({ ...ordering, events, later })

/** A run of `polar:sync` tells at its end, where no listener keeps it from the next customer. */
const untold = createEvents({ ...telling, later: () => {} })

export const sync = createSync({
  ...shared,
  call,
  events: untold,
  orders: createOrders({ ...ordering, events: untold }),
  products,
  usage,
  deletions,
})

const limits = { ...base, key: () => (polar.server === "fake" ? "fake" : tokenOf(polar.accessToken)) }
const shop = createShop({
  getProducts: products.getProducts,
  link: events.link,
  ...shared,
  redirect,
  baseURL,
  call,
  externalIdOf: products.externalIdOf,
  customer: access.customer,
  limitGuest: createGuestLimit(limits),
  origin,
  sleep,
})

export const teamSeats = createSeats(shop, later)
export const checkout = createCheckout(shop)

export const plans = createPlans(shop, access)
export const portal = createPortal(shop)
export const licenses = createLicenses(shop, access)
export const downloads = createDownloads(shop, access, polar, createFileLimit(limits, "download"))
export const history = createHistory(shop, access, portal, createFileLimit(limits))

export const claimPurchases = createClaim(shop)
