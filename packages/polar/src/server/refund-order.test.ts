import { test, expect, beforeEach, afterEach } from "bun:test"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E7215 } from "../diagnostics/HAMUR_E7215.ts"
import { isActionFailure } from "hamur/server"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import type { FakeData } from "../fake/data.ts"
import { onEachDatabase } from "../../test/databases.ts"
import type { RefundOptions } from "./refund-order.ts"
import { isObject } from "./state.ts"
import { unavailable } from "./request.ts"

const part = { amount: 200, reason: "other", id: "one" } as const
const all = { reason: "customer_request" } as const
const problem = (reason: string) => ({ data: { reason } })
const data = async (app: FakeApp): Promise<FakeData> => Bun.file(app.file).json()
async function paid(app: FakeApp, product = "handbook") {
  await app.act("pay", "u1", product, { tax: 100 })
  await app.settle()
  return (await data(app)).orders.at(-1)!.id
}
const posts = (app: FakeApp) => app.calls.filter((c) => c === "POST /v1/refunds/").length

onEachDatabase("hamur_polar_refund_calls", (db) => {
  test("one partial refund across processes, even after losing its response", async () => {
    const app = await fakeApp({ db: db() })
    try {
      const order = await paid(app)
      const first = app.refundWith(async (...args) => {
        const answer = await app.call(...args)
        if (args[0] === "POST") throw unavailable("lost the reply", {})
        return answer
      })
      const again = app.refundWith()
      const results = await Promise.allSettled([first(order, part), again(order, part)])
      expect(results.some((r) => r.status === "fulfilled")).toBe(true)
      expect(posts(app)).toBe(1)
      const receipt = await again(order, part)
      expect(receipt).toMatchObject({ amount: 200, tax: 20, currency: "usd", status: "succeeded", revoked: false })
      app.state.now += 120000
      expect(await again(order, part)).toEqual(receipt)
      expect(posts(app)).toBe(1)
      expect(await again(order, { ...part, id: "two" })).toMatchObject({ amount: 200 })
      expect(await again(order, all)).toMatchObject({ amount: 600, tax: 60 })
      expect(await again(order, all)).toMatchObject({ amount: 600, tax: 60 })
      expect(posts(app)).toBe(3)
      expect(await again(order, { ...part, id: "three" })).toMatchObject(problem("refunded"))
    } finally {
      await app.close()
    }
  })
})

let app: FakeApp
beforeEach(async () => {
  app = await fakeApp()
})
afterEach(async () => app.close())

test("a refund keeps the amount and revocation choice that went with its ID", async () => {
  const order = await paid(app)
  const options: RefundOptions = { ...part, comment: "first", revoke: false }
  const refund = app.refundWith(async (...args) => {
    if (args[0] === "POST")
      expect(args[2]?.body).toMatchObject({
        reason: part.reason,
        comment: "first",
        metadata: { hamur_refund: part.id },
      })
    return app.call(...args)
  })
  const pending = refund(order, options)
  options.id = "two"
  options.reason = "duplicate"
  options.comment = "second"
  options.amount = 500
  options.revoke = true
  const receipt = await pending
  expect(receipt).toMatchObject({ amount: 200, revoked: false })
  expect(await refund(order, part)).toEqual(receipt)
  expect(posts(app)).toBe(1)
})

test("a timeout after a committed POST is recovered by the same ID", async () => {
  const order = await paid(app)
  const refund = app.refundWith(async (...args) => {
    const answer = await app.call(...args)
    if (args[0] === "POST") throw unavailable("lost reply", {})
    return answer
  })
  await expect(refund(order, part)).rejects.toMatchObject({ status: 503 })
  expect(await app.refundWith()(order, part)).toMatchObject({ amount: 200 })
  expect(posts(app)).toBe(1)
})

test("an expired lease cannot send, and a second caller sees busy until it expires", async () => {
  const order = await paid(app)
  const again = app.refundWith()
  const slow = app.refundWith(async (...args) => {
    const answer = await app.call(...args)
    if (args[1] === "/v1/refunds/" && args[0] === "GET") {
      expect(await again(order, part)).toMatchObject(problem("busy"))
      app.state.now += 61000
      expect(await again(order, part)).toMatchObject(problem("busy"))
      app.state.now += 240000
      expect(await again(order, part)).toMatchObject({ amount: 200 })
    }
    return answer
  })
  expect(await slow(order, part)).toMatchObject(problem("busy"))
  expect(posts(app)).toBe(1)
})

