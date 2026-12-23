import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import { createDevtools, type TabCustomer, type TabOverview } from "./devtools.ts"
import { heardWebhooks, keepWebhook } from "./heard.ts"

const API = "http://a.test/shop/_hamur/devtools/api/polar"

let app: FakeApp
let answer: ReturnType<typeof createDevtools>
beforeEach(async () => {
  app = await fakeApp()
  answer = createDevtools({ server: "fake", database: () => app.db, heard: () => app.heard, fake: app.fake.tab })
})
afterEach(() => app.close())

async function overview(ask = answer): Promise<TabOverview> {
  const response = await ask(new Request(`${API}/overview`))
  expect(response.status).toBe(200)
  expect(response.headers.get("cache-control")).toBe("no-store")
  return (await response.json()) as TabOverview
}

const post = (body: unknown, headers: Record<string, string> = { "content-type": "application/json" }) =>
  answer(new Request(`${API}/act`, { method: "POST", headers, body: JSON.stringify(body) }))

async function act(action: string, id?: string): Promise<TabOverview> {
  const response = await post({ action, id })
  const text = await response.text()
  expect({ status: response.status, text }).toMatchObject({ status: 200 })
  return JSON.parse(text) as TabOverview
}

const only = ({ customers }: TabOverview): TabCustomer => {
  expect(customers).toHaveLength(1)
  return customers[0]!
}

