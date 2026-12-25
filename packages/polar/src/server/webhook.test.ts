import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, spyOn, test } from "bun:test"
import {
  customerState,
  PERSON,
  signedWebhook,
  stateChanged,
  subscriptionRow,
  WEBHOOK_SECRET,
} from "../../../../tests/utils/polar.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { tablesOf } from "../../test/databases.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import type { Database } from "../../../db/src/types.ts"
import { setEnvValues } from "../../../hamur/src/runtime/env.ts"
import { createLogger } from "../../../hamur/src/log/logger.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { claimCheckout, readCheckout, recordCheckout } from "./checkouts.ts"
import { readCopy } from "./copy.ts"
import { createEvents } from "./events.ts"
import type { HeardWebhook } from "./heard.ts"
import { createOrders } from "./orders.ts"
import { readState } from "./read-state.ts"
import { createProducts, type ProductsOptions } from "./products.ts"
import { callPolar, type PolarDeps } from "./request.ts"
import { createWebhook, type WebhookOptions } from "./webhook.ts"

const NOW = Date.parse("2027-01-10T10:00:00Z")
const at = (second: number) => new Date(NOW + second * 1000)

let db: Database
let now = NOW
/** Polar's answers to the reads of a state, and the addresses asked. */
let answers: Response[] = []
let asked: string[] = []
let logged: string[] = []
const spies: Array<ReturnType<typeof spyOn>> = []

/** The milliseconds each request to Polar takes, on a clock that only they move. */
let took = 0
let clock = 0

const deps: PolarDeps = {
  now: () => clock,
  timeout: () => new AbortController().signal,
  sleep: async () => {},
  async fetch(url) {
    asked.push(url)
    clock += took
    return answers.shift()!
  },
}

const ACCESS = { server: "sandbox", accessToken: { "~env": "POLAR_ACCESS_TOKEN" } } as const

const shared = {
  server: "sandbox",
  names: { products: { handbook: { benefits: ["handbook"] } }, meters: [] },
  database: () => db,
  call: (method, path, options) => callPolar(ACCESS, method, path, options, deps),
  now: () => now,
} satisfies ProductsOptions

const products = createProducts(shared)
/** What the app was told, each a line. */
const told: string[] = []
const events = createEvents({
  ...shared,
  settle: 0,
  emit: async (name, payload) => void told.push(`${name} ${JSON.stringify(payload)}`),
  later: (work) => work(),
  log: () => createLogger({ sink: false }),
})
const orders = createOrders({
  ...shared,
  externalIdOf: products.externalIdOf,
  events,
  settle: 0,
  log: () => createLogger({ sink: false }),
})

const webhook = (options: Partial<WebhookOptions> = {}) => {
  const answer = createWebhook({
    server: "sandbox",
    secret: () => WEBHOOK_SECRET,
    database: () => db,
    read: (id) => readState(ACCESS, id, deps),
    store: events.store,
    products,
    orders,
    now: () => now,
    ...options,
  })
  return (init: RequestInit) => answer(createEvent(new Request("http://a.test/_hamur/polar/webhook", init)))
}

const send = async (payload: unknown, answer = webhook()) => (await answer(await signedWebhook(payload, now))).status
const benefits = async (id = "u1") => (await readCopy(db, "sandbox", id)).state?.benefits.map(({ benefit }) => benefit)
const rows = () => db.sql`select * from polar_customers`
const warnings = (code: string) => logged.filter((line) => line.includes(code))
const paid = (second: number, ...names: string[]) => stateChanged(at(second), customerState("u1", { benefits: names }))
const answer = (status: number, body: unknown, second: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "polar-version": "2027-01", date: at(second).toUTCString() },
  })

beforeAll(async () => {
  db = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  await db.exec(await tablesOf("sqlite"))
})
afterAll(() => db.close())
beforeEach(async () => {
  await db.run`delete from polar_customers`
  await db.run`delete from polar_events`
  told.length = 0
  now = NOW
  took = 0
  answers = []
  asked = []
  logged = []
  setEnvValues({ POLAR_ACCESS_TOKEN: "polar_oat_s3cret" })
  for (const method of ["log", "info", "warn", "error", "debug"] as const)
    spies.push(spyOn(console, method).mockImplementation((...line: unknown[]) => void logged.push(line.join(" "))))
})
afterEach(() => {
  for (const spy of spies.splice(0)) spy.mockRestore()
  setEnvValues({})
})