test("the order, product, amount and id are checked before sending", async () => {
  const order = await paid(app)
  const refund = app.refundWith()
  await expect(refund(order, { amount: 1, reason: "other" } as RefundOptions)).rejects.toThrow("HAMUR_E7201")
  expect(await refund(crypto.randomUUID(), all)).toMatchObject(problem("none"))
  for (const amount of [0, 1.1, 1001, -1]) {
    expect(await refund(order, { ...part, id: String(amount), amount })).toMatchObject({
      data: { reason: "amount", refundable: 1000 },
    })
  }
  const state = await data(app)
  state.orders[0]!.paid = false
  await Bun.write(app.file, JSON.stringify(state))
  expect(await refund(order, all)).toMatchObject(problem("unpaid"))
  state.orders[0]!.paid = true
  state.orders[0]!.disputed = true
  await Bun.write(app.file, JSON.stringify(state))
  expect(await refund(order, all)).toMatchObject(problem("disputed"))
  expect(posts(app)).toBe(1)
})

test("an order outside the configured products cannot be refunded", async () => {
  const order = await paid(app)
  const refund = app.refundWith(async (...args) => {
    const answer = await app.call(...args)
    if (args[1] === "/v1/orders/" + order && answer.ok && isObject(answer.data))
      return { ...answer, data: { ...answer.data, product_id: crypto.randomUUID() } }
    return answer
  })
  expect(await refund(order, all)).toMatchObject(problem("none"))
  expect(posts(app)).toBe(0)
})

test("an expired refund lease does not wake sync and is collected daily", async () => {
  const date = new Date(app.state.now)
  const name = "refund-call:old"
  const due = await app.isDue()
  await app.db.run`insert into polar_sync (server,name,due_at,since) values ('fake',${name},${date},${date})`
  expect(await app.isDue()).toBe(due)
  await app.sync()
  expect(await app.db.first`select name from polar_sync where name=${name}`).toBeDefined()
  await app.sync(24 * 60 + 1)
  expect(await app.db.first`select name from polar_sync where name=${name}`).toBeUndefined()
})

test("a simultaneous dashboard refund changes the amount in the refusal", async () => {
  const order = await paid(app)
  const refund = app.refundWith(async (...args) => {
    if (args[0] === "POST") await app.act("refund", "u1", "handbook", { amount: 900 })
    return app.call(...args)
  })
  expect(await refund(order, part)).toMatchObject({ data: { reason: "amount", refundable: 100 } })
})

test("a failed subscription revocation can be retried without another refund", async () => {
  const order = await paid(app, "pro-monthly")
  const refund = app.refundWith()
  app.state.failPatch = 500
  const options = { ...all, revoke: true }
  expect(await refund(order, options)).toMatchObject({ revoked: false, amount: 1000 })
  expect(JSON.stringify(app.logs)).toContain("HAMUR_W7235")
  expect((await data(app)).subscriptions[0]?.status).toBe("active")
  app.state.failPatch = undefined
  expect(await refund(order, options)).toMatchObject({ revoked: true })
  expect((await data(app)).subscriptions[0]?.status).toBe("canceled")
  expect(await refund(order, options)).toMatchObject({ revoked: true })
  expect(posts(app)).toBe(1)
})

test("an order already refunded in the dashboard can still end a plan", async () => {
  const order = await paid(app, "pro-monthly")
  await app.act("refund", "u1", "pro-monthly")
  expect(await app.refundWith()(order, { ...all, revoke: true })).toMatchObject({ id: null, amount: 0, revoked: true })
  expect(posts(app)).toBe(0)
})

test("a one-time refund can revoke, and a retry finds its metadata on the next page", async () => {
  const order = await paid(app)
  const refund = app.refundWith()
  const receipt = await refund(order, { ...part, revoke: true })
  expect(isActionFailure(receipt)).toBe(false)
  expect(receipt).toMatchObject({ revoked: true })
  await app.settle()
  expect((await app.readAt("u1")).state.benefits).toHaveLength(0)
  const state = await data(app)
  for (let i = 1; i <= 100; i++)
    state.refunds.push({
      ...state.refunds[0]!,
      createdAt: new Date(app.state.now + i + 1000).toISOString(),
      metadata: {},
      id: crypto.randomUUID(),
    })
  await Bun.write(app.file, JSON.stringify(state))
  expect(await refund(order, part)).toEqual(receipt)
  expect(posts(app)).toBe(1)
})

