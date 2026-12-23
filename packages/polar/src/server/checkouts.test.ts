import { beforeEach, expect, test } from "bun:test"
import { onEachDatabase } from "../../test/databases.ts"
import {
  checkoutById,
  claimCheckout,
  markPaid,
  markRefunded,
  paidSince,
  readCheckout,
  recordCheckout,
  releaseCheckout,
  type CheckoutKey,
} from "./checkouts.ts"

const at = (second: number) => new Date(Date.UTC(2027, 0, 10, 10, 0, second, 250))
const KEY: CheckoutKey = { server: "sandbox", customer: "u1", product: "handbook" }
const PATHS = { to: "/account", back: "/pricing" }

onEachDatabase("hamur_polar_checkouts", (db) => {
  beforeEach(async () => {
    await db().run`delete from polar_checkouts`
  })

  const read = () => readCheckout(db(), KEY)
  const claim = (until: Date, before: Awaited<ReturnType<typeof read>>) =>
    claimCheckout(db(), KEY, before, { ...PATHS, until })
  const record = (until: Date, id: string) =>
    recordCheckout(db(), KEY, until, { id, url: `https://polar.test/${id}`, expiresAt: at(50) })

  test("one of the calls that claim at once gets the row, of a new customer and of one whose checkout is over", async () => {
    const claims = async () => {
      const before = await read()
      return Promise.all([1, 2, 3, 4, 5].map((second) => claim(at(second), before)))
    }
    const first = await claims()
    expect(first.filter(Boolean)).toHaveLength(1)
    const until = at(first.indexOf(true) + 1)
    expect(await read()).toMatchObject({ url: undefined, expiresAt: until, paidAt: undefined })
    expect(await record(until, "one")).toBe(true)
    expect(await read()).toMatchObject({ checkoutId: "one", url: "https://polar.test/one", expiresAt: at(50) })
    expect((await claims()).filter(Boolean)).toHaveLength(1)
    expect(await read()).toMatchObject({ checkoutId: undefined, url: undefined })
  })

  test("a claim that lapsed and was taken by another call records nothing", async () => {
    expect(await claim(at(1), undefined)).toBe(true)
    expect(await claim(at(2), await read())).toBe(true)
    expect(await record(at(1), "late")).toBe(false)
    await releaseCheckout(db(), KEY, at(1))
    expect(await record(at(2), "one")).toBe(true)
    expect(await record(at(2), "twice")).toBe(false)
    expect((await read())?.checkoutId).toBe("one")
  })

  test("a claim that is given back is free, and a checkout that was made stays", async () => {
    await claim(at(1), undefined)
    await releaseCheckout(db(), KEY, at(1))
    const free = await read()
    expect(free?.expiresAt).toEqual(new Date(0))
    expect(await claim(at(2), free)).toBe(true)
    await record(at(2), "one")
    await releaseCheckout(db(), KEY, at(2))
    expect((await read())?.checkoutId).toBe("one")
  })

  test("a checkout is found by its ID on its own server, and the first time it was paid stays", async () => {
    await claim(at(1), undefined)
    await record(at(1), "one")
    expect(await checkoutById(db(), "sandbox", "one")).toEqual({
      customer: "u1",
      guest: false,
      product: "handbook",
      ...PATHS,
    })
    expect(await checkoutById(db(), "production", "one")).toBeUndefined()
    expect(await checkoutById(db(), "sandbox", "two")).toBeUndefined()
    await markPaid(db(), "sandbox", "two", at(5))
    expect((await read())?.paidAt).toBeUndefined()
    await markPaid(db(), "sandbox", "one", at(5))
    await markPaid(db(), "sandbox", "one", at(9))
    expect((await read())?.paidAt).toEqual(at(5))
    expect(await paidSince(db(), "sandbox", "u1", at(4))).toEqual(["handbook"])
    expect(await paidSince(db(), "sandbox", "u1", at(6))).toEqual([])
    expect(await paidSince(db(), "sandbox", "u2", at(4))).toEqual([])
  })

  test("a checkout that was given back is free, and is not paid again by who says so late", async () => {
    await claim(at(1), undefined)
    await record(at(1), "one")
    await markPaid(db(), "sandbox", "one", at(5))
    await markRefunded(db(), "production", "one")
    expect((await read())?.paidAt).toEqual(at(5))
    await markRefunded(db(), "sandbox", "one")
    await markPaid(db(), "sandbox", "one", at(6))
    expect(await read()).toMatchObject({ checkoutId: "one", url: undefined, paidAt: undefined, expiresAt: new Date(0) })
    expect(await checkoutById(db(), "sandbox", "one")).toMatchObject({ customer: "u1", product: "handbook" })
    expect(await claim(at(7), await read())).toBe(true)
  })
})