describe("a customer's state", () => {
  test("is stored before the 202, whichever way the webhooks come", async () => {
    const first = paid(1, "pro")
    const second = paid(2, "pro", "handbook")
    const revoked = paid(3)
    for (const order of [
      [first, second, revoked],
      [revoked, second, first],
      [first, first, revoked, second, revoked],
    ]) {
      await db.run`delete from polar_customers`
      for (const payload of order) expect(await send(payload)).toBe(202)
      expect(await benefits()).toEqual([])
    }
    await db.run`delete from polar_customers`
    const answered = webhook()
    expect(await Promise.all([second, first, second].map((payload) => send(payload, answered)))).toEqual([
      202, 202, 202,
    ])
    expect(await benefits()).toEqual(["pro", "handbook"])
  })

  test("is empty once the customer is deleted, and an older state does not bring it back", async () => {
    await send(paid(1, "pro"))
    const gone = { ...stateChanged(at(5), { external_id: "u1", ...PERSON }), type: "customer.deleted" }
    expect(await send(gone)).toBe(202)
    expect(await benefits()).toEqual([])
    expect(await send(paid(4, "pro"))).toBe(202)
    expect(await benefits()).toEqual([])
  })

  test("is not emptied by the last word about a deleted customer whose external ID it has now", async () => {
    const DELETED = { deleted_at: "2027-01-10T10:00:01.123456Z" }
    const former = { ...customerState("u1", DELETED), id: "5c0e6f7a-0000-4000-8000-00000000000f" }
    await send(paid(2, "pro"))
    expect(await send(stateChanged(at(3), former))).toBe(202)
    expect(await send({ ...stateChanged(at(4), former), type: "customer.deleted" })).toBe(202)
    expect(await benefits()).toEqual(["pro"])
    expect(await send(stateChanged(at(5), customerState("u1", DELETED)))).toBe(202)
    expect(await benefits()).toEqual([])
  })

  const DELETED = { deleted_at: "2027-01-10T10:00:05.123456Z" }
  const deleted = (second: number, version?: string) => ({
    ...stateChanged(at(second), customerState(null, DELETED), version),
    type: "customer.deleted",
  })

  test("is empty once Polar deletes the customer, also by a webhook without an external ID", async () => {
    const changed = stateChanged(at(5), customerState(null, DELETED))
    for (const gone of [deleted(5), changed]) {
      await db.run`delete from polar_customers`
      await send(paid(1, "pro"))
      expect(await send(gone)).toBe(202)
      expect(await benefits(), gone.type).toEqual([])
      expect(await send(paid(4, "pro"))).toBe(202)
      expect(await benefits(), gone.type).toEqual([])
      expect(await rows()).toHaveLength(1)
    }
    await send(paid(6, "pro"))
    expect(await send(deleted(5))).toBe(202)
    expect(await benefits()).toEqual(["pro"])
  })

  test("is found by the ID that a read of the state stored, and of another version asks Polar again", async () => {
    answers = [answer(200, customerState("u1", { benefits: ["pro"] }), 1)]
    await send(stateChanged(at(1), customerState("u1"), "2026-10"))
    answers = [answer(404, { error: "ResourceNotFound", detail: "Not found" }, 6)]
    expect(await send(deleted(5, "2026-10"))).toBe(202)
    expect(asked).toHaveLength(2)
    expect(await benefits()).toEqual([])
  })

  test("of a deleted customer without a row is not stored", async () => {
    expect(await send(deleted(5))).toBe(202)
    expect(await rows()).toEqual([])
  })

  test("of a guest is not stored", async () => {
    expect(await send(stateChanged(at(1), customerState(null, { benefits: ["pro"] })))).toBe(202)
    expect(await send(stateChanged(at(1), customerState(null), "2026-10"))).toBe(202)
    expect(await rows()).toEqual([])
    expect(asked).toEqual([])
  })

  test("leaves no name, email or address in a column or a log line", async () => {
    await send(stateChanged(at(1), customerState("u1", { benefits: ["pro"], subscriptions: [subscriptionRow()] })))
    const kept = JSON.stringify(await rows())
    for (const value of [...Object.values(PERSON), "GB", "ada.png"]) {
      expect(kept).not.toContain(value)
      expect(logged.join("\n")).not.toContain(value)
    }
    expect(logged.join("\n")).not.toContain("whsec_")
  })

  test("that cannot be read or stored is an error, so Polar sends it again", async () => {
    await send(paid(1, "pro"))
    const { granted_benefits: _, ...unreadable } = customerState("u1")
    await expect(send(stateChanged(at(2), unreadable))).rejects.toThrow(
      "Polar sent a customer.state_changed webhook that cannot be read",
    )
    await expect(send(stateChanged("soon", customerState("u1")))).rejects.toThrow("cannot be read")
    expect(await benefits()).toEqual(["pro"])

    const broken = webhook({ store: () => Promise.reject(new Error("the database is down")) })
    await expect(send(paid(2), broken)).rejects.toThrow("the database is down")
  })
})