describe("with the fake", () => {
  test("a customer is shown with what they hold, bought and can have done to them", async () => {
    await app.act("pay", "u1", "pro-monthly", { tax: 200 })
    await app.act("pay", "u1", "handbook")
    const shown = await overview()
    expect([shown.server, shown.acts, shown.held, shown.waiting]).toEqual(["fake", true, false, 0])
    const { id, access, granted, subscriptions, orders } = only(shown)
    expect([id, access?.toSorted(), granted?.toSorted()]).toEqual(["u1", ["handbook", "pro"], ["handbook", "pro"]])
    expect(subscriptions).toEqual([
      {
        id: expect.any(String),
        product: "pro-monthly",
        status: "active",
        periodEnd: expect.stringMatching(/^2027-02-10T10:00:00/),
        cancelled: false,
        actions: ["renew", "failPayment", "endPeriod", "revoke"],
      },
    ])
    expect(orders).toEqual([
      {
        id: expect.any(String),
        product: "handbook",
        amount: 1000,
        refunded: 0,
        currency: "usd",
        actions: ["refund", "refundAndRevoke"],
      },
      {
        id: expect.any(String),
        product: "pro-monthly",
        amount: 1200,
        refunded: 0,
        currency: "usd",
        actions: ["refund"],
      },
    ])
  })

  test("the payment of a subscription fails, is made after all and is made again", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const { id } = only(await overview()).subscriptions[0]!
    const failed = only(await act("failPayment", id))
    expect([failed.access, failed.subscriptions[0]!.status, failed.subscriptions[0]!.actions]).toEqual([
      [],
      "past_due",
      ["renew", "revoke"],
    ])
    expect(failed.orders).toHaveLength(1)
    const paid = only(await act("renew", id))
    expect([paid.access, paid.subscriptions[0]!.status, paid.orders.length]).toEqual([["pro"], "active", 2])
    const renewed = only(await act("renew", id))
    expect([renewed.subscriptions[0]!.periodEnd.slice(0, 10), renewed.orders.length]).toEqual(["2027-04-10", 3])
  })

  test("the period of a subscription ends, of one that was cancelled too, and one is revoked", async () => {
    for (const user of ["u1", "u2", "u3"]) await app.act("pay", user, "pro-monthly")
    await app.act("cancel", "u2")
    const customerOf = (shown: TabOverview, user: string) => shown.customers.find(({ id }) => id === user)!
    const before = await overview()
    expect(before.customers.map(({ id }) => id)).toEqual(["u3", "u2", "u1"])
    const cancelled = customerOf(before, "u2").subscriptions[0]!
    expect([cancelled.cancelled, cancelled.actions]).toEqual([true, ["endPeriod", "revoke"]])
    for (const [user, action] of [
      ["u1", "endPeriod"],
      ["u2", "endPeriod"],
      ["u3", "revoke"],
    ] as const) {
      const { access, subscriptions } = customerOf(
        await act(action, customerOf(before, user).subscriptions[0]!.id),
        user,
      )
      expect([user, access, subscriptions[0]!.status, subscriptions[0]!.actions]).toEqual([user, [], "canceled", []])
      expect(await app.benefits(user)).toEqual([])
    }
  })

  test("a refund leaves the benefit, and one that revokes takes it", async () => {
    await app.act("pay", "u1", "handbook")
    await app.act("pay", "u1", "handbook")
    const [newer, older] = only(await overview()).orders
    const refunded = only(await act("refund", newer!.id))
    expect([refunded.access, refunded.orders[0]]).toMatchObject([["handbook"], { refunded: 1000, actions: [] }])
    await act("refundAndRevoke", older!.id)
    expect(only(await overview()).access).toEqual(["handbook"])
    await app.act("pay", "u2", "handbook")
    const second = (await overview()).customers[0]!
    const { customers } = await act("refundAndRevoke", second.orders[0]!.id)
    expect(customers[0]).toMatchObject({ id: "u2", access: [], granted: [] })
  })

  test("webhooks are held back, and let go in turn or from the last to the first", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const { id } = only(await overview()).subscriptions[0]!
    expect(await act("hold")).toMatchObject({ held: true, waiting: 0 })
    const failed = await act("failPayment", id)
    expect(failed).toMatchObject({ held: true, waiting: 1 })
    expect(only(failed)).toMatchObject({ access: ["pro"], granted: [] })
    const paid = await act("renew", id)
    expect(paid.waiting).toBe(3)
    app.webhooks.length = 0
    const released = await act("releaseReversed")
    expect(released).toMatchObject({ held: false, waiting: 0 })
    expect(app.webhooks.map(({ body }) => (JSON.parse(body) as { type: string }).type)).toEqual([
      "customer.state_changed",
      "order.paid",
      "customer.state_changed",
    ])
    expect(released.webhooks[0]).toMatchObject({ type: "customer.state_changed", did: "dropped, the copy is as late" })
    expect(only(released).access).toEqual(["pro"])

    await act("hold")
    await act("failPayment", id)
    app.webhooks.length = 0
    expect(only(await act("release")).access).toEqual([])
    expect(app.webhooks).toHaveLength(1)
  })

  test("each webhook says what the app did with it, and is sent again as it was", async () => {
    await app.act("pay", "u1", "handbook")
    const { webhooks } = await overview()
    expect(webhooks.map(({ type, status, again }) => [type, status, again])).toEqual([
      ["customer.state_changed", 202, true],
      ["order.paid", 202, true],
      ["customer.state_changed", 202, true],
    ])
    expect(webhooks[0]!.did).toBe("stored")
    const before = app.webhooks.at(-1)!
    const repeated = await act("sendAgain", webhooks[0]!.id)
    expect(app.webhooks.at(-1)!.body).toBe(before.body)
    expect(app.webhooks.at(-1)!.headers["webhook-id"]).toBe(webhooks[0]!.id)
    expect(repeated.webhooks[0]).toMatchObject({ id: webhooks[0]!.id, did: "dropped, the copy is as late" })
  })

  test("a webhook the app fails on is shown as that, and waits", async () => {
    await app.act("pay", "u1", "handbook")
    await app.db.exec("alter table polar_customers rename to gone")
    await app.act("pay", "u1", "pro-monthly").catch(() => undefined)
    await app.db.exec("alter table gone rename to polar_customers")
    expect(app.heard[0]).toMatchObject({ status: 500, did: "failed, the log says why" })
    expect((await overview()).waiting).toBeGreaterThan(0)
  })

  test("the fake keeps the last 50 webhooks to send again", async () => {
    for (let at = 0; at < 20; at++) await app.act("pay", `u${at}`, "handbook")
    const { webhooks } = await overview()
    expect(webhooks.length).toBe(60)
    expect(webhooks.filter(({ again }) => again)).toHaveLength(50)
    expect(webhooks[59]!.again).toBe(false)
    const response = await post({ action: "sendAgain", id: webhooks[59]!.id })
    expect([response.status, await response.json()]).toEqual([409, { error: "The fake has this webhook no longer" }])
  })

  test("no email, token or secret is in an answer", async () => {
    await app.act("pay", "ada@shop.test", "pro-monthly")
    const { url } = await app
      .call("POST", "/v1/checkouts/", {
        body: { external_products: ["handbook"], external_customer_id: "u7" },
      })
      .then((answered) => (answered as { data: { url: string } }).data)
    await app.page("checkout", url.slice(url.lastIndexOf("/") + 1), { action: "pay", email: "grace@shop.test" })
    await app.act("pay", "u7", "pro-monthly")
    await app.call("POST", "/v1/customer-sessions/", {
      body: { external_customer_id: "u7", return_url: "https://shop.example/" },
    })
    await app.settle()
    const shown = await overview()
    expect(shown.customers.map(({ id }) => id)).toEqual(["u7", "a…@…"])
    for (const text of [JSON.stringify(shown), JSON.stringify(await overview(createReader()))]) {
      expect(text).toContain("pro-monthly")
      expect(text).not.toMatch(/shop\.test|buyer\.test|polar_cst_|polar_c_|whsec_|secret|token/i)
    }
  })
})

