import { isMissing, refused, unavailable, type PolarCall } from "./request.ts"
import { isObject } from "./state.ts"

export const CHECKOUTS = "/v1/checkouts/"

export interface CheckoutState {
  status: string
  /** Polar's own ID of the customer. */
  customer: unknown
  quantity?: number
}

/** The checkout, asked of Polar; one it does not have has failed. */
export async function readCheckoutState(call: PolarCall, id: string): Promise<CheckoutState> {
  const path = `${CHECKOUTS}${encodeURIComponent(id)}`
  const answer = await call("GET", path)
  if (!answer.ok) {
    if (isMissing(answer)) return { status: "failed", customer: undefined }
    throw refused("GET", path, answer)
  }
  const {
    status,
    seats,
    units,
    customer_id: customer,
  }: Record<string, unknown> = isObject(answer.data) ? answer.data : {}
  if (typeof status !== "string") throw unavailable(`answered GET ${CHECKOUTS}<id> without a status`, {})
  return {
    status,
    customer,
    quantity: typeof seats === "number" ? seats : typeof units === "number" ? units : undefined,
  }
}