describe("a read of the state while a customer changes", () => {
  // Polar reads the state at 1.4 s, the change is at 1.7 s, and the answer is dated 2 s.
  const readEarly = async (...names: string[]) => {
    took = 600
    answers = [answer(200, customerState("u1", { benefits: names }), 2)]
    return readState(ACCESS, "u1", deps)
  }

  test.each([
    ["grant", [], ["pro"]],
    ["revocation", ["pro"], []],
  ] as Array<[string, string[], string[]]>)(
    "does not hide a %s, whichever is stored first",
    async (_, before, after) => {
      for (const readFirst of [true, false]) {
        await db.run`delete from polar_customers`
        const early = await readEarly(...before)
        expect(early.asOf).toEqual(at(1.4))
        if (readFirst) expect(await events.store("u1", early)).toBe(true)
        expect(await send(paid(1.7, ...after))).toBe(202)
        if (!readFirst) expect(await events.store("u1", early)).toBe(false)
        expect(await benefits()).toEqual(after)
      }
    },
  )
})

describe("a product", () => {
  const handbook = (amount: number) => ({
    id: "0b7e5a5e-0000-4000-8000-000000000002",
    external_id: "handbook",
    name: "The handbook",
    description: null,
    recurring_interval: null,
    trial_interval: null,
    trial_interval_count: null,
    is_archived: false,
    is_current: true,
    prices: [{ amount_type: "fixed", price_amount: amount, price_currency: "usd", is_archived: false }],
  })
  const changed = (second: number, amount: number, type = "product.updated", version?: string) => ({
    ...stateChanged(at(second), handbook(amount), version),
    type,
  })
  const amount = async () => (await products.getProducts())[0]?.price?.amount
  beforeEach(async () => {
    await db.run`delete from polar_products`
  })

  test("is stored when it is made and when it changes, whichever way the webhooks come", async () => {
    expect(await send(changed(1, 1000, "product.created"))).toBe(202)
    expect(await amount()).toBe(1000)
    expect(await send(changed(3, 3000))).toBe(202)
    expect(await send(changed(2, 2000))).toBe(202)
    expect(await amount()).toBe(3000)
    expect(asked).toEqual([])
  })

  test("of another API version is read from Polar", async () => {
    answers = [answer(200, handbook(4000), 2)]
    expect(await send(changed(1, 1000, "product.updated", "2026-10"))).toBe(202)
    expect(asked).toEqual(["https://sandbox-api.polar.sh/v1/products/0b7e5a5e-0000-4000-8000-000000000002"])
    expect(await amount()).toBe(4000)
    expect(warnings("HAMUR_W7220")[0]).toContain("the product was read from Polar instead")
  })

  test("that cannot be read is an error, so Polar sends it again", async () => {
    await expect(send({ ...changed(1, 1000), data: { id: "p1" } })).rejects.toThrow(
      "Polar sent a product.updated webhook that cannot be read",
    )
  })
})

