import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { existsSync } from "node:fs"
import { readFile, writeFile } from "node:fs/promises"
import { isActionFailure, type HamurEvent } from "hamur/server"
import { diagnostic } from "hamur/server/internal"
import { fakeApp, ORIGIN, PRODUCTS, type FakeApp } from "../../test/fake-app.ts"
import { HAMUR_E7212 } from "../diagnostics/HAMUR_E7212.ts"
import { HAMUR_E7213 } from "../diagnostics/HAMUR_E7213.ts"
import type { FakeCheckout, FakeCustomer } from "../fake/data.ts"
import type { PolarOrderPaid } from "../events.ts"
import type { CheckoutOptions } from "./checkout.ts"
import { claimCheckout } from "./checkouts.ts"
import { storeState } from "./copy.ts"

const HOUR = 3_600_000
const CHECKOUTS = "POST /v1/checkouts/"
const PRODUCTS_HERE = {
  ...PRODUCTS,
  "pro-forever": { benefits: ["pro"] },
  tip: { benefits: [] },
}

let app: FakeApp
let logged: string[] = []
const spies: Array<ReturnType<typeof spyOn>> = []
beforeEach(async () => {
  logged = []
  for (const method of ["log", "info", "warn", "error", "debug"] as const)
    spies.push(spyOn(console, method).mockImplementation((...line: unknown[]) => void logged.push(line.join(" "))))
  app = await fakeApp({ products: PRODUCTS_HERE, baseURL: "/shop/" })
})
afterEach(async () => {
  const lines = logged.join("\n")
  const ids = existsSync(app.file) ? (await checkouts()).map(({ id }) => id) : []
  await app.close()
  for (const spy of spies.splice(0)) spy.mockRestore()
  expect(lines).not.toMatch(/\/fake\/|polar_c_|polar_cst_|buyer\.test/)
  expect(ids.filter((id) => lines.includes(id))).toEqual([])
})

/** What a call answers: the URL of the checkout, or the failure. */
async function start(
  product: string,
  options?: CheckoutOptions,
  event: HamurEvent = app.visit("u1"),
): Promise<unknown> {
  app.state.now += 1000
  const answer = await app.checkout.startCheckout(event, product as never, options)
  if (isActionFailure(answer)) return { status: answer.status, ...(answer.data as object) }
  expect([answer.status, answer.external]).toEqual([303, true])
  return answer.to
}

const keyOf = (url: unknown) => String(url).slice(String(url).lastIndexOf("/") + 1)

/** Presses Pay on the checkout; the address the buyer is sent to. */
async function pay(url: unknown): Promise<string> {
  app.state.now += 1000
  const response = await app.page("checkout", keyOf(url), { action: "pay", email: "u1@buyer.test" })
  expect(response.status).toBe(303)
  return response.headers.get("location")!
}

const back = (url: string, user: string | undefined = "u1") => app.checkout.comeBack(app.visit(user, url))
const returnTo = (id: string) => `${ORIGIN}/shop/_hamur/polar/return?checkout_id=${id}`
const made = () => app.calls.filter((call) => call === CHECKOUTS).length
/** How often the app asked for a state in `work`. */
async function statesIn(work: () => Promise<unknown>): Promise<number> {
  const before = app.calls.length
  await work()
  return app.calls.slice(before).filter((call) => call === "GET state").length
}
const activating = async (user = "u1"): Promise<string[]> => (await app.access.getBilling(app.visit(user))).activating
const checkouts = async (): Promise<FakeCheckout[]> => JSON.parse(await readFile(app.file, "utf8")).checkouts

