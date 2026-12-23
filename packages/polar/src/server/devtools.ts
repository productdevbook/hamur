import type { Database } from "@hamur/db"
import type { FakeTab } from "../fake/tab.ts"
import type { PolarServer } from "../types.ts"
import { readCopy, recentCopies } from "./copy.ts"
import type { HeardWebhook } from "./heard.ts"
import { isObject, type CustomerState } from "./state.ts"

export type SubscriptionAction = "renew" | "failPayment" | "endPeriod" | "revoke"
export type OrderAction = "refund" | "refundAndRevoke"
export type WebhookAction = "hold" | "release" | "releaseReversed" | "sendAgain"
export type TabAction = SubscriptionAction | OrderAction | WebhookAction

export interface TabSubscription {
  id: string
  product: string
  status: string
  periodEnd: string
  /** It ends with its period. */
  cancelled: boolean
  actions: SubscriptionAction[]
}

export interface TabOrder {
  id: string
  product: string
  /** What the buyer paid and got back, in the smallest unit of `currency`. */
  amount: number
  refunded: number
  currency: string
  actions: OrderAction[]
}

export interface TabCustomer {
  /** Polar's own ID, or the app's for a customer whose row does not say it. */
  key: string
  /** The app's own ID; `null` for a guest. */
  id: string | null
  /** The benefits that open pages of the app; `null` when the app does not know the customer. */
  access: string[] | null
  /** The benefits at Polar, which only the fake says. */
  granted?: string[]
  subscriptions: TabSubscription[]
  orders: TabOrder[]
}

export interface TabOverview {
  server: PolarServer
  /** Whether the tab may act. */
  acts: boolean
  customers: TabCustomer[]
  /** The newest first. */
  webhooks: Array<HeardWebhook & { again: boolean }>
  /** Webhooks are held back, and how many the app has not taken. */
  held: boolean
  waiting: number
}

export interface DevtoolsOptions {
  server: PolarServer
  database(): Database
  heard(): readonly HeardWebhook[]
  /** Without it the tab reads the app's copy and changes nothing. */
  fake?: FakeTab
}

/** The customers the tab shows. */
export const MOST_CUSTOMERS = 50

const HEADERS = {
  "content-type": "application/json",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
}

const answer = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...headers } })

/** An app may use an address as the ID of a customer, which is not for the panel. */
export const shownId = (id: string): string => (id.includes("@") ? `${id[0]}…@…` : id)

const benefitsOf = (state: CustomerState): string[] => [...new Set(state.benefits.map(({ benefit }) => benefit))]

/** Answers the Polar tab of the devtools: `GET api/polar/overview`, and with the fake `POST api/polar/act` of `{ action, id? }`. */
export function createDevtools({ server, database, heard, fake }: DevtoolsOptions) {
  async function ofFake(tab: FakeTab): Promise<Omit<TabOverview, "server" | "acts">> {
    const { customers, sent, ...rest } = await tab.overview(MOST_CUSTOMERS)
    const known = await Promise.all(
      customers.map(async ({ id, ...customer }): Promise<TabCustomer> => {
        const { state } = id === null ? { state: undefined } : await readCopy(database(), server, id)
        return { ...customer, id: id === null ? null : shownId(id), access: state ? benefitsOf(state) : null }
      }),
    )
    const again = new Set(sent)
    return { ...rest, customers: known, webhooks: heard().map((row) => ({ ...row, again: again.has(row.id) })) }
  }

  async function ofCopy(): Promise<Omit<TabOverview, "server" | "acts">> {
    const copies = await recentCopies(database(), server, MOST_CUSTOMERS)
    const customers = copies.map(({ id, polarId, state }): TabCustomer => ({
      key: polarId ?? shownId(id),
      id: shownId(id),
      access: benefitsOf(state),
      subscriptions: state.subscriptions.map(({ id: subscription, product, status, periodEnd, cancelled }) => ({
        id: subscription,
        product: product ?? "a product without an external ID",
        status,
        periodEnd,
        cancelled,
        actions: [],
      })),
      orders: [],
    }))
    return { customers, webhooks: heard().map((row) => ({ ...row, again: false })), held: false, waiting: 0 }
  }

  async function overview(): Promise<Response> {
    const found = await (fake ? ofFake(fake) : ofCopy())
    return answer({ server, acts: fake !== undefined, ...found } satisfies TabOverview)
  }

  async function act(request: Request, tab: FakeTab): Promise<Response> {
    if (request.headers.get("content-type") !== "application/json")
      return answer({ error: "The body must be JSON" }, 415)
    const body: unknown = await request.json().catch(() => undefined)
    const { action, id }: Record<string, unknown> = isObject(body) ? body : {}
    if (typeof action !== "string" || (id !== undefined && typeof id !== "string"))
      return answer({ error: "The body must be { action, id? }" }, 400)
    const problem = await tab.act(action, id)
    return problem === undefined ? overview() : answer({ error: problem }, 409)
  }

  return async (request: Request): Promise<Response> => {
    // The router decodes escapes, and only the literal path is answered.
    const [, name] = /\/_hamur\/devtools\/api\/polar\/([a-z]+)$/.exec(new URL(request.url).pathname) ?? []
    const run = name === "overview" ? overview : name === "act" && fake ? () => act(request, fake) : undefined
    if (!run) return answer({ error: "No such devtools data route of @hamur/polar" }, 404)
    const method = name === "act" ? "POST" : "GET"
    if (request.method !== method)
      return answer({ error: `Devtools data route "polar/${name}" answers ${method}` }, 405, { allow: method })
    try {
      return await run()
    } catch (error) {
      return answer({ error: error instanceof Error ? error.message : String(error) }, 500)
    }
  }
}