describe("an order", () => {
  const PRODUCT = "0b7e5a5e-0000-4000-8000-000000000002"
  const handbook = {
    id: PRODUCT,
    external_id: "handbook",
    name: "The handbook",
    is_archived: false,
    is_current: true,
    prices: [],
  }
  const orderBody = (fields: Record<string, unknown> = {}) => ({
    id: "a7000000-0000-4000-8000-000000000001",
    created_at: at(1).toISOString(),
    status: "paid",
    paid: true,
    total_amount: 1200,
    tax_amount: 200,
    refunded_amount: 0,
    refunded_tax_amount: 0,
    currency: "usd",
    billing_reason: "purchase",
    product_id: PRODUCT,
    subscription_id: null,
    checkout_id: null,
    customer: customerState("u1"),
    ...fields,
  })
  const order = (type: string, second: number, fields?: Record<string, unknown>, version?: string) => ({
    ...stateChanged(at(second), orderBody(fields), version),
    type,
  })
  beforeEach(async () => {
    await db.run`delete from polar_products`
    await products.store(handbook, at(0))
  })

  test("marks its checkout as paid at the time it was made, until all of it is given back", async () => {
    const key = { server: "sandbox", customer: "u1", product: "handbook" } as const
    const until = at(0)
    await claimCheckout(db, key, undefined, { to: "/account", back: "/pricing", until })
    await recordCheckout(db, key, until, { id: "checkout-1", url: "https://polar.test/c", expiresAt: at(60) })
    const own = { checkout_id: "checkout-1", created_at: at(2).toISOString() }
    expect(await send(order("order.paid", 1))).toBe(202)
    expect(await send(order("order.paid", 1, { checkout_id: "another" }))).toBe(202)
    for (const id of ["u2", null]) {
      expect(await send(order("order.paid", 1, { ...own, customer: customerState(id) }))).toBe(202)
      expect((await readCheckout(db, key))?.paidAt, String(id)).toBeUndefined()
    }
    expect(await send(order("order.paid", 2, own))).toBe(202)
    expect(await send(order("order.refunded", 3, { ...own, status: "partially_refunded", refunded_amount: 1 }))).toBe(
      202,
    )
    expect((await readCheckout(db, key))?.paidAt).toEqual(at(2))
    expect(await send(order("order.refunded", 4, { ...own, status: "refunded", refunded_amount: 1000 }))).toBe(202)
    expect(await send(order("order.paid", 2, own))).toBe(202)
    expect(await readCheckout(db, key)).toMatchObject({ paidAt: undefined, url: undefined, expiresAt: new Date(0) })
    expect(asked).toEqual([])
    expect(logged.join("\n")).not.toContain("checkout-1")
  })

  const PAID = {
    customer: "u1",
    order: "a7000000-0000-4000-8000-000000000001",
    product: "handbook",
    currency: "usd",
    duplicateOf: null,
    quantity: null,
    amount: 1200,
    tax: 200,
    reason: "purchase",
    subscription: null,
    paidAt: at(2).toISOString(),
  }

  test("is told once it is paid, however often Polar says so", async () => {
    expect(await send(order("order.created", 1))).toBe(202)
    expect(await send(order("order.paid", 1, { paid: false, status: "pending" }))).toBe(202)
    expect(told).toEqual([])
    for (const second of [2, 2, 9]) expect(await send(order("order.paid", second))).toBe(202)
    expect(told).toEqual([`polar.order.paid ${JSON.stringify(PAID)}`])
  })

  test("of a guest has no customer, and one for a product the config does not list is not told", async () => {
    await send(order("order.paid", 2, { customer: customerState(null) }))
    expect(told).toEqual([`polar.order.paid ${JSON.stringify({ ...PAID, customer: null })}`])
    const id = "0b7e5a5e-0000-4000-8000-000000000009"
    await products.store({ ...handbook, id, external_id: "of-another-app" }, at(0))
    await send(order("order.paid", 3, { id: "a7000000-0000-4000-8000-000000000002", product_id: id }))
    await send(order("order.paid", 3, { id: "a7000000-0000-4000-8000-000000000003", product_id: null }))
    expect(told).toHaveLength(1)
    expect(asked).toEqual([])
  })

  test("of a deleted customer is not told as that of a new one with the same ID", async () => {
    const former = { ...customerState("u1"), id: "5c0e6f7a-0000-4000-8000-00000000000f" }
    await send(paid(1, "handbook"))
    told.length = 0
    const { id: _, ...known } = customerState("u1")
    answers = [answer(200, { ...known, id: "5c0e6f7a-0000-4000-8000-000000000001" }, 3)]
    await send(order("order.paid", 2, { customer: former }))
    expect(asked).toEqual(["https://sandbox-api.polar.sh/v1/customers/external/u1"])
    const second = { id: "a7000000-0000-4000-8000-000000000002" }
    await send(order("order.paid", 2, { ...second, customer: { ...former, deleted_at: "2027-01-10T10:00:01Z" } }))
    answers = [answer(200, former, 3)]
    await send(order("order.paid", 2, { id: "a7000000-0000-4000-8000-000000000003", customer: former }))
    expect(told.map((line) => JSON.parse(line.slice("polar.order.paid ".length)).customer)).toEqual([null, null, "u1"])
  })

  test("is told of each time the sum that was given back grows, with its tax", async () => {
    const back = (second: number, sum: number, tax: number, status = "partially_refunded") =>
      order("order.refunded", second, { status, refunded_amount: sum, refunded_tax_amount: tax })
    for (const payload of [back(3, 400, 80), back(3, 400, 80), back(8, 400, 80), back(9, 1000, 200, "refunded")])
      expect(await send(payload)).toBe(202)
    const told400 = {
      customer: "u1",
      order: PAID.order,
      product: "handbook",
      currency: "usd",
      refunded: 480,
      full: false,
    }
    expect(told).toEqual([
      `polar.order.refunded ${JSON.stringify(told400)}`,
      `polar.order.refunded ${JSON.stringify({ ...told400, refunded: 1200, full: true })}`,
    ])
  })

  test("of another API version is read from Polar, and one Polar does not have is not told", async () => {
    answers = [answer(200, orderBody({ total_amount: 1500 }), 2)]
    expect(await send(order("order.paid", 2, {}, "2026-10"))).toBe(202)
    expect(asked).toEqual([`https://sandbox-api.polar.sh/v1/orders/${PAID.order}`])
    expect(told).toEqual([`polar.order.paid ${JSON.stringify({ ...PAID, amount: 1500 })}`])
    expect(warnings("HAMUR_W7220")[0]).toContain("the order was read from Polar instead")
    answers = [answer(404, { error: "ResourceNotFound", detail: "Not found" }, 6)]
    expect(await send(order("order.paid", 2, { id: "a7000000-0000-4000-8000-000000000002" }, "2026-10"))).toBe(202)
    expect(told).toHaveLength(1)
  })

  test("that cannot be read is an error, so Polar sends it again", async () => {
    await expect(send(order("order.paid", 2, { total_amount: undefined }))).rejects.toThrow(
      "Polar sent a order.paid webhook that cannot be read",
    )
    expect(told).toEqual([])
  })
})

