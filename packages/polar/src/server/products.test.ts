import { beforeEach, describe, expect, test } from "bun:test"
import { onEachDatabase } from "../../test/databases.ts"
import { fakeApp } from "../../test/fake-app.ts"
import { createProducts } from "./products.ts"
import type { PolarAnswer, PolarRequestOptions } from "./request.ts"

const at = (second: number) => new Date(Date.UTC(2027, 0, 10, 10, 0, second))

const fixed = (amount: number, fields: Record<string, unknown> = {}) => ({
  amount_type: "fixed",
  price_amount: amount,
  price_currency: "usd",
  is_archived: false,
  ...fields,
})

const product = (id: string, externalId: string | null, fields: Record<string, unknown> = {}) => ({
  id,
  external_id: externalId,
  name: `Title of ${externalId}`,
  description: null,
  recurring_interval: null,
  trial_interval: null,
  trial_interval_count: null,
  is_archived: false,
  is_current: true,
  prices: [fixed(1000)],
  ...fields,
})

const PRO = { recurring_interval: "month", trial_interval: "week", trial_interval_count: 2, description: "All of it" }

onEachDatabase("hamur_polar_products", (db) => {
  let asked: Array<{ path: string; query: PolarRequestOptions["query"] }> = []
  let answers: PolarAnswer[] = []
  const answer = (data: unknown, second = 1) => void answers.push({ ok: true, data, at: at(second) })
  const products = createProducts({
    server: "sandbox",
    names: {
      products: { pro: { interval: "month", benefits: ["pro"] }, handbook: { benefits: ["handbook"] } },
      meters: [],
    },
    database: db,
    async call(_method, path, options) {
      asked.push({ path, query: options?.query })
      return answers.shift()!
    },
    now: () => at(0).getTime(),
  })

  beforeEach(async () => {
    await db().run`delete from polar_products`
    asked = []
    answers = []
  })

  const pricesOf = async () => (await products.getProducts()).map(({ price }) => price?.amount ?? null)
  const fill = (second = 1) => answer({ items: [product("p2", "handbook"), product("p1", "pro", PRO)] }, second)

  test("the products come in the order of the config, and Polar is asked for them once", async () => {
    fill()
    const expected = [
      {
        name: "pro",
        title: "Title of pro",
        description: "All of it",
        interval: "month",
        intervalCount: 1,
        trialDays: 14,
        price: { amount: 1000, currency: "usd" },
        prices: [{ amount: 1000, currency: "usd" }],
        least: null,
        most: null,
        per: null,
        tierCurrency: null,
        tiering: null,
        tiers: [],
      },
      {
        name: "handbook",
        title: "Title of handbook",
        description: null,
        interval: null,
        intervalCount: null,
        trialDays: null,
        price: { amount: 1000, currency: "usd" },
        prices: [{ amount: 1000, currency: "usd" }],
        least: null,
        most: null,
        per: null,
        tierCurrency: null,
        tiering: null,
        tiers: [],
      },
    ]
    expect(await products.getProducts()).toEqual(expected as never)
    expect(await products.getProducts()).toEqual(expected as never)
    expect(asked).toEqual([
      { path: "/v1/products/", query: { external_id: ["pro", "handbook"], catalog_status: "live", limit: 100 } },
    ])
  })

  test("the first read fills a missing interval count after an upgrade, without refetching one-time products", async () => {
    const counts = async () => (await products.getProducts()).map(({ intervalCount }) => intervalCount)
    await products.store(product("p2", "handbook"), at(1))
    await products.store(product("p1", "pro", { ...PRO, recurring_interval_count: 3 }), at(1))
    expect(await counts()).toEqual([3, null])
    await products.store(product("p1", "pro", { ...PRO, recurring_interval_count: 6 }), at(2))
    expect(await counts()).toEqual([6, null])
    await db().run`update polar_products set interval_count = null`
    answer({ items: [product("p1", "pro", { ...PRO, recurring_interval_count: 6, prices: [fixed(500)] })] }, 1)
    expect(await counts()).toEqual([6, null])
    expect(await pricesOf()).toEqual([1000, 1000])
    expect(asked.map(({ query }) => query?.external_id)).toEqual([["pro"]])
  })

  test("only the products without a row are asked for", async () => {
    await products.store(product("p1", "pro"), at(1))
    answer({ items: [product("p2", "handbook")] })
    await products.getProducts()
    expect(asked.map(({ query }) => query?.external_id)).toEqual([["handbook"]])
  })

  test("an archived plan is omitted without another request and can return by webhook", async () => {
    answer({ items: [product("p1", "pro", { ...PRO, is_archived: true }), product("p2", "handbook")] })
    const names = async () => (await products.getProducts()).map(({ name }) => String(name))
    expect(await names()).toEqual(["handbook"])
    expect(await names()).toEqual(["handbook"])
    expect(await products.externalIdOf("p1")).toBe("pro")
    await products.store(product("p1", "pro", PRO), at(2))
    expect(await names()).toEqual(["pro", "handbook"])
    await products.store(product("p1", "pro", { ...PRO, is_archived: true }), at(3))
    await products.store(product("p2", "handbook", { is_archived: true }), at(3))
    expect(await names()).toEqual([])
    expect(asked).toHaveLength(1)
  })

  test("a past version alone cannot hide a missing product", async () => {
    await products.store(product("p1", "pro", { is_current: false, is_archived: true }), at(1))
    answer({ items: [product("p2", "handbook")] })
    await expect(products.getProducts()).rejects.toThrow('has no product "pro" on sale')
  })

  test("a product that is not on sale under its name is an error with the command that corrects it", async () => {
    answer({ items: [product("p1", "pro")] })
    await expect(products.getProducts()).rejects.toThrow(
      `Polar's sandbox has no product "handbook" on sale; give one that external ID: polar products update <id> --data '{"external_id":"handbook"}'`,
    )
  })

  test("only a single active fixed price gives a total", async () => {
    fill()
    await products.getProducts()
    const priceOf = async (second: number, ...prices: unknown[]) => {
      await products.store(product("p1", "pro", { prices }), at(second))
      return (await pricesOf())[0]
    }
    const other = { price_currency: "usd", is_archived: false }
    expect(await priceOf(2, fixed(0))).toBeNull()
    expect(await priceOf(3, { ...other, amount_type: "custom", preset_amount: 500 })).toBeNull()
    expect(await priceOf(4, { ...other, amount_type: "seat_based", seat_tiers: {} })).toBeNull()
    expect(await priceOf(5, { ...other, amount_type: "unit_based", unit_amount: 5 })).toBeNull()
    expect(await priceOf(6, { ...other, amount_type: "metered_unit", unit_amount: "5" })).toBeNull()
    expect(await priceOf(7)).toBeNull()
    expect(await priceOf(8, fixed(700, { is_archived: true }), fixed(900))).toBe(900)
    expect(await priceOf(9, fixed(900), fixed(800, { price_currency: "eur" }))).toBeNull()
    expect((await products.getProducts())[0]?.prices).toEqual([
      { amount: 900, currency: "usd" },
      { amount: 800, currency: "eur" },
    ])
    expect(await priceOf(10, fixed(900), fixed(800))).toBeNull()
    await priceOf(11, fixed(900), {
      ...other,
      amount_type: "unit_based",
      minimum_units: 2,
      maximum_units: 15,
      tiers: {
        type: "graduated",
        tiers: [
          { bound: 4, unit_amount: "12.5" },
          { bound: null, unit_amount: "8" },
        ],
      },
    })
    expect((await products.getProducts())[0]).toMatchObject({
      per: "unit",
      least: 2,
      most: 15,
      price: { amount: 900, currency: "usd" },
      tierCurrency: "usd",
      tiering: "graduated",
      tiers: [
        { upTo: 4, amount: 12.5 },
        { upTo: null, amount: 8 },
      ],
    })
    let second = 12
    for (const amount_type of ["seat_based", "unit_based", "metered_unit", "metered_tiers", "custom"]) {
      const component = { ...other, amount_type }
      expect(await priceOf(second++, fixed(900), component)).toBeNull()
      expect(await priceOf(second++, component, fixed(900))).toBeNull()
      expect(await priceOf(second++, fixed(900), { ...component, is_archived: true })).toBe(900)
    }
  })

  test("what Polar says later takes the place of a row, and what it said earlier does not", async () => {
    fill(5)
    expect(await pricesOf()).toEqual([1000, 1000])
    expect(await products.store(product("p1", "pro", { prices: [fixed(2000)] }), at(6))).toBe(true)
    await products.store(product("p1", "pro", { prices: [fixed(1500)] }), at(4))
    expect(await pricesOf()).toEqual([2000, 1000])
  })

  test("a new version is sold in the place of the old one, whose ID keeps its name", async () => {
    fill()
    await products.getProducts()
    await products.store(product("p3", "pro", { prices: [fixed(3000)] }), at(2))
    expect(await pricesOf()).toEqual([3000, 1000])
    await products.store(product("p1", "pro", { is_archived: true }), at(3))
    expect(await pricesOf()).toEqual([3000, 1000])
    expect([await products.externalIdOf("p1"), await products.externalIdOf("p3")]).toEqual(["pro", "pro"])
    expect(asked).toHaveLength(1)
  })

  test("an unknown ID is read once, that of an archived version and of one without a name too", async () => {
    answer(product("old", "pro", { is_archived: true, is_current: false }))
    expect([await products.externalIdOf("old"), await products.externalIdOf("old")]).toEqual(["pro", "pro"])
    answer(product("plain", null))
    expect([await products.externalIdOf("plain"), await products.externalIdOf("plain")]).toEqual([null, null])
    expect(asked.map(({ path }) => path)).toEqual(["/v1/products/old", "/v1/products/plain"])
    answers.push({ ok: false, status: 404, type: "ResourceNotFound", detail: "Not found", at: at(1) })
    expect(await products.externalIdOf("gone")).toBeNull()
  })

  test("what is no product is not stored", async () => {
    expect(await products.store({ id: "p1" }, at(1))).toBe(false)
    answer({ detail: "?" })
    await expect(products.getProducts()).rejects.toThrow("Service Unavailable")
  })
})