describe("overlapping checkouts", () => {
  const payments = () =>
    app.told.filter((row) => row.name === "polar.order.paid").map((row) => row.payload as PolarOrderPaid)
  test.each([false, true])("two payments in the same second, redelivered and reversed: %p", async (reversed) => {
    await app.act("holdWebhooks")
    const old = await start("pro-monthly")
    const lifetime = await start("pro-forever")
    await pay(lifetime)
    app.state.now -= 1000
    await pay(old)
    await app.act("releaseWebhooks", { reversed, twice: true })
    await app.settle()
    const pair = payments()
    expect(pair).toHaveLength(2)
    const earlier = pair.find((row) => (row.product as string) === "pro-forever")!
    const later = pair.find((row) => (row.product as string) === "pro-monthly")!
    expect(later.paidAt.slice(0, 19)).toBe(earlier.paidAt.slice(0, 19))
    expect(earlier.duplicateOf).toBeNull()
    expect(later.duplicateOf).toBe(earlier.order)
    await app.act("renew", "u1", "pro-monthly")
    await app.settle()
    expect(payments().at(-1)).toMatchObject({ reason: "subscription_cycle", duplicateOf: null })
  })

  test.each([false, true])("an exact payment time tie has only one duplicate, reversed: %p", async (reversed) => {
    await app.act("holdWebhooks")
    const old = await start("pro-forever")
    await pay(await start("pro-monthly"))
    await pay(old)
    const data = JSON.parse(await readFile(app.file, "utf8"))
    data.orders[0].paidAt = data.orders[1].createdAt
    await writeFile(app.file, JSON.stringify(data))
    await app.act("releaseWebhooks", { reversed, twice: true })
    await app.settle()
    const pair = payments().sort((a, b) => (a.order < b.order ? -1 : 1))
    expect(pair).toHaveLength(2)
    expect(pair.map((p) => p.duplicateOf)).toEqual([null, pair[0]!.order])
  })

  test.each(["additional", "reuse", "more", "empty", "refunded", "partial", "missing", "silent", "sync"])(
    "the checkout and earlier payment decide: %s",
    async (kind) => {
      await app.act("holdWebhooks")
      const name = kind === "more" ? "team-monthly" : kind === "empty" ? "tip" : "pro-monthly"
      const old = await start(name, { additional: kind === "additional" })
      if (kind === "reuse") expect(await start(name, { additional: true })).toBe(old)
      if (kind === "missing") await app.db.run`update polar_checkouts set checked_from = null`
      await pay(await start("pro-forever"))
      if (kind === "refunded" || kind === "partial")
        await app.act("refund", "u1", "pro-forever", kind === "partial" ? { amount: 100 } : {})
      await pay(old)
      const missed = kind === "sync" || kind === "silent"
      await app.act("releaseWebhooks", { drop: missed })
      if (kind === "silent") app.state.silent = (path) => path === "/v1/events/"
      if (missed) await app.sync(1)
      await app.settle()
      const pair = payments()
      expect(pair).toHaveLength(2)
      const earlier = pair.find((row) => (row.product as string) === "pro-forever")!
      expect(pair.find((row) => (row.product as string) === name)!.duplicateOf).toBe(
        kind === "sync" || kind === "partial" ? earlier.order : null,
      )
    },
  )
})

