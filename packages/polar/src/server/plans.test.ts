import { afterEach, beforeEach, expect, test } from "bun:test"
import { readFile, writeFile } from "node:fs/promises"
import type { FakeData } from "../fake/data.ts"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"

let app: FakeApp
const product = "pro-monthly"
const event = () => app.visit("u1")
const list = () => app.plans.getSubscriptions(event())
const buy = async () => {
  await app.act("pay", "u1", product)
  await app.settle()
}
const stored = async (): Promise<FakeData> => JSON.parse(await readFile(app.file, "utf8"))
const patches = () => app.calls.filter((call) => call.startsWith("PATCH"))
const account = { status: 303, to: "/account" }
const failure = (reason: string) => ({ status: 409, data: { reason } })
const until = "2031-02-11T00:00:00.000Z"

beforeEach(async () => {
  app = await fakeApp()
})
afterEach(async () => app.close())

test("the list is live, private and limited to this customer and this app, including a scheduled change", async () => {
  await buy()
  await app.act("pay", "u2", product)
  await app.settle()
  const data = await stored()
  data.subscriptions.push({ ...data.subscriptions[0]!, id: crypto.randomUUID(), product: "other-app" })
  const row = data.subscriptions[0]!
  row.pending = { product: "pro-yearly", fields: { units: 3 } }
  await writeFile(app.file, JSON.stringify(data))
  const request = event()
  const subscriptions = await app.plans.getSubscriptions(request)
  expect(request.response.headers.get("cache-control")).toBe("private, no-store")
  expect(subscriptions).toEqual([
    {
      id: row.id,
      product,
      status: "active",
      amount: expect.any(Number),
      currency: expect.any(String),
      interval: "month",
      intervalCount: 1,
      quantity: null,
      renewsAt: row.periodEnd,
      endsAt: null,
      pausesAt: null,
      resumesAt: null,
      next: { product: "pro-yearly", quantity: 3, at: row.periodEnd },
    },
  ])
  expect(await app.plans.getSubscriptions({ customer: "u1" })).toEqual(subscriptions)
})

test("only a payer may read or change a plan from a request", async () => {
  await expect(app.plans.getSubscriptions(app.visit(undefined))).rejects.toMatchObject({ status: 401 })
  await app.close()
  app = await fakeApp({ customerFile: async () => ({ id: "team", member: { id: "u1" }, pays: false }) })
  for (const run of [
    () => list(),
    () => app.plans.pausePlan(event(), product),
    () => app.plans.resumePlan(event(), product, { charge: true }),
    () => app.plans.cancelPlan(event(), product),
  ])
    await expect(run()).rejects.toMatchObject({ status: 403 })
  expect(app.calls).toEqual([])
})

test("a second click sends nothing and a cancellation replaces a scheduled pause", async () => {
  await buy()
  const end = (await list())[0]!.renewsAt
  for (const time of ["invalid", new Date(NaN), new Date(0), end!])
    expect(await app.plans.pausePlan(event(), product, { until: time })).toMatchObject(failure("until"))
  for (const time of [until, new Date(until)])
    expect(await app.plans.pausePlan(event(), product, { until: time })).toMatchObject(account)
  expect(await list()).toMatchObject([{ renewsAt: null, pausesAt: end, resumesAt: until }])
  expect(await app.plans.pausePlan(event(), product)).toMatchObject(failure("paused"))
  expect(patches()).toHaveLength(1)
  for (let i = 0; i < 2; i++)
    expect(await app.plans.cancelPlan(event(), product, { reason: "unused", comment: "done" })).toMatchObject(account)
  expect(await list()).toMatchObject([{ endsAt: end, renewsAt: null, pausesAt: null, resumesAt: null }])
  expect((await stored()).subscriptions[0]).toMatchObject({ reason: "unused", comment: "done" })
  expect(await app.plans.pausePlan(event(), product)).toMatchObject(failure("cancelled"))
  for (let i = 0; i < 2; i++) expect(await app.plans.resumePlan(event(), product)).toMatchObject(account)
  expect(await list()).toMatchObject([{ renewsAt: end, endsAt: null }])
  expect(patches()).toHaveLength(3)
  expect((await stored()).orders).toHaveLength(1)
})

test.each(["renew", "failPayment"])("access resumes before the card is tried (%s)", async (method) => {
  await buy()
  await app.plans.pausePlan(event(), product)
  await app.act("renew", "u1")
  await app.settle()
  expect(await list()).toMatchObject([{ status: "paused", pausesAt: null, renewsAt: null }])
  expect(await app.access.hasAccess(event(), "pro")).toBe(false)
  expect(await app.plans.resumePlan(event(), product)).toMatchObject(failure("paused"))
  expect(await app.plans.pausePlan(event(), product)).toMatchObject(failure("paused"))
  for (let i = 0; i < 2; i++)
    expect(await app.plans.resumePlan(event(), product, { charge: true })).toMatchObject(account)
  expect(patches()).toHaveLength(2)
  expect(await app.access.hasAccess(event(), "pro")).toBe(true)
  expect((await stored()).orders).toHaveLength(1)
  const end = (await list())[0]!.renewsAt
  await app.act(method, "u1")
  await app.settle()
  expect((await stored()).orders[1]).toMatchObject({ paid: method === "renew", period: { end } })
  expect(await app.access.hasAccess(event(), "pro")).toBe(method === "renew")
  if (method === "failPayment") {
    expect(await app.plans.resumePlan(event(), product)).toMatchObject(failure("unpaid"))
    expect(await app.plans.cancelPlan(event(), product)).toMatchObject(account)
    expect((await stored()).orders[1]?.voided).toBe(true)
    expect(await list()).toEqual([])
  }
})