describe("a payload of another API version", () => {
  const old = (second: number) =>
    stateChanged(at(second), { ...customerState("u1"), granted_benefits: [{ id: "grant-1" }] }, "2026-10")

  test("makes one read of the state, which is what is stored, and a warning", async () => {
    answers = [answer(200, customerState("u1", { benefits: ["pro"] }), 7)]
    expect(await send(old(6))).toBe(202)
    expect(asked).toEqual(["https://sandbox-api.polar.sh/v1/customers/external/u1/state"])
    expect(await readCopy(db, "sandbox", "u1")).toMatchObject({ asOf: at(7) })
    expect(await benefits()).toEqual(["pro"])
    expect(warnings("HAMUR_W7220")).toHaveLength(1)
    expect(warnings("HAMUR_W7220")[0]).toContain(
      "the webhook endpoint sends API version 2026-10 and @hamur/polar reads 2027-01; the customer was read from Polar instead",
    )
  })

  test("is no older than its webhook, however long Polar takes, so a slow read does not lose to a quick one", async () => {
    answers = [answer(200, customerState("u1", { benefits: ["pro"] }), 5)]
    await send(old(5))
    took = 3_000
    answers = [answer(200, customerState("u1"), 7)]
    expect(await send(old(6))).toBe(202)
    expect(await readCopy(db, "sandbox", "u1")).toMatchObject({ asOf: at(6) })
    expect(await benefits()).toEqual([])
  })

  test("empties the copy when Polar does not know the customer, and leaves it when Polar cannot say", async () => {
    await send(paid(1, "pro"))
    answers = [answer(403, { error: "HostedPortalUnavailable", detail: "off" }, 6)]
    await expect(send(old(2))).rejects.toThrow("Polar refused GET /v1/customers/external/<id>/state (403")
    answers = [new Response("Not Found", { status: 404, headers: { date: at(6).toUTCString() } })]
    await expect(send(old(2))).rejects.toThrow("Polar no longer answers API version 2027-01")
    answers = [answer(200, { items: [] }, 6)]
    await expect(send(old(2))).rejects.toThrow("Service Unavailable")
    answers = [new Response(JSON.stringify(customerState("u1")), { headers: { "polar-version": "2027-01" } })]
    await expect(send(old(2))).rejects.toThrow("Service Unavailable")
    expect(await benefits()).toEqual(["pro"])
    answers = [answer(404, { error: "ResourceNotFound", detail: "Not found" }, 6)]
    expect(await send(old(2))).toBe(202)
    expect(await benefits()).toEqual([])
  })
})

