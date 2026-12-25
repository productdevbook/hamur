/// <reference path="../env.d.ts" />
import { polar } from "#hamur/polar/access"
import type { HamurRedirect } from "hamur/app"
import type { ActionFailure, HamurEvent } from "hamur/server"
import type { BenefitName, MeterName, ProductName } from "../index.ts"
import type { PolarApi } from "../polar-api.ts"
import type { Seat, SeatFailure, SeatGroup } from "./seats.ts"
import type { License, LicenseCheck, CheckOptions, CheckFailure, ActivateOptions, ActivateFailure } from "./licenses.ts"
import type { Download } from "./downloads.ts"
import type { Order } from "./history.ts"
import type { Refund, RefundOptions, RefundFailure } from "./refund-order.ts"
import type { Who } from "./access.ts"
import type { Billing } from "./billing.ts"
import type { CheckoutFailure, CheckoutOptions } from "./checkout.ts"
import type { Product } from "./products.ts"
import type { Subscription, CancelReason, CancelFailure, PauseFailure, ResumeFailure } from "./plans.ts"
import type { PlanFailure, PortalFailure, QuantityFailure } from "./portal.ts"
import type { ClaimOptions, ClaimResult } from "./claim.ts"
import {
  access,
  checkout,
  claimPurchases as claim,
  deletions,
  teamSeats,
  history,
  licenses,
  downloads,
  plans,
  portal,
  refundOrder as refund,
  products,
  usage,
} from "./runtime.ts"
import { requestPolar, type PolarMethod, type PolarRequestOptions } from "./request.ts"
import type { TrackOptions } from "./usage.ts"

export type { Refund, RefundOptions, RefundReason, RefundFailure } from "./refund-order.ts"
export type {
  License,
  LicenseCheck,
  Conditions,
  CheckOptions,
  CheckFailure,
  ActivateOptions,
  ActivateFailure,
} from "./licenses.ts"
export function getLicenses(who: Who): Promise<License[]> {
  return licenses.getLicenses(who)
}
export function checkLicense(
  benefit: BenefitName,
  key: string,
  options?: CheckOptions,
): Promise<LicenseCheck | CheckFailure> {
  return licenses.checkLicense(benefit, key, options)
}
export function activateLicense(
  benefit: BenefitName,
  key: string,
  options: ActivateOptions,
): Promise<LicenseCheck | ActivateFailure> {
  return licenses.activateLicense(benefit, key, options)
}
export function deactivateLicense(key: string, activation: string): Promise<void> {
  return licenses.deactivateLicense(key, activation)
}
export type { Download } from "./downloads.ts"
export function getDownloads(who: Who): Promise<Download[]> {
  return downloads.getDownloads(who)
}
export type { Order } from "./history.ts"
export type { Who } from "./access.ts"
export type { Billing } from "./billing.ts"
export type { CheckoutFailure, CheckoutOptions } from "./checkout.ts"
export type { ClaimOptions, ClaimResult } from "./claim.ts"
export type { Subscription, CancelReason, CancelFailure, PauseFailure, ResumeFailure } from "./plans.ts"
export type { PlanFailure, PortalFailure, QuantityFailure } from "./portal.ts"
export type { Product } from "./products.ts"
export { PolarRefusedError } from "./request.ts"
export type { TrackOptions } from "./usage.ts"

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

/** Refund an order after checking the caller's authority. Reuse the same ID when retrying a partial refund. */
export function refundOrder(order: string, options: RefundOptions): Promise<Refund | ActionFailure<RefundFailure>> {
  return refund(order, options)
}

/** Read one page of this payer's orders from Polar, newest first. */
export function getOrders(
  who: Who,
  options?: { page?: number; perPage?: number },
): Promise<{ items: Order[]; page: number; perPage: number; total: number; pages: number }> {
  return history.getOrders(who, options)
}

/** Read the customer's plans from Polar, including those on hold or awaiting payment. */
export function getSubscriptions(who: Who): Promise<Subscription[]> {
  return plans.getSubscriptions(who)
}

/** Stop renewal, or end a paused or unpaid plan immediately. */
export function cancelPlan(
  event: HamurEvent,
  product: ProductName,
  options?: { reason?: CancelReason; comment?: string },
): Promise<HamurRedirect | ActionFailure<CancelFailure>> {
  return plans.cancelPlan(event, product, options)
}

