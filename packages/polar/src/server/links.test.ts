import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { isActionFailure } from "hamur/server"
import { onEachDatabase } from "../../test/databases.ts"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import type { CheckoutOptions } from "./checkout.ts"
import type { ClaimOptions } from "./claim.ts"

/** The external ID another app of the organization gave, whose user has the address of u1. */
const OTHER = "other-7"
const EMAIL = "u1@buyer.test"
const HOUR = 60

onEachDatabase("hamur_polar_links", (db) => {
  let app: FakeApp
  beforeEach(async () => {
    for (const table of ["customers", "checkouts", "events", "usage", "sync", "links"])
      await db().exec(`delete from polar_${table}`)
    app = await fakeApp({ db: db() })
    await app.call("POST", "/v1/customers/", { body: { external_id: OTHER, email: EMAIL } })
    await app.settle()
  })
  afterEach(async () => {
    await app.close()
    expect(JSON.stringify(app.logs)).not.toContain("buyer.test")
  })

  interface Data {
    customers: Array<{ externalId: string | null; email: string; name: string | null; deletedAt: string | null }>
    subscriptions: Array<{ id: string; createdAt: string; product: string; status: string }>
    usage: Array<{ externalCustomerId: string }>
  }
  const data = (): Promise<Data> => Bun.file(app.file).json()
  const customers = async () => (await data()).customers.filter(({ deletedAt }) => deletedAt === null)
  const adopt = () => true
  const claim = (user = "u1", options: Partial<ClaimOptions> = { adopt }) =>
    app.claimPurchases(app.visit(user), { verifiedEmail: EMAIL, ...options })
  const start = async (product: string, user = "u1", options?: CheckoutOptions) => {
    const answer = await app.checkout.startCheckout(app.visit(user), product as never, options)
    return isActionFailure(answer) ? answer.data : String(answer.to)
  }
  const pay = async (url: unknown) => {
    app.state.now += 1_000
    await app.page("checkout", String(url).slice(String(url).lastIndexOf("/") + 1), { action: "pay" })
    await app.settle()
  }
  const billing = (user = "u1") => app.access.getBilling(app.visit(user))
  const links = () => db().sql`select id, customer from polar_links`

  test("without adopt, or when it says no, the customer of another app stays taken", async () => {
    const asked: string[] = []
    const refuse = (id: string) => {
      asked.push(id)
      return false
    }
    expect([await claim("u1", {}), await claim("u1", { adopt: refuse })]).toEqual(["taken", "taken"])
    expect([asked, await links(), await start("pro-monthly")]).toEqual([
      [OTHER],
      [],
      { reason: "email", problem: "taken" },
    ])
    await expect(claim("u1", { adopt: true as never })).rejects.toThrow("claimPurchases: adopt must be a function")
  })

  test("a linked user buys, is let in, changes the plan and is told of under the app's ID", async () => {
    expect(await claim()).toBe("claimed")
    expect(await claim("u1", {})).toBe("claimed")
    await pay(await start("pro-monthly"))
    expect(await billing()).toMatchObject({ access: ["pro"], subscriptions: [{ product: "pro-monthly" }] })
    expect(await app.access.hasAccess({ customer: "u1" }, "pro" as never)).toBe(true)
    expect(await app.access.hasAccess(app.visit("u2"), "pro" as never)).toBe(false)
    expect(app.told.map(({ name, payload }) => [name, (payload as { customer: string }).customer]).toSorted()).toEqual([
      ["polar.access.granted", "u1"],
      ["polar.order.paid", "u1"],
    ])
    expect(await start("pro-monthly")).toEqual({ reason: "subscribed", product: "pro-monthly" })
    await app.portal.changePlan(app.visit("u1"), "team-monthly" as never)
    app.state.now += 60_000
    expect((await app.access.refreshBilling(app.visit("u1"))).access.toSorted()).toEqual(["pro", "team"] as never)
    expect(String(((await app.portal.openPortal(app.visit("u1"))) as { to: unknown }).to)).toContain("/portal/")
    await app.usage.trackUsage(app.visit("u1"), "api-calls" as never)
    await app.settle()
    expect(app.ingested[0]!.events[0]).toHaveProperty("customer_id", expect.any(String))
    expect((await data()).usage.map(({ externalCustomerId }) => externalCustomerId)).toEqual([OTHER])
  })

  test("a checkout leaves the address and the name of the other app's customer", async () => {
    await claim()
    app.state.email = "new@buyer.test"
    await pay(await start("handbook"))
    expect(await customers()).toMatchObject([{ externalId: OTHER, email: EMAIL, name: null }])
    expect((await billing()).access).toEqual(["handbook"] as never)
  })

  test("a customer is linked to one user, and a user with purchases to nobody", async () => {
    const answers = await Promise.all([claim("u1"), claim("u2")])
    expect(answers.toSorted()).toEqual(["claimed", "taken"])
    expect(await links()).toHaveLength(1)
    await db().exec("delete from polar_links")
    await app.act("pay", "u3", "handbook")
    expect([await claim("u3"), await links()]).toEqual(["taken", []])
  })

  test("the customer of a user who bought here is taken whatever adopt says", async () => {
    app.state.email = EMAIL
    await start("handbook", OTHER)
    expect([await claim(), await links()]).toEqual(["taken", []])
  })

  test("a claim that finishes after the account was deleted leaves no link to settle", async () => {
    await app.act("pay", OTHER, "pro-yearly")
    await app.settle()
    const result = await claim("u1", {
      async adopt() {
        await app.deleteCustomer("u1")
        await app.settle()
        return true
      },
    })
    expect(result).toBe("taken")
    await app.sync()
    expect(await links()).toEqual([])
    expect((await data()).subscriptions.map(({ status }) => status)).toEqual(["active"])
  })

  test("a linked account is deleted locally without asking Polar to delete a customer", async () => {
    await claim()
    await app.deleteCustomer("u1")
    await app.settle()
    expect(app.calls.filter((call) => call.startsWith("DELETE "))).toEqual([])
    await expect(start("handbook")).rejects.toMatchObject({ status: 401 })
  })

  test("an order whose listener retries after the link ends has no account", async () => {
    await claim()
    app.state.listener = async (name) => {
      if (name === "polar.order.paid") throw new Error("offline")
    }
    await pay(await start("handbook"))
    await app.deleteCustomer("u1")
    await app.settle()
    await app.sync(HOUR + 1)
    expect(await links()).toEqual([])
    app.state.listener = undefined
    app.told.length = 0
    await app.sync(10)
    expect(app.told).toMatchObject([{ name: "polar.order.paid", payload: { customer: null } }])
  })

  describe("deleting the account", () => {
    beforeEach(async () => {
      await claim()
      app.state.now += 1_000
      await app.act("pay", OTHER, "pro-yearly")
      await app.settle()
    })

    test("ends the access at once and the plan at Polar, and leaves the customer to the other app", async () => {
      expect((await billing()).access).toEqual(["pro"] as never)
      app.told.length = 0
      app.state.now += 1_000
      await app.deleteCustomer("u1")
      expect((await app.access.getBilling({ customer: "u1" })).access).toEqual([])
      await expect(start("handbook")).rejects.toMatchObject({ status: 401 })
      await app.settle()
      expect((await data()).subscriptions.map(({ status }) => status)).toEqual(["canceled"])
      expect((await customers()).map(({ externalId }) => externalId)).toEqual([OTHER])
      expect([app.told, await claim("u2")]).toEqual([[], "taken"])
      await app.sync(HOUR)
      await app.sync(HOUR)
      expect([await links(), await app.isDue()]).toEqual([[], false])
      expect(await claim("u2")).toBe("claimed")
    })

    test("only the plan of this app ends, even on a later page of subscriptions", async () => {
      const file = await data()
      const own = file.subscriptions[0]!
      for (let i = 0; i < 100; i++)
        file.subscriptions.push({
          ...own,
          id: crypto.randomUUID(),
          createdAt: new Date(app.state.now + i + 1).toISOString(),
          product: "other-plan",
        })
      await Bun.write(app.file, JSON.stringify(file))
      app.state.now += 1_000
      await app.deleteCustomer("u1")
      await app.settle()
      expect((await data()).subscriptions.filter(({ status }) => status === "canceled")).toMatchObject([
        { product: "pro-yearly" },
      ])
    })

    test("is done again by polar:sync when Polar is down", async () => {
      await app.act("fail", 503)
      app.state.now += 1_000
      await app.deleteCustomer("u1")
      await app.settle()
      expect((await data()).subscriptions.map(({ status }) => status)).toEqual(["active"])
      await app.act("fail", null)
      await app.sync(15)
      expect((await data()).subscriptions.map(({ status }) => status)).toEqual(["canceled"])
    })

    test("ends a plan whose checkout is paid after it, and warns of the payment", async () => {
      const url = await start("team-monthly", "u1", { additional: true })
      app.state.now += 1_000
      await app.deleteCustomer("u1")
      await app.settle()
      app.told.length = 0
      await pay(url)
      expect(app.told).toMatchObject([{ name: "polar.order.paid", payload: { customer: null } }])
      expect(app.logs.filter(({ msg }) => msg?.includes("W7222"))).toHaveLength(1)
      await app.sync(HOUR)
      expect((await data()).subscriptions.map(({ status }) => status)).toEqual(["canceled", "canceled"])
      expect((await customers()).map(({ externalId }) => externalId)).toEqual([OTHER])
    })
  })

  test("a user whose linked customer the other app deleted buys under their own ID", async () => {
    await claim()
    await app.call("DELETE", `/v1/customers/external/${OTHER}`, { query: { anonymize: true } })
    await app.settle()
    await pay(await start("handbook"))
    expect((await customers()).map(({ externalId }) => externalId)).toEqual(["u1"])
    expect([(await billing()).access, await links()]).toEqual([["handbook"], []] as never)
  })
})
