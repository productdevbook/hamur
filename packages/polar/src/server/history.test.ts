import { test, beforeEach, afterEach, expect } from "bun:test"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import type { FakeData } from "../fake/data.ts"

let app: FakeApp
const visit = () => app.visit("u1")
const list = () => app.history.getOrders(visit())
const paid = async (customer = "u1", product = "handbook") => {
  await app.act("pay", customer, product, { tax: 100 })
  await app.settle()
  return ((await Bun.file(app.file).json()) as FakeData).orders.at(-1)!.id
}
beforeEach(async () => {
  app = await fakeApp({ baseURL: "/shop/" })
})
afterEach(async () => app.close())

test("only this customer and configured products count, before paging", async () => {
  await paid("u2")
  const first = await paid()
  app.state.now += 10000
  const second = await paid("u1", "pro-monthly")
  const { items, ...page } = await app.history.getOrders(visit(), { perPage: 1 })
  expect(page).toEqual({ page: 1, perPage: 1, total: 2, pages: 2 })
  expect(items[0]).toMatchObject({
    id: second,
    product: "pro-monthly",
    invoice: "/shop/_hamur/polar/invoice/" + second,
  })
  expect((await app.history.getOrders({ customer: "u1" }, { page: 2, perPage: 1 })).items[0]).toMatchObject({
    id: first,
    amount: 1100,
    tax: 100,
    refundable: 1000,
  })
  expect((await app.history.getOrders(visit(), { perPage: 500 })).perPage).toBe(100)
  const data: FakeData = await Bun.file(app.file).json()
  data.orders.at(-1)!.product = "unlisted"
  data.orders[1]!.paid = false
  await Bun.write(app.file, JSON.stringify(data))
  expect(await list()).toMatchObject({ total: 1, items: [{ id: first, status: "pending", invoice: null }] })
  for (const id of [first, second]) expect((await app.history.invoice(visit(), id)).status).toBe(404)
})

test("only the payer gets a fresh invoice redirect, private even on a second click", async () => {
  const id = await paid()
  for (const wrong of ["bad", crypto.randomUUID(), await paid("u2")])
    expect((await app.history.invoice(visit(), wrong)).status).toBe(404)
  expect((await app.history.invoice(app.visit(undefined), id)).headers.get("location")).toEndWith("/shop/account")
  expect(app.calls.some((c) => c.endsWith("/invoice"))).toBe(false)
  const result = await app.history.invoice(visit(), id)
  expect(result.status).toBe(302)
  expect(result.headers.get("cache-control")).toBe("private, no-store")
  expect(result.headers.get("referrer-policy")).toBe("no-referrer")
  const key = result.headers.get("location")!.split("/").at(-1)!
  expect(await (await app.page("invoice", key)).text()).toContain("FAKE-")
  app.state.now += 61000
  expect((await app.page("invoice", key)).status).toBe(404)
  expect((await app.history.invoice(visit(), id)).status).toBe(302)
  expect(app.calls.filter((c) => c.startsWith("POST") && c.endsWith("/invoice"))).toHaveLength(1)
})

test("members without billing rights cannot list or open invoices", async () => {
  await app.close()
  app = await fakeApp({ customerFile: async () => ({ id: "team", member: { id: "u1" }, pays: false }) })
  await expect(list()).rejects.toMatchObject({ status: 403 })
  await expect(app.history.invoice(visit(), crypto.randomUUID())).rejects.toMatchObject({ status: 403 })
})

test("an adopted customer is matched by its Polar ID", async () => {
  const email = "u1@buyer.test"
  await app.call("POST", "/v1/customers/", { body: { external_id: "outside", email } })
  await app.settle()
  await app.claimPurchases(visit(), { verifiedEmail: email, adopt: () => true })
  const id = await paid("outside")
  expect(await list()).toMatchObject({ total: 1, items: [{ id }] })
  expect((await app.history.invoice(visit(), id)).status).toBe(302)
})

test("missing billing details open the portal, a slow invoice waits at most four seconds", async () => {
  const id = await paid()
  const waits: number[] = []
  app.state.sleep = async (ms) => waits.push(ms)
  let missing = true
  const history = app.historyWith(async (...args) => {
    if (args[1].endsWith("/invoice")) {
      if (args[0] === "POST" && missing)
        return { ok: false, status: 422, type: "MissingInvoiceBillingDetails", detail: null, at: undefined }
      if (args[0] === "GET") return { ok: false, status: 404, type: "InvoiceDoesNotExist", detail: null, at: undefined }
    }
    return app.call(...args)
  })
  expect((await history.invoice(visit(), id)).headers.get("location")).toContain("/fake/portal/")
  missing = false
  const result = await history.invoice(visit(), id)
  expect(result.status).toBe(503)
  expect(result.headers.get("retry-after")).toBe("5")
  expect(waits).toEqual([1000, 1000, 2000])
})

test("invoice attempts are counted for the payer across requests", async () => {
  const id = crypto.randomUUID()
  for (let n = 0; n < 30; n++) await app.history.invoice(visit(), id)
  await expect(app.history.invoice(visit(), id)).rejects.toMatchObject({ status: 429 })
  expect((await app.history.invoice(app.visit("u2"), id)).status).toBe(404)
  app.state.now += 60000
  expect((await app.history.invoice(visit(), id)).status).toBe(404)
})
