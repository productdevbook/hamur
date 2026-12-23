import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { onEachDatabase } from "../../test/databases.ts"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import declared, { type PolarEvents } from "../events.ts"
import type { NewEvent } from "./event-rows.ts"
import { createEvents } from "./events.ts"

const MINUTE = 60_000
const START = Date.parse("2027-01-10T10:00:00.250Z")

const paid = (order: string): NewEvent => ({
  id: `order.paid:${order}`,
  name: "polar.order.paid",
  payload: {
    customer: "u1",
    order,
    product: "handbook",
    amount: 1000,
    tax: 0,
    currency: "usd",
    reason: "purchase",
    subscription: null,
    paidAt: "2027-01-10T10:00:00.000Z",
  },
})

onEachDatabase("hamur_polar_events", (db) => {
  let now = START
  let told: string[] = []
  let failing = false
  let logged: unknown[][] = []
  const never = new AbortController().signal

  /** One process of the app. */
  const processOf = () => {
    const left: Array<() => Promise<void>> = []
    const events = createEvents({
      server: "sandbox",
      names: { products: { handbook: { benefits: ["handbook"] } }, meters: [] },
      database: db,
      settle: 0,
      async emit(name, payload) {
        const issues = await declared.events[name]["~standard"].validate(payload)
        if (issues.issues) throw new Error(JSON.stringify(issues.issues))
        if (failing) throw new Error("the listener is down")
        told.push((payload as PolarEvents["polar.order.paid"]).order)
      },
      later: (work) => void left.push(work),
      log: () => ({ error: (...line: unknown[]) => void logged.push(line) }) as never,
      now: () => now,
    })
    const settle = async () => {
      for (const work of left.splice(0)) await work()
    }
    return { events, settle }
  }

  const rows = async () => {
    const found = await db().sql<{
      id: string
      payload: unknown
      emitted_at: unknown
    }>`select id, payload, emitted_at from polar_events order by id`
    return found.map(({ id, payload, emitted_at }) => [id, payload !== null, emitted_at !== null])
  }

  beforeEach(async () => {
    await db().run`delete from polar_events`
    now = START
    told = []
    failing = false
    logged = []
  })

  test("an event is a row first, is told after the answer, and its row then keeps no payload", async () => {
    const { events, settle } = processOf()
    await events.write([paid("one"), paid("two")])
    expect([told, await rows()]).toEqual([
      [],
      [
        ["order.paid:one", true, false],
        ["order.paid:two", true, false],
      ],
    ])
    await settle()
    expect([told, await rows()]).toEqual([
      ["one", "two"],
      [
        ["order.paid:one", false, true],
        ["order.paid:two", false, true],
      ],
    ])
    await events.write([paid("one")])
    await settle()
    now += 60 * MINUTE
    await events.tellDue(never)
    expect(told).toEqual(["one", "two"])
  })

  test("a listener that throws gets the event again after 5 minutes, and the log has no payload", async () => {
    const { events, settle } = processOf()
    failing = true
    await events.write([paid("one")])
    await settle()
    expect(logged).toEqual([
      [expect.any(Error), "polar: a listener of polar.order.paid failed; polar:sync tells order.paid:one again"],
    ])
    failing = false
    now += 5 * MINUTE - 1
    await events.tellDue(never)
    expect(told).toEqual([])
    now += 1
    await events.tellDue(never)
    await events.tellDue(never)
    expect(told).toEqual(["one"])
  })

  test("an event whose process stopped after the answer is told by another one", async () => {
    await processOf().events.write([paid("one")])
    await processOf().events.tellDue(never)
    expect(told).toEqual(["one"])
  })

  test("of processes that tell at once a single one tells each event", async () => {
    const processes = [processOf(), processOf(), processOf()]
    const orders = Array.from({ length: 7 }, (_, index) => `order ${index}`)
    await Promise.all(processes.map(({ events }) => events.write(orders.map(paid))))
    await Promise.all(processes.flatMap(({ events, settle }) => [settle(), events.tellDue(never)]))
    expect(told.toSorted()).toEqual(orders)
  })

  test("more events than one list holds are all told, until the run has to end", async () => {
    const { events } = processOf()
    const orders = Array.from({ length: 130 }, (_, index) => `order ${index}`)
    for (let from = 0; from < orders.length; from += 10) await events.write(orders.slice(from, from + 10).map(paid))
    await events.tellDue(AbortSignal.abort())
    expect(told).toEqual([])
    await events.tellDue(never)
    expect(told).toHaveLength(130)
  })
})

describe("the events of a customer", () => {
  let app: FakeApp
  const lines = () =>
    app.told.map(({ name, payload }) => {
      const { customer, benefit, product, reason, refunded, full } = payload as Record<string, unknown>
      return [name.slice("polar.".length), customer, benefit ?? product, reason ?? refunded, full]
        .filter((part) => part !== undefined)
        .join(" ")
    })
  afterEach(() => app.close())

  test("follow a purchase, a renewal, a failed payment and the end", async () => {
    app = await fakeApp()
    for (const step of [
      ["pay", "u1", "pro-monthly"],
      ["renew", "u1"],
      ["failPayment", "u1"],
      ["renew", "u1"],
    ] as const)
      await app.act(...(step as unknown as [string, ...unknown[]]))
    await app.act("cancel", "u1", { now: true })
    await app.settle()
    expect(lines()).toEqual([
      "order.paid u1 pro-monthly subscription_create",
      "access.granted u1 pro",
      "order.paid u1 pro-monthly subscription_cycle",
      "access.revoked u1 pro",
      "order.paid u1 pro-monthly subscription_cycle",
      "access.granted u1 pro",
      "access.revoked u1 pro",
    ])
  })

  test("are the same when each webhook comes twice and out of order", async () => {
    app = await fakeApp()
    await app.act("holdWebhooks")
    await app.act("pay", "u1", "handbook", { tax: 200 })
    await app.act("refund", "u1", "handbook", { amount: 400 })
    await app.act("refund", "u1", "handbook")
    await app.act("releaseWebhooks", { twice: true, reversed: true })
    await app.settle()
    expect(lines().toSorted()).toEqual([
      "access.granted u1 handbook",
      "order.paid u1 handbook purchase",
      "order.refunded u1 handbook 1200 true",
      "order.refunded u1 handbook 480 false",
    ])
  })

  test("are told when the state was read, not sent, too", async () => {
    app = await fakeApp()
    await app.act("holdWebhooks")
    await app.act("pay", "u1", "handbook")
    await app.access.refreshBilling({ customer: "u1" })
    await app.settle()
    expect(lines()).toEqual(["access.granted u1 handbook"])
    await app.act("releaseWebhooks")
    await app.settle()
    expect(lines()).toEqual(["access.granted u1 handbook", "order.paid u1 handbook purchase"])
  })
})
