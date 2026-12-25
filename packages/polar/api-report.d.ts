// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

type PolarApi = import("./src/polar-api.ts").PolarApi // eb91e62a3606abfe09287ac072c0452f9dc5fd450f06c529e4722ec8f3f26de5

// @hamur/polar
declare module "@hamur/polar" {
  export type BenefitName = NameOf<"benefit">
  export type DisputeStatus = "early_warning" | "prevented" | "needs_response" | "under_review" | "won" | "lost"
  export interface HamurPolar {}
  export type MeterName = NameOf<"meter">
  type NameOf<K extends string> = HamurPolar extends Record<K, infer Name extends string> ? Name : string
  export interface PolarAccessGranted {
    member: string | null
    customer: string
    benefit: BenefitName
  }
  export interface PolarAccessRevoked {
    member: string | null
    customer: string
    benefit: BenefitName
  }
  export interface PolarConfig {
    products: Record<string, PolarProduct>
    meters?: string[]
    server?: PolarServer
    accessToken?: EnvRef
    webhookSecret?: EnvRef
    customer?: string
    redirect?: {
      pricing?: string
      account?: string
    }
  }
  export type PolarInterval = "day" | "week" | "month" | "year"
  export interface PolarOrderDisputed {
    customer: string | null
    order: string
    product: ProductName
    dispute: string
    status: DisputeStatus
    amount: number
    tax: number
    currency: string
    reason: string | null
    answerBy: string | null
  }
  export interface PolarOrderPaid {
    customer: string | null
    order: string
    duplicateOf: string | null
    quantity: number | null
    product: ProductName
    amount: number
    tax: number
    currency: string
    reason: string
    subscription: string | null
    paidAt: string
  }
  export interface PolarOrderRefunded {
    customer: string | null
    order: string
    product: ProductName
    refunded: number
    currency: string
    full: boolean
  }
  export interface PolarProduct {
    benefits: string[]
    per?: "seat" | "unit"
    interval?: PolarInterval
    intervalCount?: number
  }
  export type PolarServer = "production" | "sandbox" | "fake"
  export type ProductName = NameOf<"product">
  const _default: import("hamur/kit").HamurModule<PolarConfig, PolarConfig>
  export { _default as default }
}

