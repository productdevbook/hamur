const encoder = new TextEncoder()

/** 24 bytes as Standard Webhooks writes a secret. */
export const WEBHOOK_SECRET = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw"

/** What a customer state of Polar says of a person, none of which may be kept. */
export const PERSON = { email: "ada@example.com", name: "Ada Lovelace", billing_name: "Ada L." }

export interface StateInput {
  /** The external IDs of the granted benefits. */
  benefits?: Array<string | null>
  subscriptions?: Array<Record<string, unknown>>
  meters?: Array<Record<string, unknown>>
  [field: string]: unknown
}

/** A subscription of a customer state, active and paid until the end of 2027-01. */
export const subscriptionRow = (fields: Record<string, unknown> = {}) => ({
  id: "sub-1",
  created_at: "2026-12-31T10:00:00Z",
  modified_at: null,
  metadata: {},
  status: "active",
  amount: 1000,
  currency: "usd",
  recurring_interval: "month",
  current_period_start: "2026-12-31T10:00:00Z",
  current_period_end: "2027-01-31T10:00:00Z",
  trial_start: null,
  trial_end: null,
  cancel_at_period_end: false,
  canceled_at: null,
  started_at: "2026-12-31T10:00:00Z",
  ends_at: null,
  product_id: "0b7e5a5e-0000-4000-8000-000000000001",
  external_product_id: "pro-monthly",
  discount_id: null,
  seats: null,
  units: null,
  meters: [],
  ...fields,
})

/** The `data` of a `customer.state_changed` and the answer of the customer state, as Polar's API version 2027-01 writes them. */
export const customerState = (
  id: string | null,
  { benefits = [], subscriptions = [], meters = [], ...fields }: StateInput = {},
) => ({
  id: "5c0e6f7a-0000-4000-8000-000000000001",
  created_at: "2026-12-01T10:00:00Z",
  modified_at: null,
  metadata: {},
  external_id: id,
  ...PERSON,
  email_verified: true,
  type: "individual",
  billing_address: { country: "GB" },
  tax_id: null,
  organization_id: "9a1b2c3d-0000-4000-8000-000000000001",
  deleted_at: null,
  first_user_event_at: null,
  avatar_url: "https://example.com/ada.png",
  active_subscriptions: subscriptions,
  granted_benefits: benefits.map((benefit, index) => ({
    id: `grant-${index + 1}`,
    created_at: "2026-12-31T10:00:00Z",
    modified_at: null,
    granted_at: "2026-12-31T10:00:00Z",
    benefit_id: `7d000000-0000-4000-8000-00000000000${index}`,
    external_benefit_id: benefit,
    member_id: null,
    external_member_id: null,
    benefit_type: "feature_flag",
    benefit_metadata: {},
    properties: {},
  })),
  active_meters: meters,
  ...fields,
})

export const stateChanged = (at: string | Date, data: unknown, version = "2027-01") => ({
  type: "customer.state_changed",
  timestamp: typeof at === "string" ? at : at.toISOString(),
  organization_id: "9a1b2c3d-0000-4000-8000-000000000001",
  external_organization_id: null,
  api_version: version,
  data,
})

/** The base64 HMAC-SHA256 of `text` under the bytes of `key`. */
export async function hmac(key: Uint8Array<ArrayBuffer>, text: string): Promise<string> {
  const signer = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", signer, encoder.encode(text)))))
}

/** The request Polar makes for `payload` at `now`, signed with `WEBHOOK_SECRET`. */
export async function signedWebhook(payload: unknown, now = Date.now(), id = "msg_1"): Promise<RequestInit> {
  const body = typeof payload === "string" ? payload : JSON.stringify(payload)
  const timestamp = String(Math.floor(now / 1000))
  const key = Uint8Array.from(atob(WEBHOOK_SECRET.slice("whsec_".length)), (char) => char.charCodeAt(0))
  return {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "webhook-id": id,
      "webhook-timestamp": timestamp,
      "webhook-signature": `v1,${await hmac(key, `${id}.${timestamp}.${body}`)}`,
    },
    body,
  }
}
