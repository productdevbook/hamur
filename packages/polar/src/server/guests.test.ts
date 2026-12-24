import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { isActionFailure } from "hamur/server"
import { onEachDatabase } from "../../test/databases.ts"
import { sha256Hex } from "../../../hamur/src/server/storage/sigv4.ts"
import { linkRequest } from "../../../hamur/src/server/telemetry/request-id.ts"
import { fakeApp, ORIGIN, type FakeApp } from "../../test/fake-app.ts"
import type { CheckoutOptions } from "./checkout.ts"
import type { ClaimOptions } from "./claim.ts"
import { createGuestLimit } from "./guests.ts"

const DAY = 24 * 60
const EMAIL = "guest@buyer.test"

onEachDatabase("hamur_polar_guests", (db) => {
  let app: FakeApp
  beforeEach(async () => {
    for (const table of ["customers", "checkouts", "events", "guests", "sync"])
      await db().exec(`delete from polar_${table}`)
    app = await fakeApp({ db: db() })
  })
  afterEach(async () => {
    await app.close()
    expect(JSON.stringify(app.logs)).not.toMatch(/buyer\.test|\/fake\//)
  })

  const start = async (product: string, options: CheckoutOptions = {}, user?: string): Promise<string> => {
    const event = app.visit(user, "/", "8.8.8.8")
    const answer = await app.checkout.startCheckout(event, product as never, { guest: true, ...options })
    if (isActionFailure(answer)) throw new Error(JSON.stringify(answer.data))
    expect([answer.status, answer.external, event.response.headers.get("cache-control")]).toEqual([
      303,
      true,
      "private, no-store",
    ])
    return String(answer.to)
  }
  const keyOf = (url: string) => url.slice(url.lastIndexOf("/") + 1)
  const pay = async (url: string, email = EMAIL): Promise<string> => {
    const response = await app.page("checkout", keyOf(url), { action: "pay", email })
    expect(response.status).toBe(303)
    await app.settle()
    return response.headers.get("location")!
  }
  const buy = async (product: string, email?: string) => pay(await start(product), email)
  const back = (url: string, user?: string) => app.checkout.comeBack(app.visit(user, url))
  const claim = (user: string | undefined, verifiedEmail = EMAIL) =>
    app.claimPurchases(app.visit(user), { verifiedEmail })
  const data = (): Promise<{
    customers: Array<{ externalId: string | null; email: string; deletedAt: string | null }>
    checkouts: Array<{
      externalCustomerId: string | null
      email: string | null
      name: string | null
      ip: string | null
    }>
  }> => Bun.file(app.file).json()
  const owners = async () => (await data()).customers.map(({ externalId }) => externalId)
  const guests = () =>
    db().sql<{
      customer_id: string
      paid_at: unknown
    }>`select customer_id, paid_at from polar_checkouts where guest = 1`

  const counts = async () =>
    (await db().sql<{ used: number }>`select used from polar_guests order by used`).map(({ used }) => Number(used))

  describe("the count of the checkouts of guests", () => {
    const ask = async (address: string | undefined, path = "/", limit = app.limitGuest) => {
      const event = app.visit(undefined, path, address)
      const status = await limit(event).then(
        () => 200,
        (error: { status: number }) => error.status,
      )
      return { status, retry: event.response.headers.get("retry-after") }
    }
    const taken = async (asks: Array<Promise<{ status: number }>>) =>
      (await Promise.all(asks)).filter(({ status }) => status === 200).length

    test("is one for all handlers and all instances, however many ask at once", async () => {
      const other = createGuestLimit({ server: "fake", database: db, key: () => "key", now: () => app.state.now })
      const asks = Array.from({ length: 24 }, (_, n) =>
        ask("8.8.8.8", `/shop-${n % 3}`, n % 2 ? other : app.limitGuest),
      )
      expect([await taken(asks), await counts()]).toEqual([10, [10]])
      app.state.now += 20_000
      expect(await ask("8.8.8.8")).toEqual({ status: 429, retry: "40" })
      app.state.now += 40_000
      expect(await ask("8.8.8.8")).toEqual({ status: 200, retry: null })
    })

    test("holds an IPv6 address by its /64, and another address apart", async () => {
      const asks = Array.from({ length: 12 }, (_, n) => ask(`2001:4860:4860:1::${n + 1}`))
      expect(await taken(asks)).toBe(10)
      for (const address of ["2001:4860:4860:2::1", "8.8.4.4"]) expect((await ask(address)).status).toBe(200)
    })

    test("is the visitor's own when handlers call one another within the server", async () => {
      const throughTwo = (address: string) => {
        let event = app.visit(undefined, "/", address)
        for (const path of ["/b", "/c"]) {
          const inner = app.visit(undefined, path)
          linkRequest(inner.request, event)
          event = inner
        }
        return app.limitGuest(event)
      }
      for (let n = 0; n < 10; n++) await throughTwo("8.8.8.8")
      await expect(throughTwo("8.8.8.8")).rejects.toMatchObject({ status: 429 })
      expect((await ask("8.8.8.8")).status).toBe(429)
      await throughTwo("8.8.4.4")
      expect(await counts()).toEqual([1, 10])
    })

    test("keeps no address, and no hash of one that can be tried without the key", async () => {
      await ask("8.8.8.8")
      await createGuestLimit({ server: "fake", database: db, key: () => "other", now: () => app.state.now })(
        app.visit(undefined, "/", "8.8.8.8"),
      )
      const rows = await db().sql<{ address: string }>`select address from polar_guests`
      expect(new Set(rows.map(({ address }) => address)).size).toBe(2)
      const plain = await sha256Hex("8.8.8.8")
      for (const { address } of rows) expect(address).not.toBe(plain)
      expect(JSON.stringify(rows)).not.toContain("8.8")
    })

    test("is gone a day later", async () => {
      await app.sync()
      await ask("8.8.8.8")
      await app.sync(DAY + 1)
      expect(await counts()).toEqual([])
    })
  })

  describe("a guest", () => {
    test("buys without a customer, comes back to the page of the call, and no customer is made for them here", async () => {
      const url = await start("handbook", { to: "/thanks", back: "/books" })
      expect((await data()).checkouts[0]).toMatchObject({
        externalCustomerId: null,
        email: null,
        name: null,
        ip: "8.8.8.8",
      })
      expect(await back(`${ORIGIN}/_hamur/polar/return?checkout_id=${keyOf(url)}`)).toBe("/books")
      const location = await pay(url)
      expect((await guests()).map(({ paid_at }) => paid_at !== null)).toEqual([true])
      expect(await back(location)).toBe("/thanks")
      expect(await owners()).toEqual([null])
      expect((await guests()).map(({ paid_at }) => paid_at !== null)).toEqual([true])
      await app.sync(20)
      expect(await db().sql`select id from polar_customers`).toEqual([])
      expect(app.told.map(({ name, payload }) => [name, (payload as { customer: unknown }).customer])).toEqual([
        ["polar.order.paid", null],
      ])
    })

    test("has a checkout of their own, for the same product too", async () => {
      expect(new Set([await start("handbook"), await start("handbook")]).size).toBe(2)
      expect(new Set((await guests()).map(({ customer_id }) => customer_id)).size).toBe(2)
    })

    test("is counted by the address, and a wrong product or path is no guest", async () => {
      await expect(start("nothing")).rejects.toThrow("polar.products")
      await expect(start("handbook", { to: "https://b.test" })).rejects.toThrow("startCheckout: to")
      expect(await counts()).toEqual([])
      for (let n = 0; n < 10; n++) await start("handbook")
      await expect(start("handbook")).rejects.toMatchObject({ status: 429 })
      expect(await counts()).toEqual([10])
      expect((await data()).checkouts).toHaveLength(10)
    })

    test("is only who is not signed in, and only where the call says so", async () => {
      await start("handbook", {}, "u1")
      expect((await data()).checkouts[0]).toMatchObject({ externalCustomerId: "u1" })
      expect([await counts(), await guests()]).toEqual([[], []])
      await expect(start("handbook", { guest: false })).rejects.toMatchObject({ status: 401 })
    })

    test("with the address of a customer buys for that customer", async () => {
      await start("handbook", {}, "u1")
      await buy("handbook", "u1@buyer.test")
      expect(await app.benefits()).toEqual(["handbook"])
    })

    test("comes back to the page of the call when Polar does not answer", async () => {
      const location = await buy("handbook")
      await app.act("fail", 503)
      expect(await back(location)).toBe("/account")
      await app.act("fail", null)
    })

    test("leaves no row 100 days later", async () => {
      await buy("handbook")
      await app.sync(DAY)
      expect(await guests()).toHaveLength(1)
      await app.sync(101 * DAY)
      expect(await guests()).toEqual([])
    })
  })

  describe("claimPurchases", () => {
    test("gives what the address bought, with access at once, and again when it is called again", async () => {
      await buy("pro-monthly")
      await app.act("holdWebhooks")
      expect(await app.benefits()).toBeUndefined()
      expect(await claim("u1", "Guest@BUYER.test")).toBe("claimed")
      expect(await app.benefits()).toEqual(["pro"])
      expect(await owners()).toEqual(["u1"])
      expect(await claim("u1")).toBe("claimed")
    })

    test("answers within the request that asked before", async () => {
      await buy("handbook")
      const event = app.visit("u1")
      expect(await app.access.hasAccess(event, "handbook" as never)).toBe(false)
      await app.claimPurchases(event, { verifiedEmail: EMAIL })
      expect(await app.access.hasAccess(event, "handbook" as never)).toBe(true)
    })

    test("is none for an address that bought nothing, and for one that only looks like it", async () => {
      await buy("handbook")
      for (const email of ["other@buyer.test", "gu_st@buyer.test", "%", "guest@buyer.test ", "GUEST@BUYER.TE\u017ft"])
        expect(await claim("u1", email)).toBe("none")
      expect([await owners(), await app.benefits()]).toEqual([[null], undefined])
    })

    test("is taken when the customer has another ID, and changes nothing", async () => {
      await buy("handbook")
      expect(await claim("u1")).toBe("claimed")
      expect(await claim("u2")).toBe("taken")
      expect([await owners(), await app.benefits(), await app.benefits("u2")]).toEqual([
        ["u1"],
        ["handbook"],
        undefined,
      ])
    })

    test("is taken when the user is another customer already, and changes nothing", async () => {
      await app.act("pay", "u1", "pro-monthly")
      await buy("handbook")
      expect(await claim("u1")).toBe("taken")
      expect([(await owners()).toSorted(), await app.benefits()]).toEqual([[null, "u1"].toSorted(), ["pro"]])
    })

    test("of two who claim at once one gets it", async () => {
      await buy("handbook")
      const answers = await Promise.all([claim("u1"), claim("u2")])
      expect(answers.toSorted()).toEqual(["claimed", "taken"])
      const [owner] = await owners()
      expect(owner).toBe(answers[0] === "claimed" ? "u1" : "u2")
      expect(await app.benefits(owner === "u1" ? "u2" : "u1")).toBeUndefined()
    })

    test("is claimed though the state cannot be read then, which polar:sync does", async () => {
      await buy("handbook")
      await app.act("holdWebhooks")
      app.state.failRead = true
      expect(await claim("u1")).toBe("claimed")
      expect(await app.benefits()).toBeUndefined()
      await app.sync()
      expect(await app.benefits()).toEqual(["handbook"])
    })

    test("needs a customer, and the address as a text", async () => {
      await buy("handbook")
      await expect(claim(undefined)).rejects.toMatchObject({ status: 401 })
      for (const options of [undefined, {}, { verifiedEmail: "" }, { verifiedEmail: null }])
        await expect(app.claimPurchases(app.visit("u1"), options as ClaimOptions)).rejects.toThrow(
          "claimPurchases: verifiedEmail must be the address the app has proved",
        )
      await expect(claim("..")).rejects.toThrow("the ID of a customer")
      expect(await owners()).toEqual([null])
    })
  })
})

function typeChecks(app: FakeApp) {
  const event = app.visit("u1")
  // @ts-expect-error the address is named as proved
  void app.claimPurchases(event)
  // @ts-expect-error
  void app.claimPurchases(event, {})
  // @ts-expect-error
  void app.claimPurchases(event, { email: EMAIL })
  return app.claimPurchases(event, { verifiedEmail: EMAIL })
}

test("claimPurchases cannot be called without the proved address", () => {
  expect(typeof typeChecks).toBe("function")
})