test("a pause takes effect between list and PATCH in a stale tab", async () => {
  await buy()
  await app.plans.pausePlan(event(), product)
  app.state.afterLookup = async (path) => {
    if (path !== "/v1/subscriptions/") return
    app.state.afterLookup = undefined
    await app.act("renew", "u1")
  }
  expect(await app.plans.resumePlan(event(), product)).toMatchObject(failure("paused"))
  expect(await list()).toMatchObject([{ status: "paused" }])
  expect(patches()).toHaveLength(2)
  expect(await app.plans.cancelPlan(event(), product)).toMatchObject(account)
  expect(await list()).toEqual([])
})

test("two tabs scheduling the same pause converge, a lock is busy, another error is thrown", async () => {
  await buy()
  app.state.failPatch = 409
  expect(await app.plans.pausePlan(event(), product)).toMatchObject(failure("busy"))
  app.state.failPatch = 403
  await expect(app.plans.pausePlan(event(), product)).rejects.toThrow("Polar refused")
  app.state.failPatch = undefined
  app.state.afterLookup = async (path) => {
    if (path !== "/v1/subscriptions/") return
    app.state.afterLookup = undefined
    await app.plans.pausePlan(event(), product)
  }
  expect(await app.plans.pausePlan(event(), product)).toMatchObject(account)
  expect(await app.plans.resumePlan(event(), product)).toMatchObject(account)
  expect(await list()).toMatchObject([{ pausesAt: null, status: "active" }])
})

test("only ambiguity within a product stops the action", async () => {
  expect(await app.plans.cancelPlan(event(), product)).toMatchObject(failure("none"))
  await buy()
  await app.act("pay", "u1", "pro-yearly")
  await app.plans.cancelPlan(event(), product)
  expect((await stored()).subscriptions.map((s) => s.cancelAtPeriodEnd)).toEqual([true, false])
  await buy()
  expect(await app.plans.resumePlan(event(), product)).toMatchObject(failure("several"))
  expect(patches()).toHaveLength(1)
})

test("a trial can end but cannot pause, and an ended trial needs the portal", async () => {
  await app.act("endTrial", "u1", product)
  expect(await app.plans.resumePlan(event(), product)).toMatchObject(failure("unpaid"))
  expect(await app.plans.pausePlan(event(), product)).toMatchObject(failure("none"))
  expect(await app.plans.cancelPlan(event(), product)).toMatchObject(account)
  expect(await list()).toEqual([])
  await buy()
  const data = await stored()
  data.subscriptions.at(-1)!.status = "trialing"
  await writeFile(app.file, JSON.stringify(data))
  expect(await app.plans.pausePlan(event(), product)).toMatchObject(failure("trial"))
  expect(await app.plans.cancelPlan(event(), product)).toMatchObject(account)
  expect(await list()).toMatchObject([{ status: "trialing", endsAt: expect.any(String) }])
})

test("the payer and admin see the same adopted plan, and a scheduled restart begins before payment", async () => {
  const email = "u1@buyer.test"
  await app.call("POST", "/v1/customers/", { body: { external_id: "outside", email } })
  await app.settle()
  await app.claimPurchases(event(), { verifiedEmail: email, adopt: () => true })
  await app.act("pay", "outside", product)
  await app.settle()
  expect(await app.plans.pausePlan(event(), product, { until })).toMatchObject(account)
  await app.act("renew", "outside")
  await app.act("renew", "outside")
  expect(await list()).toMatchObject([{ status: "paused", resumesAt: until }])
  expect(await app.plans.getSubscriptions({ customer: "u1" })).toEqual(await list())
  app.state.now = Date.parse(until)
  await app.act("renew", "outside")
  expect(await list()).toMatchObject([{ status: "active", resumesAt: null }])
  expect((await stored()).orders).toHaveLength(1)
  await app.act("renew", "outside")
  expect((await stored()).orders[1]?.period?.start).toBe(until)
})

test("an unpaid plan cannot be resumed or paused but can be ended immediately", async () => {
  await buy()
  const data = await stored()
  data.subscriptions[0]!.status = "unpaid"
  await writeFile(app.file, JSON.stringify(data))
  expect(await list()).toMatchObject([{ status: "unpaid", renewsAt: null }])
  expect(await app.plans.resumePlan(event(), product, { charge: true })).toMatchObject(failure("unpaid"))
  expect(await app.plans.pausePlan(event(), product)).toMatchObject(failure("none"))
  expect(await app.plans.cancelPlan(event(), product)).toMatchObject(account)
  expect(await list()).toEqual([])
})
