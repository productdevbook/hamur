/// <reference path="../env.d.ts" />
import { accessToken, server } from "#hamur/polar/config"
import type { BenefitName } from "../index.ts"
import type { Who } from "./access.ts"
import type { Billing } from "./billing.ts"
import { access } from "./runtime.ts"
import { requestPolar, type PolarMethod, type PolarRequestOptions } from "./request.ts"

export type { Who } from "./access.ts"
export type { Billing } from "./billing.ts"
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

/** The parsed answer of Polar's API to `method path`, for all that this module leaves out. */
export function polarRequest(method: PolarMethod, path: string, options?: PolarRequestOptions): Promise<unknown> {
  return requestPolar({ server, accessToken }, method, path, options)
}
