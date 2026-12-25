import { CURRENCY, idOf, ORGANIZATION, PRICE, type Catalog } from "./catalog.ts"
import type {
  FakeCheckout,
  FakeCustomer,
  FakeData,
  FakeOrder,
  FakeRefund,
  FakeSession,
  FakeSubscription,
} from "./data.ts"

export type Bodies = ReturnType<typeof createBodies>

const customerOf = (data: FakeData, id: string): FakeCustomer => data.customers.find((customer) => customer.id === id)!

/** The tax that went back with what was refunded of the price. */
export const refundedTax = ({ tax, refunded, amount }: FakeOrder): number => Math.round((tax * refunded) / amount)

/** The units of `meter` the customer with the external ID used. */
export function usedUnits(data: FakeData, externalId: string | null, meter: string): number {
  const id = data.customers.find((customer) => customer.externalId === externalId && customer.deletedAt === null)?.id
  return data.usage
    .filter(
      ({ externalCustomerId, customerId, name }) =>
        externalCustomerId === externalId && (!customerId || customerId === id) && name === meter,
    )
    .reduce((sum, { amount }) => sum + amount, 0)
}

/** What the file holds, written as Polar's API version 2027-01 writes it. `pageOf` gives the address of a page of the fake. */
export function createBodies(
  catalog: Catalog,
  pageOf: (kind: "checkout" | "portal" | "invoice" | "download", key: string) => string,
) {
  const dates = (createdAt: string) => ({ created_at: createdAt, modified_at: null })

  const customer = (row: FakeCustomer) => ({
    id: row.id,
    ...dates(row.createdAt),
    metadata: row.metadata,
    external_id: row.externalId,
    email: row.email,
    email_verified: false,
    type: "individual",
    name: row.name,
    billing_name: row.name,
    billing_address: null,
    tax_id: null,
    locale: null,
    organization_id: ORGANIZATION,
    default_payment_method_id: null,
    deleted_at: row.deletedAt,
    first_user_event_at: null,
    avatar_url: null,
  })

  const subscriptionBase = (row: FakeSubscription) => ({
    ...dates(row.createdAt),
    id: row.id,
    metadata: row.metadata,
    amount: PRICE * (row.quantity ?? 1),
    currency: CURRENCY,
    recurring_interval: row.interval,
    recurring_interval_count: row.intervalCount ?? 1,
    status: row.status,
    current_period_start: row.periodStart,
    current_period_end: row.periodEnd,
    current_meter_period_start: null,
    current_meter_period_end: null,
    trial_start: row.trialEnd ? row.createdAt : null,
    trial_end: row.trialEnd ?? null,
    cancel_at_period_end: row.cancelAtPeriodEnd,
    canceled_at: row.canceledAt,
    started_at: row.createdAt,
    ends_at: row.endsAt,
    ended_at: row.endedAt,
    past_due_at: row.pastDueAt,
    pause_at_period_end: row.pauseAtPeriodEnd ?? false,
    paused_at: row.pausedAt ?? null,
    resumes_at: row.resumesAt ?? null,
    customer_id: row.customer,
    product_id: idOf(`product:${row.product}`),
    discount_id: null,
    checkout_id: row.checkout,
    seats: catalog.sold(row.product)?.per === "seat" ? (row.quantity ?? 1) : null,
    units: catalog.sold(row.product)?.per === "unit" ? (row.quantity ?? 1) : null,
    customer_cancellation_reason: row.reason ?? null,
    customer_cancellation_comment: row.comment ?? null,
  })

  const checkoutStatus = (row: FakeCheckout, now: string) =>
    row.paid ? (row.confirming > 0 ? "confirmed" : "succeeded") : row.expiresAt <= now ? "expired" : "open"

  return {
    download: (key: string) => pageOf("download", key),
    invoice: (key: string) => pageOf("invoice", key),
    customer,
    checkoutStatus,

    /** The customer with all that is active, granted and used, as the state and `customer.state_changed` hold it. */
    state: (data: FakeData, row: FakeCustomer) => ({
      ...customer(row),
      active_subscriptions: data.subscriptions
        .filter(
          (subscription) =>
            subscription.customer === row.id &&
            (subscription.status === "active" || subscription.status === "trialing"),
        )
        .map((subscription) => ({
          id: subscription.id,
          ...dates(subscription.createdAt),
          custom_field_data: {},
          metadata: subscription.metadata,
          status: subscription.status,
          amount: PRICE * (subscription.quantity ?? 1),
          currency: CURRENCY,
          recurring_interval: subscription.interval,
          current_period_start: subscription.periodStart,
          current_period_end: subscription.periodEnd,
          trial_start: null,
          trial_end: null,
          cancel_at_period_end: subscription.cancelAtPeriodEnd,
          canceled_at: subscription.canceledAt,
          started_at: subscription.createdAt,
          ends_at: subscription.endsAt,
          product_id: idOf(`product:${subscription.product}`),
          external_product_id: subscription.product,
          discount_id: null,
          seats: catalog.sold(subscription.product)?.per === "seat" ? (subscription.quantity ?? 1) : null,
          units: catalog.sold(subscription.product)?.per === "unit" ? (subscription.quantity ?? 1) : null,
          meters: [],
        })),
      granted_benefits: data.grants
        .filter((grant) => grant.customer === row.id)
        .map((grant) => ({
          id: grant.id,
          ...dates(grant.createdAt),
          granted_at: grant.createdAt,
          benefit_id: idOf(`benefit:${grant.benefit}`),
          external_benefit_id: grant.benefit,
          member_id:
            grant.member ?? data.members.find((m) => m.customer_id === row.id && m.role === "owner")?.id ?? null,
          external_member_id:
            data.members.find(
              (m) => m.customer_id === row.id && (grant.member ? m.id === grant.member : m.role === "owner"),
            )?.external_id ?? null,
          benefit_type: grant.license
            ? "license_keys"
            : data.files?.some((file) => file.benefit === grant.benefit)
              ? "downloadables"
              : "feature_flag",
          benefit_metadata: {},
          properties: grant.license ? { license_key_id: grant.license.id } : {},
        })),
      active_meters: catalog.meters.flatMap((meter) => {
        if (row.deletedAt !== null) return []
        const first = data.usage.find(
          ({ externalCustomerId, customerId, name }) =>
            (!customerId || customerId === row.id) &&
            row.externalId !== null &&
            externalCustomerId === row.externalId &&
            name === meter,
        )
        if (!first) return []
        const used = usedUnits(data, row.externalId, meter)
        return [
          {
            id: idOf(`customer-meter:${row.id}:${meter}`),
            ...dates(first.at),
            meter_id: idOf(`meter:${meter}`),
            external_meter_id: meter,
            consumed_units: used,
            credited_units: 0,
            balance: 0 - used,
          },
        ]
      }),
    }),

    subscription: (data: FakeData, row: FakeSubscription) => ({
      ...subscriptionBase(row),
      custom_field_data: {},
      customer: customer(customerOf(data, row.customer)),
      product: catalog.product(catalog.held(row.product, row), data.createdAt),
      discount: null,
      prices: [catalog.price(row.product, data.createdAt)],
      meters: [],
      pending_update:
        row.pending === undefined
          ? null
          : {
              ...dates(row.createdAt),
              id: row.id,
              applies_at: row.periodEnd,
              seats: null,
              units: null,
              discount_id: null,
              discount_unset: false,
              catalog_migration_id: null,
              ...row.pending.fields,
              product_id: row.pending.product === null ? null : idOf(`product:${row.pending.product}`),
            },
    }),

    order(data: FakeData, row: FakeOrder) {
      const subscription = data.subscriptions.find(({ id }) => id === row.subscription)
      const product = catalog.held(row.product, row.period ?? undefined)
      const held = customerOf(data, row.customer)
      const orderProduct = catalog.orderProduct(product, data.createdAt)
      const total = row.amount + row.tax
      const taxBack = refundedTax(row)
      return {
        id: row.id,
        ...dates(row.createdAt),
        status: row.voided
          ? "void"
          : !row.paid
            ? "pending"
            : row.refunded === 0
              ? "paid"
              : row.refunded < row.amount
                ? "partially_refunded"
                : "refunded",
        paid: row.paid,
        subtotal_amount: row.amount,
        discount_amount: 0,
        net_amount: row.amount,
        tax_amount: row.tax,
        tax_behavior: row.tax ? "exclusive" : null,
        total_amount: total,
        applied_balance_amount: 0,
        due_amount: row.paid ? 0 : total,
        refunded_amount: row.refunded,
        refunded_tax_amount: taxBack,
        currency: CURRENCY,
        billing_reason: row.reason,
        billing_name: held.name,
        billing_address: null,
        tax_id: null,
        invoice_number: `FAKE-${String(row.number).padStart(4, "0")}`,
        is_invoice_generated: !!row.invoice,
        receipt_number: null,
        seats: catalog.sold(row.product)?.per === "seat" ? (row.quantity ?? 1) : null,
        units: catalog.sold(row.product)?.per === "unit" ? (row.quantity ?? 1) : null,
        customer_id: row.customer,
        product_id: orderProduct.id,
        discount_id: null,
        subscription_id: row.subscription,
        checkout_id: row.checkout,
        next_payment_attempt_at: null,
        metadata: row.metadata,
        custom_field_data: {},
        platform_fee_amount: 0,
        platform_fee_currency: null,
        customer: customer(held),
        product: orderProduct,
        discount: null,
        subscription: subscription ? subscriptionBase(subscription) : null,
        items: [
          {
            ...dates(row.createdAt),
            id: idOf(`item:${row.id}`),
            label: orderProduct.name,
            amount: row.amount,
            tax_amount: 0,
            proration: row.reason === "subscription_update",
            product_price_id: idOf(`price:${row.product}`),
            start_timestamp: row.period?.start ?? null,
            end_timestamp: row.period?.end ?? null,
          },
        ],
        description: orderProduct.name,
        refundable_amount: row.paid ? row.amount - row.refunded : 0,
        refundable_tax_amount: row.paid ? row.tax - taxBack : 0,
      }
    },

    dispute(data: FakeData, row: FakeOrder) {
      const dispute = row.dispute!
      const status = dispute.status
      const { email: _email, external_id: _external, ...buyer } = customer(customerOf(data, row.customer))
      return {
        ...dispute,
        order_id: row.id,
        customer: buyer,
        amount: row.amount,
        tax_amount: row.tax,
        currency: "usd",
        resolved: status === "won" || status === "lost",
        closed: ["won", "lost", "prevented"].includes(status),
        reason: "fraudulent",
        evidence_due_by:
          status === "needs_response" ? new Date(Date.parse(dispute.modified_at) + 7 * 86400000).toISOString() : null,
        past_due: false,
        case_id: null,
        evidence_requirements: [],
      }
    },
    refund(data: FakeData, row: FakeRefund) {
      const order = data.orders.find(({ id }) => id === row.order)!
      return {
        ...dates(row.createdAt),
        id: row.id,
        metadata: row.metadata ?? {},
        status: row.status,
        reason: row.reason ?? "customer_request",
        amount: row.amount,
        tax_amount: row.tax,
        currency: CURRENCY,
        organization_id: ORGANIZATION,
        order_id: order.id,
        subscription_id: order.subscription,
        customer_id: order.customer,
        revoke_benefits: row.revoke,
        dispute: null,
      }
    },

    checkout(data: FakeData, row: FakeCheckout, now: string) {
      const products = row.products.map((name) => catalog.checkoutProduct(catalog.held(name), data.createdAt))
      const product = products[0]!
      const url = pageOf("checkout", row.id)
      return {
        id: row.id,
        ...dates(row.createdAt),
        custom_field_data: {},
        payment_processor: "stripe",
        status: checkoutStatus(row, now),
        client_secret: row.secret,
        url,
        expires_at: row.expiresAt,
        success_url: row.successUrl ?? url,
        return_url: row.returnUrl,
        embed_origin: null,
        amount: PRICE * (row.quantity ?? 1),
        seats: catalog.sold(row.products[0]!)?.per === "seat" ? (row.quantity ?? 1) : null,
        min_seats: null,
        max_seats: null,
        units: catalog.sold(row.products[0]!)?.per === "unit" ? (row.quantity ?? 1) : null,
        min_units: null,
        max_units: null,
        discount_amount: 0,
        net_amount: PRICE * (row.quantity ?? 1),
        tax_amount: 0,
        tax_behavior: null,
        total_amount: PRICE * (row.quantity ?? 1),
        currency: CURRENCY,
        allow_trial: row.allowTrial,
        active_trial_interval: null,
        active_trial_interval_count: null,
        trial_end: null,
        organization_id: ORGANIZATION,
        product_id: product.id,
        discount_id: null,
        allow_discount_codes: true,
        require_billing_address: false,
        is_discount_applicable: true,
        is_free_product_price: false,
        is_payment_required: true,
        is_payment_setup_required: product.is_recurring,
        is_payment_form_required: true,
        customer_id: row.customer,
        is_business_customer: false,
        customer_name: row.name,
        customer_email: row.email,
        customer_ip_address: row.ip,
        customer_billing_name: null,
        customer_billing_address: null,
        customer_tax_id: null,
        locale: null,
        payment_method_type: null,
        payment_processor_metadata: {},
        billing_address_fields: {
          country: "required",
          state: "disabled",
          city: "disabled",
          postal_code: "disabled",
          line1: "disabled",
          line2: "disabled",
        },
        trial_interval: null,
        trial_interval_count: null,
        metadata: row.metadata,
        external_customer_id: row.externalCustomerId,
        products,
        product,
        product_price: product.prices[0]!,
        prices: Object.fromEntries(products.map(({ id, prices }) => [id, prices])),
        discount: null,
        subscription_id: data.subscriptions.find((s) => s.checkout === row.id)?.id ?? null,
        attached_custom_fields: [],
        customer_metadata: {},
      }
    },

    session: (data: FakeData, row: FakeSession) => ({
      ...dates(row.createdAt),
      id: row.id,
      token: row.token,
      expires_at: row.expiresAt,
      return_url: row.returnUrl,
      customer_portal_url: pageOf("portal", row.token),
      customer_id: row.customer,
      customer: customer(customerOf(data, row.customer)),
    }),
  }
}