describe("a purchase", () => {
  test("ends on the page of the app with access, though no webhook came", async () => {
    await app.act("holdWebhooks")
    const location = await pay(await start("pro-monthly"))
    expect(location).toStartWith(`${ORIGIN}/shop/_hamur/polar/return?checkout_id=`)
    expect(await app.benefits()).toBeUndefined()
    expect(await back(location)).toBe("/account")
    expect(await app.benefits()).toEqual(["pro"])
    expect(app.webhooks).toEqual([])
    expect(await activating()).toEqual([])
  })

  test("goes to the pages the call names", async () => {
    const url = await start("handbook", { to: "/thanks?of=book", back: "/books" })
    expect((await checkouts())[0]!.returnUrl).toBe(`${ORIGIN}/shop/books`)
    expect(await back(returnTo(keyOf(url)))).toBe("/books")
    expect(await back(await pay(url))).toBe("/thanks?of=book")
  })

  test("tells Polar who buys, with the address only when it is public", async () => {
    const options = { trial: false, metadata: { from: "footer" } } as const
    await start("pro-monthly", options, app.visit("u1"))
    await start("handbook", {}, app.visit("u1", "/", "8.8.8.8"))
    await start("tip", {}, app.visit("u1", "/", "10.0.0.7"))
    const [first, second, third] = await checkouts()
    expect(first).toMatchObject({
      products: ["pro-monthly"],
      externalCustomerId: "u1",
      email: "u1@buyer.test",
      name: "Ada Lovelace",
      allowTrial: false,
      metadata: { from: "footer" },
    })
    expect([second!.ip, third!.ip, second!.allowTrial]).toEqual(["8.8.8.8", null, true])
  })

  test.each([false, true])(
    "a refused discount leaves no checkout and the buyer can retry (guest: %p)",
    async (guest) => {
      const visit = () => app.visit(guest ? undefined : "u1")
      const discount = crypto.randomUUID()
      expect(await start("handbook", { guest, discount }, visit())).toEqual({ status: 409, reason: "discount" })
      expect(made()).toBe(1)
      expect(existsSync(app.file) ? await checkouts() : []).toEqual([])
      expect(await start("handbook", { guest }, visit())).toStartWith(ORIGIN)
      expect(made()).toBe(2)
      expect(app.state.slept).toEqual([])
    },
  )

  test("needs a customer, a listed product and paths of the app", async () => {
    await expect(start("handbook", {}, app.visit(undefined))).rejects.toMatchObject({ status: 401 })
    await expect(start("book")).rejects.toThrow(
      diagnostic(HAMUR_E7212, {
        call: "startCheckout",
        name: '"book"',
        list: "polar.products",
        known: Object.keys(PRODUCTS_HERE).join(", "),
      }),
    )
    for (const path of ["https://evil.example/", "//evil.example", "/\\evil.example", "account"])
      for (const name of ["to", "back"])
        await expect(start("handbook", { [name]: path } as CheckoutOptions)).rejects.toThrow(
          diagnostic(HAMUR_E7213, { subject: `startCheckout: ${name}`, shown: JSON.stringify(path) }),
        )
    expect(app.calls).toEqual([])
  })
})