// @hamur/polar/server
declare module "@hamur/polar/server" {
  export type ActivateFailure = ActionFailure<{
    reason: "invalid" | "limit"
  }>
  export type ActivateOptions = {
    label: string
    conditions?: Conditions
    meta?: Conditions
  }
  type BenefitName = NameOf<"benefit">
  export interface Billing {
    access: BenefitName[]
    subscriptions: Array<{
      id: string
      product: ProductName | null
      status: "active" | "trialing"
      quantity: number | null
      amount: number
      currency: string
      interval: PolarInterval
      intervalCount: number | null
      renewsAt: string | null
      endsAt: string | null
      trialEndsAt: string | null
    }>
    meters: Partial<
      Record<
        MeterName,
        {
          used: number
          included: number
          balance: number
        }
      >
    >
    activating: ProductName[]
  }
  export type CancelFailure = {
    reason: "none" | "several" | "busy"
  }
  export type CancelReason =
    | "customer_service"
    | "low_quality"
    | "missing_features"
    | "switched_service"
    | "too_complex"
    | "too_expensive"
    | "unused"
    | "other"
  export type CheckFailure = ActionFailure<{
    reason: "invalid" | "usage" | "activation"
  }>
  export type CheckOptions = {
    activation?: string
    use?: number
    conditions?: Conditions
  }
  export type CheckoutFailure =
    | QuantityProblem
    | {
        reason: "subscribed" | "unpaid"
        product: ProductName
      }
    | {
        reason: "elsewhere" | "owned" | "busy" | "discount"
      }
    | {
        reason: "email"
        problem: "missing" | "unverified" | "refused" | "taken"
      }
  export interface CheckoutOptions {
    to?: string
    back?: string
    trial?: false
    discount?: string
    metadata?: Record<string, string | number | boolean>
    additional?: boolean | "elsewhere"
    guest?: boolean
    seat?: false
    quantity?: number
  }
  export interface ClaimOptions {
    verifiedEmail: string
    adopt?: (externalId: string) => boolean | Promise<boolean>
  }
  export type ClaimResult = "claimed" | "none" | "taken"
  export type Conditions = Record<string, string | number | boolean>
  type DisputeStatus = "early_warning" | "prevented" | "needs_response" | "under_review" | "won" | "lost"
  export interface Download {
    id: string
    benefit: BenefitName
    name: string
    type: string
    size: number
    version: string | null
    checksum: string | null
    url: string
  }
  interface HamurPolar {}
  export interface License extends Omit<LicenseCheck, "customer" | "activation"> {
    benefit: BenefitName
    key: string
    status: "granted" | "revoked" | "disabled"
    activations: Array<{
      id: string
      label: string
      createdAt: string
    }>
    activationLimit: number | null
  }
  export interface LicenseCheck {
    id: string
    customer: string | null
    expiresAt: string | null
    usage: number
    usageLimit: number | null
    activation: string | null
  }
  type MeterName = NameOf<"meter">
  type NameOf<K extends string> = HamurPolar extends Record<K, infer Name extends string> ? Name : string
  export interface Order {
    id: string
    number: string | null
    product: ProductName
    title: string
    status: (typeof statuses)[number]
    reason: string
    amount: number
    tax: number
    currency: string
    refunded: number
    dispute: DisputeStatus | null
    refundable: number
    quantity: number | null
    subscription: string | null
    createdAt: string
    invoice: string | null
  }
  type Paths = {
    [M in keyof PolarApi]: keyof PolarApi[M]
  }[keyof PolarApi]
  export type PauseFailure = {
    reason: CancelFailure["reason"] | "cancelled" | "trial" | "paused" | "until"
  }
  export interface PlanFailure {
    reason: "none" | "unpaid" | "several" | "cancelled" | "busy" | "payment" | "quantity"
  }
  type PolarInterval = "day" | "week" | "month" | "year"
  type PolarMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  export class PolarRefusedError extends Error {
    readonly status: number
    readonly type: string | undefined
    readonly detail: unknown
    constructor(request: string, status: number, type: string | undefined, detail: unknown)
  }
  interface PolarRequestOptions {
    params?: Record<string, string>
    body?: unknown
    query?: Record<
      string,
      QueryValue | readonly QueryValue[] | Record<string, QueryValue | readonly QueryValue[]> | null | undefined
    >
  }
  export interface PortalFailure {
    reason: "none"
  }
  export interface Product {
    name: ProductName
    title: string
    description: string | null
    interval: PolarInterval | null
    intervalCount: number | null
    trialDays: number | null
    prices: {
      amount: number
      currency: string
    }[]
    per: "seat" | "unit" | null
    least: number | null
    most: number | null
    tiering: "volume" | "graduated" | null
    tiers: {
      upTo: number | null
      amount: number
    }[]
    tierCurrency: string | null
    price: {
      amount: number
      currency: string
    } | null
  }
  type ProductName = NameOf<"product">
  export type QuantityFailure =
    | {
        reason: "none" | "unpaid" | "several" | "cancelled" | "busy" | "payment"
      }
    | QuantityProblem
  type QuantityProblem = {
    reason: "quantity"
    least: number
    most: number | null
  }
  type QueryValue = string | number | boolean
  export interface Refund {
    id: string | null
    status: "pending" | "succeeded"
    amount: number
    tax: number
    currency: string
    revoked: boolean
  }
  export type RefundFailure =
    | {
        reason: "none" | "unpaid" | "refunded" | "disputed" | "busy" | "failed"
      }
    | {
        reason: "amount"
        refundable: number
      }
  export type RefundOptions = {
    reason: RefundReason
    comment?: string
    revoke?: boolean
  } & (
    | {
        amount?: undefined
        id?: string
      }
    | {
        amount: number
        id: string
      }
  )
  export type RefundReason =
    "duplicate" | "fraudulent" | "customer_request" | "service_disruption" | "satisfaction_guarantee" | "other"
  export type ResumeFailure = {
    reason: CancelFailure["reason"] | "unpaid" | "paused"
  }
  export interface Seat {
    id: string
    user: string | null
    email: string
    status: "pending" | "claimed"
  }
  export type SeatFailure =
    | {
        reason: "none" | "unpaid" | "full" | "email"
      }
    | {
        reason: "wait"
        seconds: number
      }
  export interface SeatGroup {
    id: string
    product: ProductName
    total: number
    free: number
    seats: Seat[]
  }
  export interface Subscription {
    id: string
    product: ProductName
    status: "active" | "trialing" | "past_due" | "unpaid" | "paused" | "trial_ended"
    amount: number
    currency: string
    interval: PolarInterval
    intervalCount: number
    quantity: number | null
    renewsAt: string | null
    endsAt: string | null
    pausesAt: string | null
    resumesAt: string | null
    next: {
      product: ProductName | null
      quantity: number | null
      at: string
    } | null
  }
  export interface TrackOptions {
    id?: string
    amount?: number
    at?: Date
  }
  export type Who =
    | HamurEvent
    | {
        customer: string
        member?: string
      }
  export function activateLicense(
    benefit: BenefitName,
    key: string,
    options: ActivateOptions,
  ): Promise<LicenseCheck | ActivateFailure>
  export function assignSeat(
    event: HamurEvent,
    product: ProductName,
    person: {
      id?: string
      email: string
    },
    options?: {
      invite?: true
    },
  ): Promise<Seat | ActionFailure<SeatFailure>>
  export function cancelPlan(
    event: HamurEvent,
    product: ProductName,
    options?: {
      reason?: CancelReason
      comment?: string
    },
  ): Promise<HamurRedirect | ActionFailure<CancelFailure>>
  export function changePlan(
    event: HamurEvent,
    product: ProductName,
    options?: {
      from: ProductName
    },
  ): Promise<HamurRedirect | ActionFailure<PlanFailure>>
  export function changeQuantity(
    event: HamurEvent,
    product: ProductName,
    quantity: number,
  ): Promise<HamurRedirect | ActionFailure<QuantityFailure>>
  export function checkLicense(
    benefit: BenefitName,
    key: string,
    options?: CheckOptions,
  ): Promise<LicenseCheck | CheckFailure>
  export function claimPurchases(event: HamurEvent, options: ClaimOptions): Promise<ClaimResult>
  export function deactivateLicense(key: string, activation: string): Promise<void>
  export function deleteCustomer(id: string | number): Promise<void>
  export function getBilling(who: Who): Promise<Billing>
  export function getDownloads(who: Who): Promise<Download[]>
  export function getLicenses(who: Who): Promise<License[]>
  export function getOrders(
    who: Who,
    options?: {
      page?: number
      perPage?: number
    },
  ): Promise<{
    items: Order[]
    page: number
    perPage: number
    total: number
    pages: number
  }>
  export function getProducts(): Promise<Product[]>
  export function getSeats(event: HamurEvent): Promise<SeatGroup[]>
  export function getSubscriptions(who: Who): Promise<Subscription[]>
  export function hasAccess(who: Who, benefit: BenefitName): Promise<boolean>
  export function openPortal(event: HamurEvent): Promise<HamurRedirect | ActionFailure<PortalFailure>>
  export function pausePlan(
    event: HamurEvent,
    product: ProductName,
    options?: {
      until?: Date | string
    },
  ): Promise<HamurRedirect | ActionFailure<PauseFailure>>
  export function polarRequest<M extends keyof PolarApi, P extends keyof PolarApi[M] & string>(
    method: M,
    path: P,
    ...options: PolarApi[M][P] extends {
      args: infer Args extends [options?: PolarRequestOptions]
    }
      ? Args
      : never
  ): Promise<
    PolarApi[M][P] extends {
      result: infer Data
    }
      ? Data
      : never
  >
  export function polarRequest<const P extends string>(
    method: PolarMethod,
    path: P extends Paths ? never : P,
    options?: PolarRequestOptions,
  ): Promise<unknown>
  export function refreshBilling(who: Who): Promise<Billing>
  export function refundOrder(order: string, options: RefundOptions): Promise<Refund | ActionFailure<RefundFailure>>
  export function resumePlan(
    event: HamurEvent,
    product: ProductName,
    options?: {
      charge?: true
    },
  ): Promise<HamurRedirect | ActionFailure<ResumeFailure>>
  export function revokeSeat(event: HamurEvent, seat: string): Promise<void>
  export function startCheckout(
    event: HamurEvent,
    product: ProductName,
    options?: CheckoutOptions,
  ): Promise<HamurRedirect | ActionFailure<CheckoutFailure>>
  const statuses: readonly ["paid", "pending", "partially_refunded", "refunded", "void"]
  export function trackUsage(who: Who, meter: MeterName, options?: TrackOptions): Promise<void>
}

