import { requireUserSession } from "@hamur/auth/server"
import { polarRequest, refreshBilling } from "@hamur/polar/server"
import { createError, type HamurEvent } from "hamur/server"

// Populate this list from the shop's own roles on the server.
const admins = new Set<string>()

export async function billingAdmin(event: HamurEvent) {
  const { user } = await requireUserSession(event)
  if (!admins.has(user.id)) throw createError({ status: 403, message: "Billing admin required" })
  return {
    discount(productId: string, code: string) {
      return polarRequest("POST", "/v1/discounts/", {
        body: {
          name: code,
          code,
          type: "percentage",
          basis_points: 2500,
          duration: "once",
          products: [productId],
          max_redemptions: 100,
          max_redemptions_per_customer: 1,
        },
      })
    },
    discounts() {
      return polarRequest("GET", "/v1/discounts/", { query: { limit: 100, sorting: ["-created_at"] } })
    },
    endDiscount(id: string) {
      return polarRequest("PATCH", "/v1/discounts/{id}", {
        params: { id },
        body: { ends_at: new Date().toISOString() },
      })
    },
    sales(start_date: string, end_date: string) {
      return polarRequest("GET", "/v1/metrics/", {
        query: {
          start_date,
          end_date,
          timezone: "UTC",
          interval: "day",
          metrics: ["revenue"],
          external_product_id: "pro-monthly",
        },
      })
    },
    checkoutLink(productId: string) {
      return polarRequest("POST", "/v1/checkout-links/", {
        body: { payment_processor: "stripe", products: [productId] },
      })
    },
    async give(customer: string, member?: string) {
      const grant = await polarRequest("POST", "/v1/benefit-grants/", {
        body: { external_customer_id: customer, external_benefit_id: "pro", external_member_id: member },
      })
      await refreshBilling({ customer })
      return grant
    },
    revoke(id: string) {
      return polarRequest("DELETE", "/v1/benefit-grants/{id}", { params: { id } })
    },
    credit(customer: string, external_id: string) {
      return polarRequest("POST", "/v1/customer-meters/credits", {
        body: { external_customer_id: customer, external_meter_id: "api-calls", units: 100, external_id },
      })
    },
  }
}