describe("with the fake", () => {
  test("every product of the config is on sale", async () => {
    const app = await fakeApp()
    try {
      const sold = await app.products.getProducts()
      expect(sold.map(({ name, interval, price }) => [name, interval, price?.amount])).toEqual([
        ["pro-monthly", "month", 1000],
        ["pro-yearly", "year", 1000],
        ["team-monthly", "month", 1000],
        ["handbook", null, 1000],
      ] as never)
      expect(app.calls).toEqual(["GET /v1/products/"])
    } finally {
      await app.close()
    }
  })

  test("a plan for a quarter is sold, billed and left as one", async () => {
    const app = await fakeApp({
      products: {
        "pro-quarterly": { interval: "month", intervalCount: 3, benefits: ["pro"] },
        "pro-monthly": { interval: "month", benefits: ["pro"] },
      },
    })
    try {
      expect((await app.products.getProducts()).map(({ intervalCount }) => intervalCount)).toEqual([3, 1])
      await app.act("pay", "u1", "pro-quarterly")
      const plan = async () => (await app.access.refreshBilling(app.visit("u1"))).subscriptions[0]!
      const { intervalCount, renewsAt } = await plan()
      expect([intervalCount, renewsAt?.slice(0, 7)]).toEqual([3, "2027-04"])
      await app.portal.changePlan(app.visit("u1"), "pro-monthly" as never)
      app.state.now += 60_000
      const changed = await plan()
      expect([changed.intervalCount, changed.renewsAt?.slice(0, 7)]).toEqual([1, "2027-02"])
    } finally {
      await app.close()
    }
  })
})