// @hamur/polar/middleware
declare module "@hamur/polar/middleware" {
  type BenefitName = NameOf<"benefit">
  interface HamurPolar {}
  type NameOf<K extends string> = HamurPolar extends Record<K, infer Name extends string> ? Name : string
  export function requireAccess(benefit: BenefitName): FunctionMiddleware
}

// @hamur/polar/test
declare module "@hamur/polar/test" {
  type BenefitName = NameOf<"benefit">
  type DisputeStatus = "early_warning" | "prevented" | "needs_response" | "under_review" | "won" | "lost"
  export interface FakePolar {
    benefit(
      name: BenefitName,
      options:
        | {
            license: {
              activations?: number
              usage?: number
            }
          }
        | {
            files: readonly {
              name: string
              text: string
            }[]
          },
    ): Promise<void>
    answer<M extends keyof PolarApi, P extends keyof PolarApi[M] & string>(
      method: M,
      path: P,
      body: PolarApi[M][P] extends {
        result: infer Data
      }
        ? Data
        : never,
    ): Promise<void>
    pay(
      customer: string,
      product: ProductName,
      options?: {
        quantity?: number
        tax?: number
        grant?: false
      },
    ): Promise<void>
    endTrial(customer: string, product: ProductName): Promise<void>
    renew(customer: string): Promise<void>
    failPayment(customer: string): Promise<void>
    cancel(
      customer: string,
      options?: {
        now?: boolean
      },
    ): Promise<void>
    dispute(customer: string, product: ProductName, status: DisputeStatus): Promise<void>
    refund(
      customer: string,
      product: ProductName,
      options?: {
        amount?: number
        revoke?: boolean
      },
    ): Promise<void>
    deliver(): Promise<void>
    holdWebhooks(): Promise<void>
    releaseWebhooks(options?: { twice?: boolean; reversed?: boolean; drop?: boolean }): Promise<void>
    usage(customer: string, meter: MeterName): Promise<number>
    fail(status: number | null): Promise<void>
    lag(options: { payment?: number; state?: number }): Promise<void>
    reset(): Promise<void>
  }
  interface HamurPolar {}
  type MeterName = NameOf<"meter">
  type NameOf<K extends string> = HamurPolar extends Record<K, infer Name extends string> ? Name : string
  type ProductName = NameOf<"product">
  export const fakePolar: FakePolar
}
