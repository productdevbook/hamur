import { test, expect, beforeEach, afterEach } from "bun:test"
import { isActionFailure } from "hamur/server"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import type { FakeData } from "../fake/data.ts"

let app: FakeApp
const event = () => app.visit("u1")
const change = (product: string, n: number) => app.portal.changeQuantity(event(), product, n)
const patches = () => app.calls.filter((c) => c.startsWith("PATCH /v1/subscriptions"))
beforeEach(async () => {
  app = await fakeApp({
    products: {
      people: { interval: "month", per: "seat", benefits: ["pro"] },
      devices: { interval: "year", per: "unit", benefits: ["sync"] },
      pass: { per: "unit", benefits: ["sync"] },
      flat: { interval: "month", benefits: ["pro"] },
    },
  })
})
afterEach(async () => app.close())
const open = async (product: string, quantity?: number) => {
  const reply = await app.checkout.startCheckout(event(), product, { quantity })
  if (isActionFailure(reply)) throw new Error(JSON.stringify(reply.data))
  return reply.to.split("/").at(-1)!
}
test.each(["people", "devices"])(
  "changing the quantity of %s reuses the checkout, and the payment sets the count",
  async (name) => {
    const id = await open(name, 2)
    expect(await open(name, 3)).toBe(id)
    expect(await open(name, 3)).toBe(id)
    expect(app.calls.filter((c) => c.startsWith("PATCH /v1/checkouts"))).toHaveLength(1)
    await app.call("PATCH", "/v1/checkouts/" + id, { body: name === "people" ? { seats: 5 } : { units: 5 } })
    await app.page("checkout", id, { action: "pay", email: "u1@buyer.test" })
    await app.settle()
    await app.settle()
    expect(app.told.find((e) => e.name === "polar.order.paid")?.payload).toMatchObject({
      quantity: 5,
      amount: 5000,
      duplicateOf: null,
    })
    expect((await app.access.getBilling(event())).subscriptions[0]?.quantity).toBe(5)
    expect(await change(name, 7)).toMatchObject({ status: 303 })
    expect(await change(name, 7)).toMatchObject({ status: 303 })
    expect(patches()).toHaveLength(1)
    expect(await app.portal.changePlan(event(), "flat")).toMatchObject({ data: { reason: "quantity" } })
    expect(await change(name, 301)).toMatchObject({ data: { reason: "quantity", least: 1, most: 300 } })
    await app.act("renew", "u1")
    await app.settle()
    expect(
      (await app.history.getOrders(event())).items.some((o) => o.quantity === 7 && o.reason === "subscription_cycle"),
    ).toBe(true)
  },
)
test("a pending quantity can be kept or undone, another scheduled change stays", async () => {
  await app.act("pay", "u1", "devices", { quantity: 5 })
  await app.settle()
  const pending = async (fields: Record<string, unknown>) => {
    const data: FakeData = await Bun.file(app.file).json()
    data.subscriptions[0]!.pending = { product: null, fields }
    await Bun.write(app.file, JSON.stringify(data))
  }
  await pending({ units: 8 })
  expect(await change("devices", 8)).toMatchObject({ status: 303 })
  expect(patches()).toHaveLength(0)
  expect(await change("devices", 5)).toMatchObject({ status: 303 })
  expect(patches()).toHaveLength(1)
  await pending({ discount_id: crypto.randomUUID() })
  expect(await change("devices", 4)).toMatchObject({ data: { reason: "busy" } })
  expect(patches()).toHaveLength(1)
})
test("invalid quantities fail before checkout and a one-time unit product can be bought again", async () => {
  await expect(open("flat", 2)).rejects.toThrow("HAMUR_E7237")
  await expect(open("pass", 0.5)).rejects.toThrow("HAMUR_E7201")
  expect(await app.checkout.startCheckout(event(), "pass", { quantity: 301 })).toMatchObject({
    data: { reason: "quantity", least: 1, most: 300 },
  })
  await app.act("pay", "u1", "pass", { quantity: 4 })
  await app.settle()
  expect(await open("pass", 3)).toBeString()
})

test("a plan cannot shrink below its assigned seats", async () => {
  await app.act("pay", "u1", "people", { quantity: 3 })
  await app.settle()
  const plan = (await app.plans.getSubscriptions(event()))[0]!
  for (const id of ["alice", "bob"]) {
    expect(
      (
        await app.call("POST", "/v1/customer-seats", {
          body: { subscription_id: plan.id, external_member_id: id, email: id + "@buyer.test", immediate_claim: true },
        })
      ).ok,
    ).toBe(true)
  }
  expect(await change("people", 1)).toMatchObject({ data: { reason: "quantity", least: 2, most: 300 } })
})