describe("the answer", () => {
  test("is 202 to every other webhook, which changes nothing", async () => {
    for (const payload of [{ type: "order.created", data: customerState("u1") }, { type: 1 }, [], "null", "{", ""])
      expect(await send(payload)).toBe(202)
    expect(await rows()).toEqual([])
  })

  test("is 403 to what no secret signed, with one warning a minute", async () => {
    const heard: HeardWebhook[] = []
    const answered = webhook({ heard: (answer) => void heard.push(answer) })
    const forged = await signedWebhook(paid(1, "pro"), now)
    forged.body = String(forged.body).replace("pro", "all")
    expect((await answered(forged)).status).toBe(403)
    now += 59_000
    expect((await answered({ method: "POST" })).status).toBe(403)
    expect(warnings("HAMUR_W7219")).toHaveLength(1)
    expect(warnings("HAMUR_W7219")[0]).toContain("refused a webhook: no secret of polar.webhookSecret signed it")
    now += 353_000
    expect((await answered(forged)).status).toBe(403)
    expect(warnings("HAMUR_W7219")).toHaveLength(2)
    expect(warnings("HAMUR_W7219")[1]).toContain("refused a webhook: it is 412 s old")
    expect(heard.map(({ type, status, did }) => [type, status, did])).toEqual([
      ["unknown", 403, "refused: no secret of polar.webhookSecret signed it"],
      ["unknown", 403, expect.stringContaining("refused: ")],
      ["unknown", 403, "refused: it is 412 s old"],
    ])
    expect(await rows()).toEqual([])
  })

  test("refuses missing headers and old or future timestamps before consuming the body", async () => {
    for (const seconds of [0, -301, 301]) {
      const init = await signedWebhook(paid(1, "pro"), now + seconds * 1000)
      const request = new Request("http://a.test/", init)
      if (!seconds) request.headers.delete("webhook-signature")
      const answer = createWebhook({
        server: "sandbox",
        secret: () => WEBHOOK_SECRET,
        database: () => db,
        read: (id) => readState(ACCESS, id, deps),
        store: events.store,
        products,
        orders,
        now: () => now,
      })
      expect((await answer(createEvent(request))).status).toBe(403)
      expect(request.bodyUsed).toBe(false)
    }
  })

  test("is 413 to a body over 8 MB, and 202 to one of 8 MB", async () => {
    const payload = JSON.stringify({ type: "order.created", data: "" })
    const filled = (size: number) => payload.replace('""', `"${"x".repeat(size - payload.length)}"`)
    expect(await send(filled(8 * 1024 * 1024))).toBe(202)
    const large = send(filled(8 * 1024 * 1024 + 1))
    await expect(large).rejects.toMatchObject({ status: 413 })
  })

  test("is 503 without a secret, with one error a minute", async () => {
    const answered = webhook({
      secret: () => {
        throw new Error("polar.webhookSecret reads POLAR_WEBHOOK_SECRET, which is not set")
      },
    })
    expect([await send(paid(1), answered), await send(paid(1), answered)]).toEqual([503, 503])
    expect(logged.filter((line) => line.includes("which is not set"))).toHaveLength(1)
  })
})

test("the ID of a customer is escaped in the address, and one that would name another address is refused", async () => {
  const read = (id: string) => readState({ server: "sandbox", accessToken: { "~env": "POLAR_ACCESS_TOKEN" } }, id, deps)
  answers = [answer(200, customerState("shop:4/2?x"), 1)]
  await read("shop:4/2?x")
  expect(asked).toEqual(["https://sandbox-api.polar.sh/v1/customers/external/shop%3A4%2F2%3Fx/state"])
  for (const id of [".", ".."])
    await expect(read(id)).rejects.toThrow("the ID of a customer must be an ID that can stand")
  expect(asked).toHaveLength(1)
})