/** Pause at the end of the current period, optionally until a given time. */
export function pausePlan(
  event: HamurEvent,
  product: ProductName,
  options?: { until?: Date | string },
): Promise<HamurRedirect | ActionFailure<PauseFailure>> {
  return plans.pausePlan(event, product, options)
}

/** Undo a scheduled stop. A paused plan starts a new paid period only with explicit consent. */
export function resumePlan(
  event: HamurEvent,
  product: ProductName,
  options?: { charge?: true },
): Promise<HamurRedirect | ActionFailure<ResumeFailure>> {
  return plans.resumePlan(event, product, options)
}

/** Sends the customer of the request to a new session of Polar's portal, where they cancel, change the card and read their invoices. */
export function openPortal(event: HamurEvent): Promise<HamurRedirect | ActionFailure<PortalFailure>> {
  return portal.openPortal(event)
}

/** Moves one subscription to `product`. Name its current product in `from` when the customer has several. */
export function changePlan(
  event: HamurEvent,
  product: ProductName,
  options?: { from: ProductName },
): Promise<HamurRedirect | ActionFailure<PlanFailure>> {
  return portal.changePlan(event, product, options)
}

/**
 * Counts `amount` on `meter` for the customer. It is done once a row in the database says so, and Polar is told after the answer: at least
 * once, and by its `id` a use counts once. It stops nobody who has used up what they have.
 */
export function trackUsage(who: Who, meter: MeterName, options?: TrackOptions): Promise<void> {
  return usage.trackUsage(who, meter, options)
}

/**
 * Gives the customer of the request what a guest bought with `verifiedEmail`. With `adopt`, the account can also claim a customer of
 * another app in your organization. Whoever has the address gets the purchases, so call it only once the app has proved that it is the visitor's.
 */
export function claimPurchases(event: HamurEvent, options: ClaimOptions): Promise<ClaimResult> {
  return claim(event, options)
}

/**
 * Ends access at once and deletes the customer at Polar after the answer. A linked customer stays at Polar and only this app's
 * subscriptions end. Neither case refunds a payment. Call it when you delete the account, and give its ID to nobody else.
 */
export function deleteCustomer(id: string | number): Promise<void> {
  return deletions.deleteCustomer(id)
}

/** The products of the config in its order, with the name, the text and the price they have in Polar, out of the copy in the database. */
export function getProducts(): Promise<Product[]> {
  return products.getProducts()
}

type Paths = { [M in keyof PolarApi]: keyof PolarApi[M] }[keyof PolarApi]
/** Use a Polar path template for typed parameters and results. */
export function polarRequest<M extends keyof PolarApi, P extends keyof PolarApi[M] & string>(
  method: M,
  path: P,
  ...options: PolarApi[M][P] extends { args: infer Args extends [options?: PolarRequestOptions] } ? Args : never
): Promise<PolarApi[M][P] extends { result: infer Data } ? Data : never>
export function polarRequest<const P extends string>(
  method: PolarMethod,
  path: P extends Paths ? never : P,
  options?: PolarRequestOptions,
): Promise<unknown>
export function polarRequest(method: PolarMethod, path: string, options?: PolarRequestOptions): Promise<unknown> {
  return requestPolar(polar, method, path, options)
}

/** Change the number of seats or units on a running subscription. */
export function changeQuantity(
  event: HamurEvent,
  product: ProductName,
  quantity: number,
): Promise<HamurRedirect | ActionFailure<QuantityFailure>> {
  return portal.changeQuantity(event, product, quantity)
}

export type { Seat, SeatFailure, SeatGroup } from "./seats.ts"

/** List the seats of this payer's active plans and one-time purchases. */
export function getSeats(event: HamurEvent): Promise<SeatGroup[]> {
  return teamSeats.getSeats(event)
}

/** Give one place, or send an invitation through Polar. */
export function assignSeat(
  event: HamurEvent,
  product: ProductName,
  person: { id?: string; email: string },
  options?: { invite?: true },
): Promise<Seat | ActionFailure<SeatFailure>> {
  return teamSeats.assignSeat(event, product, person, options)
}

/** Remove this occupant without reducing the billed quantity. */
export function revokeSeat(event: HamurEvent, seat: string): Promise<void> {
  return teamSeats.revokeSeat(event, seat)
}
