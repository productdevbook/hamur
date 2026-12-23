/// <reference path="../env.d.ts" />
import { polar } from "#hamur/polar/access"
import { baseURL, meters, products as listed, redirect, siteUrl } from "#hamur/polar/config"
import { customerFile, sessionUser } from "#hamur/polar/customer"
import { useDatabase } from "@hamur/db/server"
import { after, emitAppEvent, useLogger, useSiteConfig, type HamurEvent } from "hamur/server"
import { DiagnosticError, ownRequestURL } from "hamur/server/internal"
import { createAccess, runningEvent } from "./access.ts"
import { createCheckout } from "./checkout.ts"
import { createEvents } from "./events.ts"
import { createOrders } from "./orders.ts"
import { createPortal } from "./portal.ts"
import { createProducts } from "./products.ts"
import { readState } from "./read-state.ts"
import { callPolar, type PolarCall } from "./request.ts"
import { SETTLE } from "./settle.ts"
import { createShop } from "./shop.ts"
import { createSync } from "./sync.ts"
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

const base = {
  server: polar.server,
  names: { products: listed, meters },
  database: () => useDatabase(),
  read: (id: string) => readState(polar, id),
  now: () => Date.now(),
}

const telling = {
  ...base,
  settle,
  emit: emitAppEvent,
  log: () => useLogger(runningEvent()).child({ name: "polar" }),
}

export const events = createEvents({
  ...telling,
  later(work) {
    const event = runningEvent()
    return event ? after(event, work) : work()
  },
})

const shared = { ...base, store: events.store }

export const access = createAccess({ ...shared, customerFile, sessionUser })

export const products = createProducts({ ...shared, call })

const ordering = { ...shared, call, externalIdOf: products.externalIdOf, settle }

export const orders = createOrders({ ...ordering, events })

/** A run of `polar:sync` tells at its end, where no listener keeps it from the next customer. */
const untold = createEvents({ ...telling, later: () => {} })

export const sync = createSync({
  ...shared,
  call,
  events: untold,
  orders: createOrders({ ...ordering, events: untold }),
  products,
})

const shop = createShop({
  ...shared,
  redirect,
  baseURL,
  call,
  externalIdOf: products.externalIdOf,
  customer: access.customer,
  origin,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
})

export const checkout = createCheckout(shop)

export const portal = createPortal(shop)
