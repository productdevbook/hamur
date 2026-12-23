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
import { createGuestLimit } from "./guests.ts"
import { createOrders } from "./orders.ts"
import { createPortal } from "./portal.ts"
import { createProducts } from "./products.ts"
import { readState } from "./read-state.ts"
import { callPolar, tokenOf, type PolarCall } from "./request.ts"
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

/** Polar has a benefit back within seconds of a state without it; the fake never says that one is gone when it is not. */
const SETTLE = polar.server === "fake" ? 0 : 120_000

const base = {
  server: polar.server,
  names: { products: listed, meters },
  database: () => useDatabase(),
  read: (id: string) => readState(polar, id),
  now: () => Date.now(),
}

const telling = {
  ...base,
  settle: SETTLE,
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

const ordering = { ...shared, call, externalIdOf: products.externalIdOf, settle: SETTLE, log: telling.log }

export const orders = createOrders({ ...ordering, events })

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

const shop = createShop({
  ...shared,
  redirect,
  baseURL,
  call,
  externalIdOf: products.externalIdOf,
  customer: access.customer,
  limitGuest: createGuestLimit({
    ...base,
    // The fake has no secret, and its app no visitor from outside.
    key: () => (polar.server === "fake" ? "fake" : tokenOf(polar.accessToken)),
  }),
  origin,
  sleep,
})

export const checkout = createCheckout(shop)

export const portal = createPortal(shop)

export const claimPurchases = createClaim(shop)
