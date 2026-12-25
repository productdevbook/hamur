import { test, expect } from "bun:test"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E7215 } from "../diagnostics/HAMUR_E7215.ts"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import { onEachDatabase } from "../../test/databases.ts"
import { disputeOf } from "./disputes.ts"

const events = (app: FakeApp) => app.told.filter((e) => e.name === "polar.order.disputed")
const page = async (app: FakeApp) => (await app.history.getOrders(app.visit("u1"))).items[0]!
onEachDatabase("hamur_polar_disputes", (db) => {
  test("one event per stage and no refund after losing a dispute", async () => {
    const app = await fakeApp({ db: db() })
    try {
      await app.act("pay", "u1", "handbook", { tax: 100 })
      await app.settle()
      const order = await page(app)
      expect(order.dispute).toBeNull()
      await app.act("holdWebhooks")
      await app.act("dispute", "u1", "handbook", "needs_response")
      await app.settle()
      const data = await Bun.file(app.file).json()
      const id = data.orders[0].dispute.id
      const old = await app.orders.readDispute(id)
      expect(old).toBeDefined()
      await Promise.all([app.orders.disputed(old!), app.orders.disputed(old!)])
      await app.settle()
      expect(events(app)).toHaveLength(1)
      expect(events(app)[0]?.payload).toMatchObject({
        customer: "u1",
        order: order.id,
        product: "handbook",
        amount: order.amount,
        tax: 100,
        dispute: id,
        status: "needs_response",
        reason: "fraudulent",
        answerBy: expect.any(String),
      })
      expect(app.logs.filter((record) => JSON.stringify(record).includes("HAMUR_W7239"))).toHaveLength(1)
      expect(await page(app)).toMatchObject({ dispute: "needs_response", refundable: 0 })
      expect(await app.access.hasAccess(app.visit("u1"), "handbook")).toBe(true)
      await app.act("dispute", "u1", "handbook", "lost")
      await app.act("releaseWebhooks", { reversed: true, twice: true })
      await app.orders.disputed(old!)
      await app.settle()
      expect(events(app)).toHaveLength(2)
      expect(await page(app)).toMatchObject({ dispute: "lost", status: "paid", refundable: 0 })
      expect(await app.refundWith()(order.id, { reason: "other" })).toMatchObject({ data: { reason: "disputed" } })
      expect(await app.access.hasAccess(app.visit("u1"), "handbook")).toBe(false)
    } finally {
      await app.close()
    }
  })
})
test("sync repairs a missed dispute and its later outcome", async () => {
  const app = await fakeApp()
  try {
    await app.sync(0)
    await app.act("pay", "u1", "handbook")
    await app.act("holdWebhooks")
    await app.act("dispute", "u1", "handbook", "under_review")
    await app.sync(61)
    expect((await page(app)).dispute).toBe("under_review")
    await app.act("dispute", "u1", "handbook", "won")
    await app.sync(24 * 60)
    expect(await page(app)).toMatchObject({ dispute: "won", refundable: 1000 })
    await app.act("releaseWebhooks", { reversed: true, twice: true })
    await app.settle()
    expect(events(app)).toHaveLength(2)
  } finally {
    await app.close()
  }
})
test("an older token still runs sync and gets one scope message a day", async () => {
  const app = await fakeApp()
  try {
    app.state.beforeCall = (_, path) => {
      if (path === "/v1/disputes/") throw new DiagnosticError(HAMUR_E7215, { request: "GET", scope: "disputes:read" })
    }
    await app.sync()
    await app.sync(65)
    expect(app.logs.filter((row) => JSON.stringify(row).includes("HAMUR_E7215"))).toHaveLength(1)
    await app.sync(1440)
    expect(app.logs.filter((row) => JSON.stringify(row).includes("HAMUR_E7215"))).toHaveLength(2)
  } finally {
    await app.close()
  }
})
test("unknown reason and no deadline are null", () => {
  expect(
    disputeOf({
      id: "case",
      order_id: "order",
      status: "early_warning",
      amount: 120,
      tax_amount: 20,
      currency: "usd",
      reason: null,
      evidence_due_by: null,
      created_at: "2026-01-01T00:00:00Z",
    }),
  ).toMatchObject({ reason: null, answerBy: null, amount: 140 })
})
