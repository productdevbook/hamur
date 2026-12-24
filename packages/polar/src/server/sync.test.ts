import { afterEach, beforeEach, expect, test } from "bun:test"
import { onEachDatabase } from "../../test/databases.ts"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import { createError } from "../../../hamur/src/server/index.ts"
import { setEnvValues } from "../../../hamur/src/runtime/env.ts"
import { readState } from "./read-state.ts"
import type { PolarDeps } from "./request.ts"
import { emptyState } from "./state.ts"

const DAY = 24 * 60
const MONTH_END = Date.parse("2027-02-10T10:00:00Z")

onEachDatabase("hamur_polar_sync", (db) => {
  let app: FakeApp

  beforeEach(async () => {
    for (const table of ["customers", "products", "checkouts", "events", "sync"])
      await db().exec(`delete from polar_${table}`)
    app = await fakeApp({ db: db() })
    await app.sync(0)
    app.synced.length = 0
  })
  afterEach(() => app.close())

  /** Does at Polar what no webhook tells of. */
  async function unheard(work: () => Promise<unknown>): Promise<void> {
    await app.act("holdWebhooks")
    await work()
    await app.act("releaseWebhooks", { drop: true })
    await app.settle()
  }

  const act = async (...step: [string, ...unknown[]]) => {
    await app.act(...step)
    await app.settle()
  }

  /** Runs the task each `step` minutes for `minutes`. */
  async function runFor(minutes: number, step = 5): Promise<void> {
    for (let left = minutes; left > 0; left -= step) await app.sync(step)
  }

  const lines = () =>
    app.told.map(({ name, payload }) => {
      const { customer, benefit, product, reason } = payload as Record<string, unknown>
      return [name.slice("polar.".length), customer, benefit ?? product, reason]
        .filter((part) => part != null)
        .join(" ")
    })
  const warnings = () => app.logs.filter(({ msg }) => msg.includes("HAMUR_W7221")).map(({ msg }) => msg)

  /** Opens a checkout for u1 and pays it on its page. */
  async function buy(product: string): Promise<void> {
    await app.checkout.startCheckout(app.visit("u1"), product as never)
    const row = await db().first<{
      checkout_id: string
    }>`select checkout_id from polar_checkouts where product = ${product}`
    await app.page("checkout", row!.checkout_id, { action: "pay", email: "u1@buyer.test" })
  }

  test("a renewal is seen and told within about an hour of the end of the period", async () => {
    await act("pay", "u1", "pro-monthly")
    app.state.now = MONTH_END - DAY * 60_000
    await app.sync(0)
    app.state.now = MONTH_END
    await unheard(() => app.act("renew", "u1"))
    await runFor(65)
    expect((await app.copy())!.subscriptions[0]!.periodEnd).toStartWith("2027-03-10T10:00:00")
    expect(lines()).toEqual([
      "order.paid u1 pro-monthly subscription_create",
      "access.granted u1 pro",
      "order.paid u1 pro-monthly subscription_cycle",
    ])
  })

  test("the end of a cancelled subscription is seen within about an hour", async () => {
    await act("pay", "u1", "pro-monthly")
    await act("cancel", "u1")
    app.state.now = MONTH_END - DAY * 60_000
    await app.sync(0)
    app.state.now = MONTH_END
    await unheard(() => app.act("renew", "u1"))
    expect(await app.benefits()).toEqual(["pro"])
    await runFor(65)
    expect(await app.benefits()).toEqual([])
    expect(lines().at(-1)).toBe("access.revoked u1 pro")
  })

  test("a subscription that is revoked at once is seen within a day", async () => {
    await act("pay", "u1", "pro-monthly")
    await unheard(() => app.act("cancel", "u1", { now: true }))
    await runFor(23 * 60, 60)
    expect(await app.benefits()).toEqual(["pro"])
    await runFor(65)
    expect(await app.benefits()).toEqual([])
  })

  test("a renewal that failed and is paid 20 days later opens again within a day", async () => {
    await act("pay", "u1", "pro-monthly")
    app.state.now = MONTH_END
    await act("failPayment", "u1")
    expect(await app.benefits()).toEqual([])
    await runFor(20 * DAY, DAY / 2)
    await unheard(() => app.act("renew", "u1"))
    await runFor(DAY, 60)
    expect(await app.benefits()).toEqual(["pro"])
    expect(lines().at(-1)).toBe("access.granted u1 pro")
  })

  test("a buyer who closed the browser gets in within about 20 minutes, also when the checkout is known as paid", async () => {
    for (const isKnown of [false, true]) {
      await unheard(() => buy(isKnown ? "handbook" : "pro-monthly"))
      if (isKnown)
        await db().run`update polar_checkouts set paid_at = ${new Date(app.state.now)} where product = ${"handbook"}`
      await runFor(10)
      app.synced.length = 0
      await runFor(10)
      expect(await app.benefits()).toEqual(isKnown ? ["handbook", "pro"] : ["pro"])
      await runFor(15)
      if (!isKnown) expect(app.synced).toEqual(["GET state u1"])
      await runFor(60)
    }
    expect(lines().filter((line) => line.startsWith("order.paid"))).toEqual([
      "order.paid u1 pro-monthly subscription_create",
      "order.paid u1 handbook purchase",
    ])
    expect(warnings()).toEqual([])
  })

  test("a paid order no webhook told of is told once, within an hour, and its buyer is read", async () => {
    await unheard(async () => {
      await app.act("pay", "u1", "handbook")
      await app.act("refund", "u1", "handbook", { amount: 300 })
      await app.act("pay", "u2", "pro-monthly")
    })
    await runFor(60)
    await runFor(2 * DAY, 60)
    expect(lines().toSorted()).toEqual([
      "access.granted u1 handbook",
      "access.granted u2 pro",
      "order.paid u1 handbook purchase",
      "order.paid u2 pro-monthly subscription_create",
      "order.refunded u1 handbook",
    ])
  })

  test("with no settlement delay the buyer is due even when the fake dates the order ahead of the app", async () => {
    app.state.now += 60 * 60_000 // The hourly orders scan is due.
    const order = await orderOfUnheard(() => app.act("pay", "u1", "pro-monthly"))
    app.state.now += 1
    expect(Date.parse(order.createdAt)).toBeGreaterThan(app.state.now)
    expect(await app.benefits()).toBeUndefined()
    await app.sync(0)
    expect(await app.benefits()).toEqual(["pro"])
  })

  test("orders from before the first run are not told", async () => {
    await db().run`delete from polar_sync`
    await unheard(() => app.act("pay", "u1", "handbook"))
    await app.sync(DAY)
    await runFor(DAY, 60)
    expect(lines()).toEqual([])
  })

  test("more orders than one run reads are all told once, over several runs", async () => {
    await unheard(() => app.act("pay", "u1", "handbook"))
    const data = await Bun.file(app.file).json()
    const [first] = data.orders
    for (let index = 1; index <= 1_050; index++)
      data.orders.push({
        ...first,
        id: crypto.randomUUID(),
        createdAt: new Date(Date.parse(first.createdAt) + index * 1_000).toISOString(),
      })
    await Bun.write(app.file, JSON.stringify(data))
    app.state.now += 60 * 60_000
    await app.sync(0)
    const paid = () => app.told.filter(({ name }) => name === "polar.order.paid")
    expect(paid()).toHaveLength(1_000)
    await app.sync()
    expect(paid()).toHaveLength(1_051)
    expect(app.synced.filter((call) => call === "GET /v1/orders/")).toHaveLength(11)
  }, 60_000)

  /** Rows of customers Polar does not know, each due a second after the one before. */
  async function due(count: number): Promise<void> {
    for (let index = 0; index < count; index++)
      await db()
        .run`insert into polar_customers (server, id, check_at) values ('fake', ${`c${String(index).padStart(3, "0")}`}, ${new Date(app.state.now - 1_000_000 + index * 1_000)})`
  }
  const statesRead = () =>
    app.synced.filter((call) => call.startsWith("GET state ")).map((call) => call.slice("GET state ".length))

  test("a run reads at most 100 states, those due the longest, and a customer who never had one", async () => {
    await due(130)
    await app.sync()
    expect(statesRead()).toEqual(Array.from({ length: 100 }, (_, index) => `c${String(index).padStart(3, "0")}`))
    await app.sync()
    expect(new Set(statesRead()).size).toBe(130)
    await app.sync()
    expect(statesRead()).toHaveLength(130)
  })

  test("two runs at once read a customer once", async () => {
    await due(40)
    app.state.now += 5 * 60_000
    await Promise.all([app.sync(0), app.sync(0), app.sync(0)])
    expect(statesRead().toSorted()).toEqual(
      Array.from({ length: 40 }, (_, index) => `c${String(index).padStart(3, "0")}`),
    )
  })

  test("a customer who is about to be deleted, and an ID no address can hold, are not read", async () => {
    await due(3)
    await db().run`update polar_customers set delete_at = ${new Date(app.state.now)} where id = ${"c000"}`
    await db().run`update polar_customers set id = ${".."} where id = ${"c001"}`
    await app.sync()
    expect(statesRead()).toEqual(["c002"])
  })

  const IDS = ["u1", "u2", "u3", "u4", "u5"]
  const answered =
    (status: number, body: unknown, headers: Record<string, string> = { "polar-version": "2027-01" }) =>
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { ...headers, date: new Date(app.state.now).toUTCString() },
      })
  const answers: Array<[string, PolarDeps["fetch"], number]> = [
    ["401", answered(401, { error: "invalid_token" }), 1],
    ["403", answered(403, { error: "HostedPortalUnavailable" }), 5],
    ["429", answered(429, { error: "RateLimitExceeded" }), 1],
    ["500", answered(500, {}), 3],
    ["503", answered(503, {}), 3],
    ["a 404 without the pinned version", answered(404, { error: "ResourceNotFound" }, {}), 1],
    ["a 404 of another kind", answered(404, { error: "NotFound" }), 5],
    ["a lost connection", () => Promise.reject(new Error("closed")), 3],
  ]

  test.each(answers)(
    "%s changes no state, and a run goes on only while Polar may answer the next one",
    async (_, fetch, read) => {
      setEnvValues({ POLAR_ACCESS_TOKEN: "polar_oat_s3cret" })
      try {
        for (const id of IDS) await act("pay", id, "handbook")
        const rows = () => db().sql`select id, polar_id, state, as_of from polar_customers order by id`
        const before = await rows()
        const deps = { fetch, sleep: async () => {}, timeout: () => new AbortController().signal, now: () => 0 }
        app.state.answerState = (id) =>
          readState({ server: "sandbox", accessToken: { "~env": "POLAR_ACCESS_TOKEN" } }, id, deps)
        await db().run`update polar_customers set check_at = ${new Date(app.state.now)}`
        app.synced.length = 0
        await app.sync(5).catch(() => {})
        expect(statesRead()).toHaveLength(read)
        expect(await rows()).toEqual(before)
        app.state.answerState = undefined
        await runFor(65)
        expect(new Set(statesRead())).toEqual(new Set(IDS))
      } finally {
        setEnvValues({})
      }
    },
  )

  test("while Polar answers 429 a run asks once and still tells the events that are due", async () => {
    app.state.listener = () => Promise.reject(new Error("down"))
    await act("pay", "u1", "handbook")
    app.state.listener = undefined
    expect(lines()).toEqual([])
    await due(5)
    await app.act("fail", 429)
    await app.sync()
    expect(app.synced).toHaveLength(1)
    expect(lines().toSorted()).toEqual(["access.granted u1 handbook", "order.paid u1 handbook purchase"])
    await app.act("fail", null)
    await app.sync()
    expect(app.synced.length).toBeGreaterThan(5)
  })

  const isDue = async (id: string) => {
    const row = await db().first<{ check_at: Date | string }>`select check_at from polar_customers where id = ${id}`
    return (new Date(row!.check_at).getTime() - app.state.now) / 60_000
  }

  test("one customer whose state Polar never answers is left for an hour, and the run does all else", async () => {
    await due(5)
    await db().run`update polar_sync set due_at = ${new Date(app.state.now)} where name = ${"daily"}`
    app.state.answerState = (id) => (id === "c001" ? Promise.reject(createError({ status: 503 })) : app.readAt(id))
    await app.sync()
    expect(statesRead()).toEqual(["c000", "c001", "c002", "c003", "c004"])
    expect(await isDue("c001")).toBe(60)
    expect(app.synced).toContain("GET /v1/products/")
    await runFor(55)
    expect(statesRead()).toHaveLength(5)
    await app.sync()
    expect(statesRead().slice(5)).toEqual(["c001"])
  })

  test("a Polar that is down is asked three times, and what needs no answer is done", async () => {
    await due(5)
    await act("pay", "u9", "handbook")
    app.state.answerState = () => Promise.reject(createError({ status: 503 }))
    await db()
      .run`update polar_customers set deleted_at = ${new Date(app.state.now - 101 * DAY * 60_000)} where id = ${"c004"}`
    await db().run`update polar_sync set due_at = ${new Date(app.state.now)} where name = ${"daily"}`
    await app.sync()
    expect(statesRead()).toEqual(["c000", "c001", "c002"])
    expect(app.synced).not.toContain("GET /v1/products/")
    expect(await db().first`select id from polar_customers where id = ${"c004"}`).toBeUndefined()
    expect(await isDue("c000")).toBe(10)
    app.state.answerState = undefined
    await app.sync()
    expect(statesRead().slice(3)).toEqual(["c003"])
    await app.sync()
    expect(statesRead().slice(4).toSorted()).toEqual(["c000", "c001", "c002"])
  })

  test("paid checkouts of which many buyers cannot be read keep no other buyer waiting", async () => {
    for (let index = 0; index < 100; index++) {
      await db()
        .run`insert into polar_customers (server, id, waiting, check_at) values ('fake', ${`x${index}`}, 1, ${new Date(app.state.now - 1_000_000 + index * 1_000)})`
      await db()
        .run`insert into polar_checkouts (server, customer_id, product, checkout_id, url, to_path, back_path, expires_at, paid_at, order_id, check_at) values ('fake', ${`x${index}`}, 'handbook', ${`checkout ${index}`}, 'http://a.test/', '/', '/', ${new Date(app.state.now)}, ${new Date(app.state.now)}, ${`order ${index}`}, ${new Date(app.state.now - 60_000)})`
    }
    app.state.answerState = (id) =>
      id.startsWith("x") && Number(id.slice(1)) % 4 === 0
        ? Promise.reject(createError({ status: 503 }))
        : app.readAt(id)
    await unheard(() => buy("pro-monthly"))
    await runFor(25)
    expect(await app.benefits()).toEqual(["pro"])
  })

  /** Customers who cannot be read, all due before those of `due`. */
  async function dueUnreadable(name: string, count: number, waiting: 0 | 1): Promise<void> {
    for (let index = 0; index < count; index++)
      await db()
        .run`insert into polar_customers (server, id, waiting, check_at) values ('fake', ${`${name}${index}`}, ${waiting}, ${new Date(app.state.now - 2_000_000 + index * 1_000)})`
  }
  const healthyRead = () => new Set(statesRead().filter((id) => id.startsWith("c")))

  test("every customer is read within a few runs, however many before them Polar does not answer for", async () => {
    await dueUnreadable("x", 12, 1)
    await dueUnreadable("y", 12, 0)
    await due(20)
    app.state.answerState = (id) => (id.startsWith("c") ? app.readAt(id) : Promise.reject(createError({ status: 503 })))
    await runFor(60)
    expect(healthyRead().size).toBe(20)
  })

  test("answers that cannot be read end no run", async () => {
    await dueUnreadable("x", 12, 1)
    await dueUnreadable("y", 12, 0)
    await due(20)
    setEnvValues({ POLAR_ACCESS_TOKEN: "polar_oat_s3cret" })
    try {
      const deps = {
        fetch: answered(200, { id: "polar-1" }),
        sleep: async () => {},
        timeout: () => new AbortController().signal,
        now: () => 0,
      }
      app.state.answerState = (id) =>
        id.startsWith("c")
          ? app.readAt(id)
          : readState({ server: "sandbox", accessToken: { "~env": "POLAR_ACCESS_TOKEN" } }, id, deps)
      await app.sync()
      expect(healthyRead().size).toBe(20)
      expect(statesRead()).toHaveLength(44)
      expect(await isDue("x0")).toBe(60)
    } finally {
      setEnvValues({})
    }
  })

  /** Orders with a refund, to be read. */
  async function dueOrders(count: number): Promise<void> {
    const at = new Date(app.state.now)
    for (let index = 0; index < count; index++)
      await db()
        .run`insert into polar_sync (server, name, due_at, since) values ('fake', ${`refund:z${index}`}, ${at}, ${at})`
  }

  test("orders that cannot be read keep no customer from being read", async () => {
    await dueOrders(12)
    await due(20)
    app.state.silent = (path) => path.startsWith("/v1/orders/z")
    await app.sync()
    expect(healthyRead().size).toBe(20)
  })

  test("a Polar that answers nothing is asked a few times and no more", async () => {
    await dueOrders(12)
    await dueUnreadable("x", 12, 1)
    await due(20)
    app.state.silent = () => true
    app.state.answerState = () => Promise.reject(createError({ status: 503 }))
    await app.sync(60)
    expect(app.synced.length).toBeLessThanOrEqual(6)
  })

  /** An app that knows Polar may be late, with the order of `work`, of which no webhook came. */
  async function orderOfUnheard(work: () => Promise<unknown>) {
    await unheard(work)
    const { orders } = (await Bun.file(app.file).json()) as { orders: Array<{ id: string }> }
    return (await app.orders.read(orders[0]!.id))!
  }

  test.each(["before", "after"])(
    "a buyer whose first state is empty, %s the order, is read soon though the full state is lost",
    async (when) => {
      await app.close()
      app = await fakeApp({ db: db(), settle: 120_000 })
      const order = await orderOfUnheard(() => app.act("pay", "u1", "pro-monthly"))
      const { polarId } = await app.readAt("u1")
      const at = new Date(app.state.now)
      const empty = () => app.events.store("u1", { state: emptyState(), polarId, asOf: at })
      if (when === "before") await empty()
      await app.orders.apply(order, { at, paidAt: at })
      if (when === "after") await empty()
      await app.settle()
      await app.sync(1)
      expect(await app.benefits()).toEqual([])
      await app.sync()
      expect(await app.benefits()).toEqual(["pro"])
    },
  )

  test.each([-60, 1])(
    "a buyer whose check was due in %i minutes is read 2 minutes after the order, whatever empty state comes before",
    async (minutes) => {
      await app.close()
      app = await fakeApp({ db: db(), settle: 120_000 })
      const order = await orderOfUnheard(() => app.act("pay", "u1", "pro-monthly"))
      const { polarId } = await app.readAt("u1")
      const empty = () => app.events.store("u1", { state: emptyState(), polarId, asOf: new Date(app.state.now) })
      await empty()
      await db()
        .run`update polar_customers set check_at = ${new Date(app.state.now + minutes * 60_000)} where id = ${"u1"}`
      const at = new Date(app.state.now)
      await app.orders.apply(order, { at, paidAt: at })
      app.state.now += 90_000
      await empty()
      await app.settle()
      await app.sync()
      expect(await app.benefits()).toEqual(["pro"])
    },
  )

  test("a refund that ends access is seen soon though the state is lost", async () => {
    await app.close()
    app = await fakeApp({ db: db(), settle: 120_000 })
    await act("pay", "u1", "handbook")
    await runFor(10)
    const order = await orderOfUnheard(() => app.act("refund", "u1", "handbook", { revoke: true }))
    await app.orders.apply(order, { at: new Date(app.state.now), refunded: true })
    await app.settle()
    await runFor(10)
    expect(await app.benefits()).toEqual([])
    expect(lines().at(-1)).toBe("access.revoked u1 handbook")
  })

  test("access that ended and is back from Polar's cache ends again within minutes", async () => {
    await app.close()
    app = await fakeApp({ db: db(), settle: 120_000 })
    await act("pay", "u1", "pro-monthly")
    await runFor(10)
    const cached = await app.readAt("u1")
    await act("cancel", "u1", { now: true })
    expect(await app.benefits()).toEqual([])
    app.state.now += 10_000
    await app.events.store("u1", { ...cached, asOf: new Date(app.state.now) })
    expect(await app.benefits()).toEqual(["pro"])
    await runFor(5)
    expect(await app.benefits()).toEqual([])
    await runFor(5)
    expect(lines().filter((line) => line.startsWith("access"))).toEqual([
      "access.granted u1 pro",
      "access.revoked u1 pro",
    ])
  })

  test("buyers who wait are read before the customers who are only due, in the same run", async () => {
    await unheard(() => buy("pro-monthly"))
    app.state.now += 15 * 60_000
    await due(130)
    await app.sync(0)
    expect(statesRead()[0]).toBe("u1")
    expect(statesRead()).toHaveLength(101)
    expect(await app.benefits()).toEqual(["pro"])
  })

  /** Makes the copy hold another customer of Polar for `id`, so whose order it is has to be asked. */
  const renamed = (id: string) =>
    db().run`insert into polar_customers (server, id, polar_id) values ('fake', ${id}, 'another')`

  test("an order whose buyer cannot be read is told later, holds up no other, and its buyer is due", async () => {
    await renamed("u1")
    await unheard(async () => {
      await app.act("pay", "u1", "handbook")
      await app.act("pay", "u2", "handbook")
    })
    app.state.silent = (path) => path === "/v1/customers/external/u1"
    await app.sync(60)
    expect(lines().filter((line) => line.startsWith("order"))).toEqual(["order.paid u2 handbook purchase"])
    expect(statesRead().toSorted()).toEqual(["u1", "u2"])
    expect(await app.benefits()).toEqual(["handbook"])
    app.state.silent = undefined
    await app.sync(60)
    expect(lines().filter((line) => line.startsWith("order"))).toEqual([
      "order.paid u2 handbook purchase",
      "order.paid u1 handbook purchase",
    ])
  })

  const orderReads = () => app.synced.filter((call) => /^GET \/v1\/orders\/./.test(call))

  test("a refund of an old order no webhook told of is told within an hour, and frees the checkout", async () => {
    await buy("handbook")
    await app.settle()
    await runFor(10 * DAY, DAY / 2)
    await unheard(() => app.act("refund", "u1", "handbook"))
    await runFor(65)
    expect(lines().at(-1)).toBe("order.refunded u1 handbook")
    const row = await db().first<{ url: string | null }>`select url from polar_checkouts where customer_id = ${"u1"}`
    expect(row).toEqual({ url: null })
    await runFor(DAY, 60)
    expect(orderReads()).toHaveLength(1)
    expect(lines().filter((line) => line.startsWith("order.refunded"))).toHaveLength(1)
  })

  test("a refund whose order cannot be read holds up no other and is told later", async () => {
    for (const id of ["u1", "u2"]) await act("pay", id, "handbook")
    await runFor(4 * DAY, DAY / 2)
    await unheard(async () => {
      await app.act("refund", "u1", "handbook")
      await app.act("refund", "u2", "handbook")
    })
    const { orders } = (await Bun.file(app.file).json()) as { orders: Array<{ id: string }> }
    app.state.silent = (path) => path === `/v1/orders/${orders[0]!.id}`
    const refunds = () => lines().filter((line) => line.startsWith("order.refunded"))
    await app.sync(60)
    expect(refunds()).toEqual(["order.refunded u2 handbook"])
    app.state.silent = undefined
    await app.sync(60)
    expect(refunds()).toEqual(["order.refunded u2 handbook", "order.refunded u1 handbook"])
  })

  test("a refund that is not done yet is looked at until it is", async () => {
    await act("pay", "u1", "handbook")
    await runFor(4 * DAY, DAY / 2)
    await unheard(() => app.act("refund", "u1", "handbook"))
    const write = async (status: string, refunded: number) => {
      const data = await Bun.file(app.file).json()
      data.refunds[0].status = status
      data.orders[0].refunded = refunded
      await Bun.write(app.file, JSON.stringify(data))
    }
    await write("pending", 0)
    await runFor(5 * 60, 60)
    expect(lines()).not.toContain("order.refunded u1 handbook")
    await write("succeeded", 1000)
    await app.sync(60)
    expect(lines()).toContain("order.refunded u1 handbook")
    expect(await db().sql`select name from polar_sync where name like 'pending:%'`).toEqual([])
  })

  /** Polar never grants anything, for a product without its benefits. */
  const ungranted = async (id: string) => {
    const { polarId, state } = await app.readAt(id)
    return { polarId, state: { ...state, benefits: [] }, asOf: new Date(app.state.now) }
  }

  test("a paid order that opened nothing is warned of once", async () => {
    app.state.answerState = ungranted
    await unheard(() => buy("pro-monthly"))
    await runFor(65)
    await runFor(3 * DAY, 60)
    const { order } = app.told[0]!.payload as { order: string }
    expect(warnings()).toEqual([
      expect.stringContaining(
        `order ${order} of "pro-monthly" is paid and Polar has granted none of its benefits (pro). Check the product benefits, seat assignment and connected accounts in Polar`,
      ),
    ])
  })

  test("one whose subscription is over by then, or that was given back, is not", async () => {
    app.state.answerState = ungranted
    await unheard(async () => {
      await buy("pro-monthly")
      await app.act("cancel", "u1", { now: true })
      await buy("handbook")
      await app.act("refund", "u1", "handbook")
    })
    await runFor(DAY, 30)
    expect(warnings()).toEqual([])
  })

  test("a benefit that is gone is told when it has been for 2 minutes, and not when it is back before", async () => {
    await app.close()
    app = await fakeApp({ db: db(), settle: 120_000 })
    await act("pay", "u1", "pro-monthly")
    await act("failPayment", "u1")
    app.state.now += 30_000
    await act("renew", "u1")
    await runFor(15)
    const PAID = [
      "order.paid u1 pro-monthly subscription_create",
      "access.granted u1 pro",
      "order.paid u1 pro-monthly subscription_cycle",
    ]
    expect(lines()).toEqual(PAID)
    await act("cancel", "u1", { now: true })
    expect([await app.benefits(), lines()]).toEqual([[], PAID])
    await app.sync()
    expect(lines()).toEqual([...PAID, "access.revoked u1 pro"])
  })

  test("the rows of told events and of deleted customers go after 100 days, and the products are read each day", async () => {
    await act("pay", "u1", "handbook")
    await act("pay", "u2", "handbook")
    await db().run`update polar_customers set deleted_at = ${new Date(app.state.now)} where id = ${"u2"}`
    await db().run`update polar_products set title = ${"old"}`
    const left = async () => {
      const customers = await db().sql<{ id: string }>`select id from polar_customers order by id`
      const [events] = await db().sql<{ n: number }>`select count(*) as n from polar_events`
      return [customers.map(({ id }) => id), Number(events!.n)]
    }
    await app.sync(99 * DAY)
    expect(await left()).toEqual([["u1", "u2"], 4])
    const titles = await db().sql<{ title: string }>`select title from polar_products`
    expect(titles.map(({ title }) => title)).not.toContain("old")
    await app.sync(2 * DAY)
    expect(await left()).toEqual([["u1"], 0])
  })
})

test("a run that has to end asks nothing more", async () => {
  const app = await fakeApp()
  try {
    await app.sync(5, AbortSignal.abort())
    expect(app.synced).toEqual([])
  } finally {
    await app.close()
  }
})
