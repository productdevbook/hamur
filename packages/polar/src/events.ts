import { defineAppEvents, type StandardSchemaV1 } from "hamur/server"
import type { BenefitName, ProductName } from "./index.ts"

/** The payload of `polar.order.paid`; the amounts are in the smallest unit of `currency`. */
export interface PolarOrderPaid {
  /** The app's ID of the buyer; `null` for a guest and for a customer who is deleted in Polar. */
  customer: string | null
  /** Polar's ID of the order, the key for work that must be done once. */
  order: string
  /** Earlier paid order covering all of this purchase, or null without proof. */
  duplicateOf: string | null
  quantity: number | null
  product: ProductName
  /** With the tax. */
  amount: number
  tax: number
  currency: string
  /** Polar's `billing_reason`, such as `"purchase"`, `"subscription_create"` or, for a renewal, `"subscription_cycle"`. */
  reason: string
  /** Polar's ID of the subscription; `null` for a one-time purchase. */
  subscription: string | null
  /** An ISO 8601 time. */
  paidAt: string
}

/** The payload of `polar.order.refunded`. */
export interface PolarOrderRefunded {
  customer: string | null
  order: string
  product: ProductName
  /** All that was given back so far, with its tax. */
  refunded: number
  currency: string
  /** Nothing of the payment is left. */
  full: boolean
}

export type DisputeStatus = "early_warning" | "prevented" | "needs_response" | "under_review" | "won" | "lost"
export interface PolarOrderDisputed {
  customer: string | null
  order: string
  product: ProductName
  dispute: string
  status: DisputeStatus
  /** With tax, in the smallest unit of the currency. */
  amount: number
  tax: number
  currency: string
  reason: string | null
  answerBy: string | null
}

/** The payload of `polar.access.granted`. */
export interface PolarAccessGranted {
  member: string | null
  customer: string
  benefit: BenefitName
}

/** The payload of `polar.access.revoked`. */
export interface PolarAccessRevoked {
  member: string | null
  customer: string
  benefit: BenefitName
}

/** The payload of each event of the module, by its name. */
export interface PolarEvents {
  "polar.order.paid": PolarOrderPaid
  "polar.order.disputed": PolarOrderDisputed
  "polar.order.refunded": PolarOrderRefunded
  "polar.access.granted": PolarAccessGranted
  "polar.access.revoked": PolarAccessRevoked
}

type Field = "string" | "number" | "boolean" | "text" | "quantity"

const FIELD_TYPES: Record<Field, string> = {
  string: "a string",
  number: "a number",
  boolean: "a boolean",
  text: "a string or null",
  quantity: "a positive integer or null",
}

const FITS: Record<Field, (value: unknown) => boolean> = {
  string: (value) => typeof value === "string",
  number: (value) => typeof value === "number" && Number.isFinite(value),
  boolean: (value) => typeof value === "boolean",
  quantity: (value) => value === null || (typeof value === "number" && Number.isSafeInteger(value) && value > 0),
  text: (value) => typeof value === "string" || value === null,
}

function object<T>(shape: { [K in keyof T]-?: Field }): StandardSchemaV1<T, T> {
  return {
    "~standard": {
      version: 1,
      vendor: "@hamur/polar",
      validate(value) {
        if (typeof value !== "object" || value === null) return { issues: [{ message: "must be an object" }] }
        const fields = value as Record<string, unknown>
        const issues = Object.entries<Field>(shape).flatMap(([key, kind]) =>
          FITS[kind](fields[key]) ? [] : [{ message: `${key} must be ${FIELD_TYPES[kind]}`, path: [key] }],
        )
        return issues.length ? { issues } : { value: value as T }
      },
    },
  }
}

export default defineAppEvents({
  "polar.order.paid": object<PolarOrderPaid>({
    customer: "text",
    order: "string",
    product: "string",
    amount: "number",
    tax: "number",
    currency: "string",
    reason: "string",
    subscription: "text",
    paidAt: "string",
    duplicateOf: "text",
    quantity: "quantity",
  }),
  "polar.order.disputed": object<PolarOrderDisputed>({
    customer: "text",
    order: "string",
    product: "string",
    dispute: "string",
    status: "string",
    amount: "number",
    tax: "number",
    currency: "string",
    reason: "text",
    answerBy: "text",
  }),
  "polar.order.refunded": object<PolarOrderRefunded>({
    customer: "text",
    order: "string",
    product: "string",
    refunded: "number",
    currency: "string",
    full: "boolean",
  }),
  "polar.access.granted": object<PolarAccessGranted>({ member: "text", customer: "string", benefit: "string" }),
  "polar.access.revoked": object<PolarAccessRevoked>({ member: "text", customer: "string", benefit: "string" }),
})