describe("someone with a subscription", () => {
  const SUBSCRIBED = { status: 409, reason: "subscribed", product: "pro-monthly" }

  test("is told which, and Polar is not asked", async () => {
    await app.act("pay", "u1", "pro-monthly")
    expect(await start("pro-yearly")).toEqual(SUBSCRIBED)
    expect(await start("team-monthly")).toEqual(SUBSCRIBED)
    expect(app.calls).toEqual([])
  })

  test("is told so when the copy has missed it, after one request", async () => {
    await app.act("holdWebhooks")
    await app.act("pay", "u1", "pro-monthly")
    expect(await start("pro-yearly")).toEqual(SUBSCRIBED)
    expect(app.calls).toEqual(["GET /v1/subscriptions/"])
  })

  test("an ended card-free trial blocks a new checkout and a change of plan", async () => {
    await app.act("endTrial", "u1", "pro-monthly")
    for (const product of ["pro-monthly", "pro-yearly"])
      expect(await start(product)).toEqual({ status: 409, reason: "unpaid", product: "pro-monthly" })
    const answer = await app.portal.changePlan(app.visit("u1"), "pro-yearly" as never)
    expect(isActionFailure(answer) && answer.data).toEqual({ reason: "unpaid" })
    expect(made()).toBe(0)
    expect(app.calls.some((call) => call.startsWith("PATCH"))).toBe(false)
  })

  test("is told of the failed payment, with and without a grace period", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("failPayment", "u1")
    const unpaid = { status: 409, reason: "unpaid", product: "pro-monthly" }
    expect(await start("pro-yearly")).toEqual(unpaid)
    await storeState(app.db, "fake", "u1", {
      state: { benefits: [{ grant: "g", benefit: "pro" }], subscriptions: [], meters: [] },
      polarId: undefined,
      asOf: new Date(app.state.now + 60_000),
    })
    expect(await app.benefits()).toEqual(["pro"])
    expect(await start("pro-yearly")).toEqual(unpaid)
    expect(await start("pro-monthly")).toEqual(unpaid)
    expect(made()).toBe(0)
  })

  /** Sells `product` and has the first subscription be one of another app. */
  const elsewhere = async (...products: string[]) => {
    for (const product of products) await app.act("pay", "u1", product)
    const data = JSON.parse(await readFile(app.file, "utf8"))
    data.subscriptions[0].product = "other-app"
    await writeFile(app.file, JSON.stringify(data))
    app.state.now += 60_000
    await app.access.refreshBilling(app.visit("u1"))
    app.calls.length = 0
  }

  test("of another app is told so, whether it is paid or not, and is sold one when the call says so", async () => {
    await elsewhere("pro-monthly")
    expect(await start("pro-monthly")).toEqual({ status: 409, reason: "elsewhere" })
    await app.act("failPayment", "u1")
    expect(await start("pro-monthly")).toEqual({ status: 409, reason: "elsewhere" })
    expect(made()).toBe(0)
    const url = await start("pro-monthly", { additional: "elsewhere" })
    expect(url).toStartWith(ORIGIN)
    expect(await start("pro-monthly", { additional: true })).toBe(url)
    await pay(url)
    expect(await start("pro-monthly", { additional: "elsewhere" })).toEqual(SUBSCRIBED)
  })

  test("of another app is not sold what they own", async () => {
    await elsewhere("team-monthly")
    await app.act("pay", "u1", "pro-forever")
    expect(await start("pro-monthly", { additional: "elsewhere" })).toEqual({ status: 409, reason: "owned" })
  })

  test("of another app and one of this app is told of the one of this app", async () => {
    await elsewhere("team-monthly", "pro-monthly")
    expect(await start("pro-yearly")).toEqual(SUBSCRIBED)
  })
})

describe("someone who owns it", () => {
  const OWNED = { status: 409, reason: "owned" }

  test("is not sold it again, by the month or for good", async () => {
    await app.act("pay", "u1", "pro-forever")
    expect(await start("pro-monthly")).toEqual(OWNED)
    expect(await start("pro-forever")).toEqual(OWNED)
    await app.act("pay", "u2", "pro-monthly")
    expect(await start("pro-forever", {}, app.visit("u2"))).toEqual(OWNED)
    expect(made()).toBe(0)
  })

  test("an order without a grant counts even behind a newer refund and without a checkout here", async () => {
    await app.act("pay", "u1", "handbook", { grant: false, tax: 100 })
    await app.act("refund", "u1", "handbook", { amount: 500 })
    await app.act("pay", "u1", "handbook", { grant: false })
    await app.act("refund", "u1", "handbook")
    app.state.now += 48 * HOUR
    expect(await app.benefits()).toEqual([])
    expect(await start("handbook")).toEqual(OWNED)
    expect(made()).toBe(0)
    expect(await start("handbook", {}, app.visit("u2"))).toStartWith(ORIGIN)
    expect(await start("pro-forever")).toStartWith(ORIGIN)
    expect(await start("handbook", { additional: true })).toStartWith(ORIGIN)
    expect(await start("handbook")).toEqual(OWNED)
    await app.act("refund", "u1", "handbook")
    expect(await start("handbook")).toStartWith(ORIGIN)
  })

  test("does not sell when the order list cannot be read", async () => {
    await app.act("pay", "u1", "handbook", { grant: false })
    await app.act("fail", 503)
    await expect(start("handbook")).rejects.toMatchObject({ status: 503 })
    expect(app.calls).toContain("GET /v1/orders/")
    expect(made()).toBe(0)
  })

  test("is sold a subscription that opens one benefit more", async () => {
    await app.act("pay", "u1", "pro-forever")
    expect(await start("team-monthly")).toStartWith(ORIGIN)
  })

  test("is sold a product without benefits again", async () => {
    const first = await start("tip")
    expect(await back(await pay(first))).toBe("/account")
    const second = await start("tip")
    expect(second).toStartWith(ORIGIN)
    expect(second).not.toBe(first)
    expect(app.calls).not.toContain("GET /v1/orders/")
  })

  test("is sold it with additional, as someone with a subscription or a failed payment is", async () => {
    const additional = { additional: true }
    await app.act("pay", "u1", "pro-forever")
    expect(await start("pro-monthly", additional)).toStartWith(ORIGIN)
    await app.act("pay", "u2", "pro-monthly")
    expect(await start("pro-yearly", additional, app.visit("u2"))).toStartWith(ORIGIN)
    await app.act("failPayment", "u2")
    expect(await start("team-monthly", additional, app.visit("u2"))).toStartWith(ORIGIN)
  })
})

