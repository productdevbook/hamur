/// <reference path="../env.d.ts" />
import { polar } from "#hamur/polar/access"
import type { BenefitName } from "../index.ts"
import type { Who } from "./access.ts"
import type { Billing } from "./billing.ts"
import type { Product } from "./products.ts"
import { access, products } from "./runtime.ts"
import { requestPolar, type PolarMethod, type PolarRequestOptions } from "./request.ts"

export type { Who } from "./access.ts"
export type { Billing } from "./billing.ts"
export type { Product } from "./products.ts"
export { PolarRefusedError } from "./request.ts"

/** Whether the customer may use `benefit`, out of the copy in the database, which is read once for an event; `false` without a customer. */
export function hasAccess(who: Who, benefit: BenefitName): Promise<boolean> {
  return access.hasAccess(who, benefit)
}

/** What the customer has, out of the copy in the database; empty without a customer. */
export function getBilling(who: Who): Promise<Billing> {
  return access.getBilling(who)
}

/** Reads what the customer has from Polar and stores it, at most once in 5 seconds for one customer; else as `getBilling`. */
export function refreshBilling(who: Who): Promise<Billing> {
  return access.refreshBilling(who)
}

/** The products of the config in its order, with the name, the text and the price they have in Polar, out of the copy in the database. */
export function getProducts(): Promise<Product[]> {
  return products.getProducts()
}

/** The parsed answer of Polar's API to `method path`, for all that this module leaves out. */
export function polarRequest(method: PolarMethod, path: string, options?: PolarRequestOptions): Promise<unknown> {
  return requestPolar(polar, method, path, options)
}
