/// <reference path="../env.d.ts" />
import { polar } from "#hamur/polar/access"
import type { HamurRedirect } from "hamur/app"
import type { ActionFailure, HamurEvent } from "hamur/server"
import type { BenefitName, ProductName } from "../index.ts"
import type { Who } from "./access.ts"
import type { Billing } from "./billing.ts"
import type { CheckoutFailure, CheckoutOptions } from "./checkout.ts"
import type { Product } from "./products.ts"
import { access, checkout, products } from "./runtime.ts"
import { requestPolar, type PolarMethod, type PolarRequestOptions } from "./request.ts"

export type { Who } from "./access.ts"
export type { Billing } from "./billing.ts"
export type { CheckoutFailure, CheckoutOptions } from "./checkout.ts"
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

/**
 * Sends the customer of the request to Polar's checkout for `product`; for a handler to return. It is a `fail(409)` for someone who has it,
 * and a customer has one open checkout for a product, however often it is called.
 */
export function startCheckout(
  event: HamurEvent,
  product: ProductName,
  options?: CheckoutOptions,
): Promise<HamurRedirect | ActionFailure<CheckoutFailure>> {
  return checkout.startCheckout(event, product, options)
}

/** The products of the config in its order, with the name, the text and the price they have in Polar, out of the copy in the database. */
export function getProducts(): Promise<Product[]> {
  return products.getProducts()
}

/** The parsed answer of Polar's API to `method path`, for all that this module leaves out. */
export function polarRequest(method: PolarMethod, path: string, options?: PolarRequestOptions): Promise<unknown> {
  return requestPolar(polar, method, path, options)
}