const createReader = () => createDevtools({ server: "fake", database: () => app.db, heard: () => app.heard })

describe("without the fake", () => {
  test("the tab shows the app's copy, the latest first, and offers nothing to do", async () => {
    await app.act("pay", "u1", "handbook")
    app.state.now += 60_000
    await app.act("pay", "u2", "pro-monthly")
    const shown = await overview(createReader())
    expect([shown.acts, shown.held, shown.waiting]).toEqual([false, false, 0])
    expect(shown.customers).toEqual([
      {
        key: expect.any(String),
        id: "u2",
        access: ["pro"],
        subscriptions: [
          {
            id: expect.any(String),
            product: "pro-monthly",
            status: "active",
            periodEnd: expect.stringMatching(/^2027-02-10T10:01:00/),
            cancelled: false,
            actions: [],
          },
        ],
        orders: [],
      },
      { key: expect.any(String), id: "u1", access: ["handbook"], subscriptions: [], orders: [] },
    ])
    expect(shown.webhooks.some(({ again }) => again)).toBe(false)
  })

  test("it has no route that changes anything", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const { id } = only(await overview()).subscriptions[0]!
    const init = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "revoke", id }),
    }
    for (const path of ["act", "overview"])
      expect((await createReader()(new Request(`${API}/${path}`, init))).status).toBe(path === "act" ? 404 : 405)
    expect(await app.benefits()).toEqual(["pro"])
  })
})

describe("the routes", () => {
  test("take JSON alone, the one method and the literal path", async () => {
    expect((await post({ action: "hold" }, {})).status).toBe(415)
    expect((await post({ action: "hold" }, { "content-type": "text/plain" })).status).toBe(415)
    for (const body of [{}, { action: 1 }, { action: "hold", id: 1 }, null]) expect((await post(body)).status).toBe(400)
    expect((await answer(new Request(`${API}/act`))).status).toBe(405)
    expect((await answer(new Request(`${API}/nothing`))).status).toBe(404)
    expect((await answer(new Request("http://a.test/_hamur/devtool%73/api/polar/overview"))).status).toBe(404)
    expect((await overview()).held).toBe(false)
  })

  test("an action that the subscription, the order or the name does not allow changes nothing", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const { subscriptions, orders } = only(await overview())
    for (const body of [
      { action: "refundAndRevoke", id: orders[0]!.id },
      { action: "revoke", id: orders[0]!.id },
      { action: "refund", id: subscriptions[0]!.id },
      { action: "revoke", id: "nobody" },
      { action: "revoke" },
      { action: "toString", id: subscriptions[0]!.id },
    ]) {
      const response = await post(body)
      expect([response.status, await response.json()]).toEqual([
        409,
        { error: "This cannot be done now: read the tab again" },
      ])
    }
    expect(await app.benefits()).toEqual(["pro"])
  })
})

test("the process keeps the last 50 webhooks, the newest first", () => {
  for (let at = 0; at < 60; at++)
    keepWebhook({ id: `w${at}`, type: "order.paid", at: "2027-01-10T10:00:00.000Z", status: 202, did: "stored" })
  expect(heardWebhooks()).toHaveLength(50)
  expect([heardWebhooks()[0]!.id, heardWebhooks()[49]!.id]).toEqual(["w59", "w10"])
})
