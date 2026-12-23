/// <reference path="../env.d.ts" />
import { polar } from "#hamur/polar/access"
import { baseURL, meters, products as listed, redirect, siteUrl } from "#hamur/polar/config"
import { customerFile, sessionUser } from "#hamur/polar/customer"
import { useDatabase } from "@hamur/db/server"
import { useSiteConfig, type HamurEvent } from "hamur/server"
import { DiagnosticError, ownRequestURL } from "hamur/server/internal"
import { createAccess } from "./access.ts"
import { createCheckout } from "./checkout.ts"
import { createPortal } from "./portal.ts"
import { createProducts } from "./products.ts"
import { readState } from "./read-state.ts"
import { callPolar, type PolarCall } from "./request.ts"
import { createShop } from "./shop.ts"
import { HAMUR_E7207 } from "../diagnostics/HAMUR_E7207.ts"

/** Never the `Host` of a request to a built server, which whoever sends it chooses; `hamur dev` has no other address. */
function origin(event: HamurEvent): string {
  if (import.meta.dev) return ownRequestURL(event).origin
  const url = useSiteConfig(event).url ?? siteUrl
  if (!url) throw new DiagnosticError(HAMUR_E7207, {})
  return url
}

const call: PolarCall = (method, path, options) => callPolar(polar, method, path, options)

const shared = {
  server: polar.server,
  names: { products: listed, meters },
  database: () => useDatabase(),
  read: (id: string) => readState(polar, id),
  now: () => Date.now(),
}

export const access = createAccess({ ...shared, customerFile, sessionUser })

export const products = createProducts({ ...shared, call })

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