describe("the customer at Polar", () => {
  const CUSTOMERS = "POST /v1/customers/"
  const customers = async (): Promise<FakeCustomer[]> => JSON.parse(await readFile(app.file, "utf8")).customers

  test("is made before the first checkout, which is then theirs, and once", async () => {
    await start("handbook")
    await start("tip")
    expect(await customers()).toMatchObject([{ externalId: "u1", email: "u1@buyer.test", name: "Ada Lovelace" }])
    expect((await checkouts()).map(({ customer }) => customer)).toEqual([expect.any(String), expect.any(String)])
    expect(app.calls.filter((call) => call === CUSTOMERS)).toHaveLength(1)
  })

  test("is never someone else who has the email address", async () => {
    await app.act("pay", "other@buyer.test", "handbook")
    app.state.email = "Other@buyer.test"
    const taken = { status: 409, reason: "email", problem: "taken" }
    expect(await start("pro-monthly")).toEqual(taken)
    expect(made()).toBe(0)
    app.state.email = undefined
    expect(await start("pro-monthly")).toStartWith(ORIGIN)
  })

  test("is needed: without an email, and with one that Polar refuses, nothing is sold", async () => {
    app.state.email = ""
    expect(await start("handbook")).toEqual({ status: 409, reason: "email", problem: "missing" })
    app.state.email = "u1@localhost"
    expect(await start("handbook")).toEqual({ status: 409, reason: "email", problem: "refused" })
    expect(made()).toBe(0)
  })

  test("that another call has just made is taken as it is", async () => {
    app.state.beforeCustomer = () => app.act("pay", "u1", "tip")
    expect(await start("handbook")).toStartWith(ORIGIN)
    expect(await customers()).toHaveLength(1)
  })

  test("that was deleted there is made again, whatever the copy says", async () => {
    await app.act("pay", "u1", "tip")
    await app.act("holdWebhooks")
    await app.call("DELETE", "/v1/customers/external/u1", { query: { anonymize: true } })
    expect(await start("handbook")).toStartWith(ORIGIN)
    expect((await customers()).map(({ deletedAt }) => deletedAt)).toEqual([expect.any(String), null])
    expect((await checkouts())[0]!.customer).toBe((await customers())[1]!.id)
  })

  test("gets the address the app has now, before the checkout", async () => {
    await app.act("pay", "u1", "tip")
    app.state.email = "U1@buyer.test"
    await start("tip")
    expect(app.calls.filter((call) => call.startsWith("PATCH"))).toEqual([])
    app.state.email = "ada@buyer.test"
    const url = await start("handbook")
    expect(url).toStartWith(ORIGIN)
    expect(await customers()).toMatchObject([{ externalId: "u1", email: "ada@buyer.test" }])
    expect(app.calls.findIndex((call) => call.startsWith("PATCH"))).toBeLessThan(app.calls.lastIndexOf(CHECKOUTS))
    app.state.email = "ada@new.test"
    expect(await start("handbook")).toBe(url)
    expect(await customers()).toMatchObject([{ email: "ada@new.test" }])
  })

  test("keeps the address when the new one is another customer's or refused, and nothing is sold", async () => {
    await app.act("pay", "u1", "tip")
    await app.act("pay", "u2", "tip")
    app.state.email = "u2@buyer.test"
    expect(await start("handbook")).toEqual({ status: 409, reason: "email", problem: "taken" })
    app.state.email = "u1@localhost"
    expect(await start("handbook")).toEqual({ status: 409, reason: "email", problem: "refused" })
    expect((await customers()).map(({ email }) => email)).toEqual(["u1@buyer.test", "u2@buyer.test"])
    expect(made()).toBe(0)
  })

  test("is not made with an address the app has not verified, and Polar hears nothing of it", async () => {
    for (const unverified of [false, 0, null]) {
      app.state.emailVerified = unverified
      expect(await start("pro-monthly")).toEqual({ status: 409, reason: "email", problem: "unverified" })
    }
    expect(app.calls).toEqual([])
    app.state.emailVerified = true
    expect(await start("pro-monthly")).toStartWith(ORIGIN)
  })

  test("has a new checkout when the open one is that of a customer who was deleted", async () => {
    const first = await start("handbook")
    await app.call("DELETE", "/v1/customers/external/u1", { query: { anonymize: true } })
    const second = await start("handbook")
    expect(second).toStartWith(ORIGIN)
    expect(second).not.toBe(first)
    expect((await checkouts())[1]!.customer).toBe((await customers())[1]!.id)
    expect(await start("handbook")).toBe(second)
    expect(await back(await pay(second))).toBe("/account")
    expect(await app.benefits()).toEqual(["handbook"])
  })

  test("whose address Polar refuses only at the checkout can try again at once", async () => {
    await app.act("pay", "u1", "tip")
    const data = JSON.parse(await readFile(app.file, "utf8"))
    data.customers[0].email = "u1@localhost"
    await writeFile(app.file, JSON.stringify(data))
    app.state.email = "u1@localhost"
    expect(await start("handbook")).toEqual({ status: 409, reason: "email", problem: "refused" })
    app.state.email = undefined
    expect(await start("handbook")).toStartWith(ORIGIN)
    expect(app.state.slept).toEqual([])
  })
})

