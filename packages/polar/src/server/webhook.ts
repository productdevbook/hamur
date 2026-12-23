import type { Database } from "@hamur/db"
import { readBodyBytes, type HamurEvent } from "hamur/server"
import { diagnostic, DiagnosticError } from "hamur/server/internal"
import { POLAR_VERSION } from "../polar-fields.ts"
import type { PolarServer } from "../types.ts"
import { checkoutById, markPaid, markRefunded } from "./checkouts.ts"
import { customersOf, storeState } from "./copy.ts"
import type { Products } from "./products.ts"
import { signingKeys, webhookProblem } from "./signature.ts"
import { emptyState, isObject, polarIdOf, stateOf, type DatedState } from "./state.ts"
import { HAMUR_E7218 } from "../diagnostics/HAMUR_E7218.ts"
import { HAMUR_W7219 } from "../diagnostics/HAMUR_W7219.ts"
import { HAMUR_W7220 } from "../diagnostics/HAMUR_W7220.ts"

export interface WebhookOptions {
  server: PolarServer
  /** The value of `polar.webhookSecret`, or the error that says it is not set. */
  secret(): string
  database(): Database
  /** The state of a customer, asked of Polar. */
  read(id: string): Promise<DatedState>
  products: Pick<Products, "store" | "refresh">
  now(): number
}

const MAX_BODY = 1024 * 1024
const MINUTE = 60_000

const empty = (status: number) => new Response(null, { status })

function payloadOf(body: Uint8Array): Record<string, unknown> {
  try {
    const payload: unknown = JSON.parse(new TextDecoder().decode(body))
    return isObject(payload) ? payload : {}
  } catch {
    return {}
  }
}

/** A value of the payload as a log line may show it. */
const word = (value: unknown): string => (typeof value === "string" && /^[\w.-]{1,64}$/.test(value) ? value : "unknown")

/** Answers Polar's webhooks: 202 once what one says is stored, and 500 when it could not be, so Polar sends it again. */
export function createWebhook({
  server,
  secret,
  database,
  read,
  products,
  now,
}: WebhookOptions): (event: HamurEvent) => Promise<Response> {
  const said = new Map<string, number>()
  /** Runs `say` at most once a minute for each `about`: anyone can send a request that is refused. */
  const rarely = (about: string, say: () => void) => {
    const last = said.get(about)
    if (last !== undefined && now() - last < MINUTE) return
    said.set(about, now())
    say()
  }

  /** The external IDs of the customer of `data`: its own, which a deleted customer still has in a webhook, or for one without it those of the rows with Polar's ID. */
  async function idsOf(data: unknown): Promise<string[]> {
    const id = isObject(data) ? data.external_id : undefined
    if (typeof id === "string" && id !== "") return [id]
    const polarId = polarIdOf(data)
    return polarId === undefined ? [] : customersOf(database(), server, polarId)
  }

  const unreadable = (type: unknown) =>
    new DiagnosticError(HAMUR_E7218, { problem: `sent a ${word(type)} webhook that cannot be read` })

  /** What a payload of the version the module reads says a customer has. */
  function stated({ type, data }: Record<string, unknown>, asOf: Date): DatedState {
    const state = type === "customer.deleted" ? emptyState() : stateOf(data)
    if (!state || Number.isNaN(asOf.getTime())) throw unreadable(type)
    const deleted = type === "customer.deleted" || (isObject(data) && data.deleted_at != null)
    return { state, polarId: polarIdOf(data), asOf, deleted }
  }

  /** Whether the payload is of the version the module reads; one that is not has to be read from Polar. */
  function isRead(version: unknown, what: string, log: HamurEvent["log"]): boolean {
    if (version === POLAR_VERSION) return true
    log.warn(diagnostic(HAMUR_W7220, { sent: word(version), read: POLAR_VERSION, what }))
    return false
  }

  /** The state asked of Polar because of a webhook of `told`, which holds what the webhook is about, however early the answer has to be dated. */
  async function readAfter(told: Date, id: string): Promise<DatedState> {
    const answer = await read(id)
    return told > answer.asOf ? { ...answer, asOf: told } : answer
  }

  /** Does what the payload asks, and says what that was. */
  async function handle(payload: Record<string, unknown>, log: HamurEvent["log"]): Promise<string> {
    const { type, data, api_version: version, timestamp } = payload
    const told = new Date(typeof timestamp === "string" ? timestamp : Number.NaN)
    switch (type) {
      case "customer.state_changed":
      case "customer.deleted": {
        const ids = await idsOf(data)
        if (!ids.length) return "not stored, a customer the app has no ID of"
        const change = isRead(version, "the customer", log) ? stated(payload, told) : undefined
        let stored = false
        for (const id of ids)
          if (await storeState(database(), server, id, change ?? (await readAfter(told, id)))) stored = true
        return stored ? "stored" : "dropped, the copy is as late"
      }
      case "product.created":
      case "product.updated": {
        const id = polarIdOf(data)
        if (id === undefined || Number.isNaN(told.getTime())) throw unreadable(type)
        if (!isRead(version, "the product", log)) await products.refresh(id)
        else if (!(await products.store(data, told))) throw unreadable(type)
        return "stored"
      }
      case "order.paid":
      case "order.refunded": {
        const order: Record<string, unknown> = isObject(data) ? data : {}
        const { checkout_id: checkout, created_at: at, status, customer } = order
        if (typeof checkout !== "string") return "nothing to do"
        if (type === "order.refunded" && status === "refunded") {
          await markRefunded(database(), server, checkout)
          return "stored"
        }
        const row = await checkoutById(database(), server, checkout)
        if (!row) return "nothing to do"
        if (isObject(customer) && customer.external_id !== row.customer)
          return "not stored, the order is another customer's than the checkout"
        const paidAt = Date.parse(String(at))
        await markPaid(database(), server, checkout, new Date(Number.isNaN(paidAt) ? now() : paidAt))
        return "stored"
      }
      default:
        return "nothing to do"
    }
  }

  return async (event) => {
    const log = event.log.child({ name: "polar" })
    let keys: ReturnType<typeof signingKeys>
    try {
      keys = signingKeys(secret())
    } catch (error) {
      rarely("secret", () => log.error((error as Error).message))
      return empty(503)
    }
    const { headers } = event.request
    const body = (await readBodyBytes(event, { maxBodySize: MAX_BODY })) ?? new Uint8Array()
    const reason = await webhookProblem(headers, body, keys, now())
    if (reason !== undefined) {
      rarely("refused", () => log.warn(diagnostic(HAMUR_W7219, { reason })))
      return empty(403)
    }
    const payload = payloadOf(body)
    const done = await handle(payload, log)
    log.info(`webhook ${word(payload.type)} ${word(headers.get("webhook-id"))}: ${done}`)
    return empty(202)
  }
}