test("a pending or failed refund stays the answer even after the lease", async () => {
  const order = await paid(app)
  const refund = app.refundWith()
  await refund(order, part)
  await app.settle()
  const state = await data(app)
  for (const status of ["pending", "failed", "canceled"] as const) {
    state.refunds[0]!.status = status
    await Bun.write(app.file, JSON.stringify(state))
    app.state.now += 61000
    expect(await refund(order, part)).toMatchObject(status === "pending" ? { status } : problem("failed"))
  }
  expect(posts(app)).toBe(1)
})

test("a part cannot reserve the default ID of a full refund", async () => {
  const order = await paid(app)
  await expect(app.refundWith()(order, { ...part, id: order })).rejects.toThrow("HAMUR_E7201")
  expect(posts(app)).toBe(0)
})

test("one receipt never answers a request for a different amount", async () => {
  const order = await paid(app)
  const refund = app.refundWith()
  await refund(order, part)
  expect(await refund(order, { ...part, amount: 300 })).toMatchObject({ data: { reason: "amount", refundable: 800 } })
  expect(await refund(order, { ...all, id: part.id })).toMatchObject(problem("amount"))
  expect(posts(app)).toBe(1)
})

test("a rejected amount can be corrected immediately", async () => {
  const order = await paid(app)
  const refund = app.refundWith()
  expect(await refund(order, { ...part, amount: 0 })).toMatchObject(problem("amount"))
  expect(await refund(order, part)).toMatchObject({ amount: 200 })
  expect(await app.db.first`select name from polar_sync where name like 'refund-call:%'`).toBeUndefined()
})

test("an unknown outcome stays reserved across a minute of clock skew", async () => {
  const order = await paid(app)
  const again = app.refundWith()
  const send = app.refundWith(async (...args) => {
    if (args[0] === "POST") {
      app.state.now += 65000
      expect(await again(order, part)).toMatchObject(problem("busy"))
      throw unavailable("no answer", {})
    }
    return app.call(...args)
  })
  await expect(send(order, part)).rejects.toMatchObject({ status: 503 })
  expect(await again(order, part)).toMatchObject(problem("busy"))
  app.state.now += 236000
  expect(await again(order, part)).toMatchObject({ amount: 200 })
})

test.each(["failed", "canceled"] as const)("a %s default full refund can be sent again", async (status) => {
  const order = await paid(app)
  const refund = app.refundWith()
  await refund(order, all)
  await app.settle()
  const state = await data(app)
  state.refunds[0]!.status = status
  state.orders[0]!.refunded = 0
  await Bun.write(app.file, JSON.stringify(state))
  expect(await refund(order, all)).toMatchObject({ status: "succeeded" })
  expect(await refund(order, all)).toMatchObject({ status: "succeeded" })
  expect(posts(app)).toBe(2)
})

test("a late request to revoke a one-time benefit warns the admin", async () => {
  const order = await paid(app)
  const refund = app.refundWith()
  await refund(order, all)
  expect(await refund(order, { ...all, revoke: true })).toMatchObject({ revoked: false })
  expect(JSON.stringify(app.logs)).toContain("HAMUR_W7236")
  expect(posts(app)).toBe(1)
})

test("revoking an old order affects the live subscription, with a scope warning if refused", async () => {
  const order = await paid(app, "pro-monthly")
  await app.act("renew", "u1")
  await app.settle()
  const refund = app.refundWith(async (...args) => {
    if (args[0] === "PATCH") throw new DiagnosticError(HAMUR_E7215, { request: "PATCH", scope: "subscriptions:write" })
    return app.call(...args)
  })
  const options = { ...all, revoke: true }
  expect(await refund(order, options)).toMatchObject({ revoked: false })
  expect(JSON.stringify(app.logs)).toContain("subscriptions:write")
  expect(await app.refundWith()(order, options)).toMatchObject({ revoked: true })
  const state = await data(app)
  expect(state.orders.at(-1)!.refunded).toBe(0)
  expect(state.subscriptions[0]!.status).toBe("canceled")
})