describe("one checkout for a customer and a product", () => {
  test.each([{}, { additional: true }])("two calls at once make one, with %p", async (options) => {
    const calls = [start("pro-monthly", options), start("pro-monthly", options)]
    app.state.sleep = () => Promise.race(calls)
    const [first, second] = await Promise.all(calls)
    expect(first).toStartWith(ORIGIN)
    expect(second).toBe(first)
    expect(made()).toBe(1)
    expect(await start("pro-monthly", options)).toBe(first)
    expect(made()).toBe(1)
  })

  test("is another one for another customer and for another product", async () => {
    const urls = [await start("handbook"), await start("handbook", {}, app.visit("u2")), await start("pro-monthly")]
    expect(new Set(urls).size).toBe(3)
  })

  test("is a new one after 24 hours", async () => {
    const first = await start("handbook")
    app.state.now += 23 * HOUR
    expect(await start("handbook")).toBe(first)
    app.state.now += 2 * HOUR
    const second = await start("handbook")
    expect(second).toStartWith(ORIGIN)
    expect(second).not.toBe(first)
    expect(await back(returnTo(keyOf(first)))).toBe("/account")
  })

  test("that was paid is not sold again while no webhook has said so", async () => {
    await app.act("holdWebhooks")
    await pay(await start("handbook"))
    await pay(await start("pro-monthly"))
    expect(await start("handbook")).toEqual({ status: 409, reason: "owned" })
    expect(await start("pro-monthly")).toEqual({ status: 409, reason: "subscribed", product: "pro-monthly" })
    expect(made()).toBe(2)
    expect(await app.benefits()).toEqual(["handbook", "pro"])
  })

  test("that was paid is not sold again while Polar has not granted it, even after an hour", async () => {
    await app.act("holdWebhooks")
    await pay(await start("handbook"))
    app.state.ungranted = 2
    expect(await start("handbook")).toEqual({ status: 409, reason: "owned" })
    app.state.now += HOUR
    expect(await start("handbook")).toEqual({ status: 409, reason: "owned" })
    expect(made()).toBe(1)
  })

  test("is sold again once it was paid and taken back", async () => {
    const first = await start("handbook")
    const location = await pay(first)
    await back(location)
    await app.act("refund", "u1", "handbook", { revoke: true })
    expect(await back(location)).toBe("/account")
    expect(await activating()).toEqual([])
    const second = await start("handbook")
    expect(second).toStartWith(ORIGIN)
    expect(second).not.toBe(first)
  })

  const claim = (until: number) =>
    claimCheckout(app.db, { server: "fake", customer: "u1", product: "handbook" }, undefined, {
      to: "/account",
      back: "/pricing",
      until: new Date(until),
    })

  test("that another call never finishes is busy after 5 seconds, and free after a minute", async () => {
    app.state.now += 1000
    await claim(app.state.now + 60_000)
    expect(await start("handbook")).toEqual({ status: 409, reason: "busy" })
    expect(app.state.slept.reduce((sum, ms) => sum + ms, 0)).toBe(5000)
    expect(made()).toBe(0)
    app.state.now += 60_000
    expect(await start("handbook")).toStartWith(ORIGIN)
  })

  test("that came late is not the one a buyer gets: both have the one that is written down", async () => {
    let other: unknown
    app.state.afterCheckout = async () => {
      app.state.now += 61_000
      other = await start("handbook")
    }
    const first = await start("handbook")
    expect(made()).toBe(2)
    expect(first).toBe(other)
  })

  test("whose answer was lost is made anew at once, and nobody has the lost one", async () => {
    app.state.afterCheckout = async () => {
      throw new Error("no answer in 10 s")
    }
    await expect(start("handbook")).rejects.toThrow("no answer in 10 s")
    const second = await start("handbook")
    expect(app.state.slept).toEqual([])
    const [lost, kept] = await checkouts()
    expect(keyOf(second)).toBe(kept!.id)
    expect(await back(returnTo(lost!.id))).toBe("/account")
  })
})

describe("the way back", () => {
  test("opens nothing and asks nothing for an ID that is unknown, wrong or of someone else", async () => {
    await app.act("holdWebhooks")
    const location = await pay(await start("handbook"))
    const before = app.calls.length
    expect(await back(location, "u2")).toBe("/account")
    expect(await app.checkout.comeBack(app.visit(undefined, location))).toBe("/account")
    for (const id of [crypto.randomUUID(), "", "../customers", "{CHECKOUT_ID}"])
      expect(await back(returnTo(id))).toBe("/account")
    expect(await back(`${ORIGIN}/shop/_hamur/polar/return`)).toBe("/account")
    expect(app.calls).toHaveLength(before)
    expect([await app.benefits("u1"), await app.benefits("u2"), await activating()]).toEqual([undefined, undefined, []])
  })

  test("goes back to the prices for a checkout that is not paid, and changes nothing", async () => {
    const url = await start("handbook")
    await app.settle()
    const before = await app.copy()
    expect(await statesIn(async () => expect(await back(returnTo(keyOf(url)))).toBe("/pricing"))).toBe(0)
    expect(await app.copy()).toEqual(before)
    expect(await activating()).toEqual([])
  })

  test("reads the state at 0, 1, 2 and 4 seconds until the benefits are there", async () => {
    await app.act("holdWebhooks")
    const location = await pay(await start("handbook"))
    app.state.ungranted = 3
    expect(await statesIn(async () => expect(await back(location)).toBe("/account"))).toBe(4)
    expect(app.state.slept).toEqual([1000, 1000, 2000])
    expect(await app.benefits()).toEqual(["handbook"])
  })

  test("goes on while the payment is under way, and calls it neither paid nor unpaid", async () => {
    await app.act("holdWebhooks")
    await app.act("lag", { payment: 5 })
    const location = await pay(await start("handbook"))
    expect(await statesIn(async () => expect(await back(location)).toBe("/account"))).toBe(0)
    expect(app.state.slept).toEqual([1000, 1000, 2000])
    expect(await activating()).toEqual([])
    expect(await back(location)).toBe("/account")
    expect(await app.benefits()).toEqual(["handbook"])
  })

  const due = async (): Promise<number | undefined> => {
    const row = await app.db.first<{ check_at: string | null }>`select check_at from polar_customers where id = ${"u1"}`
    return row?.check_at ? Date.parse(row.check_at) - app.state.now : undefined
  }

  test("has the customer read again within a minute when an old state took the place of the webhook's", async () => {
    const location = await pay(await start("handbook"))
    expect(await app.benefits()).toEqual(["handbook"])
    app.state.ungranted = 4
    await back(location)
    expect([await app.benefits(), await due()]).toEqual([[], 60_000])
    await back(location)
    expect(await app.benefits()).toEqual(["handbook"])
  })

  test("has the customer read again within a minute when the state cannot be read", async () => {
    await app.act("holdWebhooks")
    const location = await pay(await start("handbook"))
    app.state.failRead = true
    expect(await back(location)).toBe("/account")
    expect(await due()).toBe(60_000)
    logged = []
  })

  test("names a product that is paid and not granted yet, until it is or an hour is over", async () => {
    await app.act("holdWebhooks")
    const location = await pay(await start("handbook"))
    app.state.ungranted = 4
    expect(await back(location)).toBe("/account")
    expect(await app.benefits()).toEqual([])
    expect([await activating(), await activating("u2")]).toEqual([["handbook"], []])
    app.state.now += HOUR + 5000
    expect(await activating()).toEqual([])
    app.state.now -= HOUR
    expect(await activating()).toEqual(["handbook"])
    app.state.now += 5000
    await app.access.refreshBilling(app.visit("u1"))
    expect(await activating()).toEqual([])
  })

  test("does not take a checkout that Polar gave to another customer for one that is paid, and logs it", async () => {
    await app.act("holdWebhooks")
    await app.act("pay", "u2", "tip")
    const url = await start("handbook")
    const location = await pay(url)
    const data = JSON.parse(await readFile(app.file, "utf8"))
    data.checkouts[0].customer = data.customers.find(({ externalId }: { externalId: string }) => externalId === "u2").id
    await writeFile(app.file, JSON.stringify(data))
    const states = await statesIn(async () => expect(await back(location)).toBe("/account"))
    expect([states, await activating()]).toEqual([0, []])
    expect(logged.join("\n")).toContain(`the checkout ${keyOf(url)} was paid, and Polar gave it to another customer`)
    expect(logged.join("\n")).not.toContain("/fake/")
    logged = []
  })

  test("goes on when Polar is down, and the webhook says it is paid", async () => {
    await app.act("holdWebhooks")
    const location = await pay(await start("handbook"))
    await app.act("fail", 503)
    const event = app.visit("u1", location)
    expect(await app.checkout.comeBack(event)).toBe("/account")
    expect(event.response.headers.has("retry-after")).toBe(false)
    expect(await activating()).toEqual([])
    await app.act("releaseWebhooks")
    expect(await app.benefits()).toEqual(["handbook"])
    expect(await start("handbook")).toEqual({ status: 409, reason: "owned" })
  })
})
