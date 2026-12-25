import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { onEachDatabase } from "../../test/databases.ts"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"

const DAY = 24 * 60

/** What the fake keeps in its file. */
interface Polar {
  customers: Array<{ id: string; externalId: string | null }>
  checkouts: Array<{ customer: string | null }>
  subscriptions: Array<{ customer: string }>
  grants: Array<{ customer: string }>
  orders: Array<{ createdAt: string }>
}

onEachDatabase("hamur_polar_deletions", (db) => {
  let app: FakeApp
  beforeEach(async () => {
    for (const table of ["customers", "checkouts", "events", "usage", "sync"])
      await db().exec(`delete from polar_${table}`)
    app = await fakeApp({ db: db() })
  })
  afterEach(async () => {
    await app.close()
    expect(JSON.stringify(app.logs)).not.toMatch(/"u1|u1"|u2|buyer\.test/)
  })

  const act = async (method: string, ...args: unknown[]) => {
    app.state.now += 1_000
    await app.act(method, ...args)
    await app.settle()
  }
  const data = (): Promise<{
    customers: Array<{ externalId: string | null; email: string; deletedAt: string | null }>
    subscriptions: Array<{ status: string }>
  }> => Bun.file(app.file).json()
  /** The customers Polar still has. */
  const left = async () =>
    (await data()).customers.filter(({ deletedAt }) => deletedAt === null).map(({ externalId }) => externalId)
  const row = async (id = "u1") => {
    const found = await db().first<{ state: unknown; delete_at: unknown; deleted_at: unknown }>`
      select state, delete_at, deleted_at from polar_customers where id = ${id}`
    return found && { state: found.state, due: found.delete_at !== null, deleted: found.deleted_at !== null }
  }
  const usedBy = async (): Promise<number[]> =>
    ((await data()) as unknown as { usage: Array<{ amount: number }> }).usage.map(({ amount }) => amount)
  const warnings = () => app.logs.filter(({ msg }) => msg?.includes("W7222")).map(({ msg }) => msg)
  const deletes = () => app.synced.filter((call) => call.startsWith("DELETE"))
  const DONE = { due: false, deleted: true }

  test("access ends before the call resolves, and Polar deletes the customer after the answer", async () => {
    await act("pay", "u1", "pro-monthly")
    await act("pay", "u2", "pro-monthly")
    app.state.now += 1_000
    await app.deleteCustomer("u1")
    expect(await app.access.hasAccess(app.visit("u1"), "pro" as never)).toBe(false)
    expect(await app.access.getBilling({ customer: "u1" })).toMatchObject({ access: [], subscriptions: [] })
    expect(await left()).toEqual(["u1", "u2"])
    expect(await row()).toEqual({ state: null, due: true, deleted: true })
    await app.settle()
    expect(await left()).toEqual(["u2"])
    const { customers, subscriptions } = await data()
    expect(JSON.stringify(customers)).not.toContain("u1@")
    expect(subscriptions.map(({ status }) => status)).toEqual(["canceled", "active"])
    await app.sync()
    expect([await row(), await app.benefits("u2"), deletes(), warnings()]).toEqual([
      expect.objectContaining(DONE),
      ["pro"],
      [],
      [],
    ])
  })

  test("an ended trial is revoked before deleting the customer, retrying a failed revoke", async () => {
    await act("endTrial", "u1", "pro-monthly")
    app.state.failPatch = 403
    await app.deleteCustomer("u1")
    await app.settle()
    expect(await left()).toEqual(["u1"])
    expect(await row()).toMatchObject({ due: true, deleted: true })
    app.state.failPatch = undefined
    await app.sync(61)
    expect((await data()).subscriptions.map(({ status }) => status)).toEqual(["canceled"])
    expect(await left()).toEqual([])
    // Revoking sent a state webhook for the deleted account, which schedules one last check.
    await app.sync(5)
    expect(await row()).toMatchObject(DONE)
  })

  test("what the deletion ends is told to nobody", async () => {
    await act("pay", "u1", "handbook")
    app.told.length = 0
    app.state.now += 1_000
    await app.deleteCustomer("u1")
    await app.settle()
    await app.sync()
    expect(app.told).toEqual([])
  })

  test("Polar is asked by polar:sync until it has deleted the customer, or has none", async () => {
    await act("pay", "u1", "handbook")
    await app.act("fail", 503)
    app.state.now += 1_000
    await app.deleteCustomer("u1")
    await app.deleteCustomer("u3")
    await app.settle()
    await app.sync(15)
    expect([await row(), await app.benefits()]).toEqual([{ state: null, due: true, deleted: true }, undefined])
    await app.act("fail", null)
    await app.sync(15)
    expect([await left(), await row(), await row("u3")]).toEqual([
      [],
      expect.objectContaining(DONE),
      expect.objectContaining(DONE),
    ])
    const asked = deletes().length
    await app.sync(15)
    expect(deletes()).toHaveLength(asked)
  })

  test("a deletion that Polar does not do holds up no other", async () => {
    for (const id of ["u1", "u2"]) await act("pay", id, "handbook")
    app.state.now += 1_000
    await app.deleteCustomer("u1")
    app.state.now += 1_000
    await app.deleteCustomer("u2")
    app.stop()
    app.state.silent = (path) => path === "/v1/customers/external/u1"
    await app.sync()
    expect(await left()).toEqual(["u1"])
    app.state.silent = undefined
    await app.sync(15)
    expect(await left()).toEqual([])
  })

  test("a checkout that is paid after the deletion opens nothing, is ended at Polar and warned of once", async () => {
    await act("pay", "u1", "handbook")
    app.state.now += 1_000
    await app.deleteCustomer("u1")
    await app.settle()
    app.told.length = 0
    await app.act("holdWebhooks")
    app.state.now += 1_000
    await app.act("pay", "u1", "pro-monthly")
    await app.act("releaseWebhooks", { twice: true })
    await app.settle()
    expect([await app.benefits(), await left(), await row()]).toEqual([
      undefined,
      ["u1"],
      { state: null, due: true, deleted: true },
    ])
    const { order } = app.told[0]!.payload as { order: string }
    expect(app.told).toEqual([
      { name: "polar.order.paid", payload: expect.objectContaining({ customer: null, product: "pro-monthly" }) },
    ])
    expect(warnings()).toEqual([
      expect.stringContaining(
        `order ${order} was paid for a deleted account: it opens nothing, a subscription it began is cancelled, and the payment is not refunded`,
      ),
    ])
    await app.sync()
    await app.settle()
    expect([await left(), await app.benefits(), await row()]).toEqual([[], undefined, expect.objectContaining(DONE)])
    expect((await data()).subscriptions.map(({ status }) => status)).toEqual(["canceled"])
    for (let n = 0; n < 3; n++) await app.sync(60)
    expect([warnings().length, await left()]).toEqual([1, []])
  })

  test("so is one that only polar:sync hears of", async () => {
    await act("pay", "u1", "handbook")
    await app.sync()
    app.state.now += 1_000
    await app.deleteCustomer("u1")
    await app.settle()
    await app.act("holdWebhooks")
    app.state.now += 1_000
    await app.act("pay", "u1", "pro-monthly")
    await app.act("releaseWebhooks", { drop: true })
    await app.sync(60)
    await app.sync(5)
    expect([warnings().length, await left(), await app.benefits()]).toEqual([1, [], undefined])
  })

  test("a customer that Polar has again after the deletion is deleted a minute later, though no order tells of it", async () => {
    await app.deleteCustomer("u1")
    await app.settle()
    expect(await row()).toMatchObject(DONE)
    const { state } = await app.readAt("u1")
    await app.events.store("u1", { state, polarId: "polar-1", asOf: new Date(app.state.now), deleted: true })
    expect(await row()).toMatchObject(DONE)
    await app.events.store("u1", { state, polarId: "polar-2", asOf: new Date(app.state.now) })
    expect(await row()).toMatchObject({ due: true, deleted: true })
    await app.sync(0)
    expect(deletes()).toEqual([])
    await app.sync(1)
    expect([deletes().length, (await row())?.due]).toEqual([1, false])
  })

  test("an order from before the deletion whose webhook comes after it is no late payment", async () => {
    await app.act("holdWebhooks")
    await app.act("pay", "u1", "handbook")
    app.state.now += 1_000
    await app.deleteCustomer("u1")
    await app.act("releaseWebhooks")
    await app.settle()
    await app.sync()
    expect([warnings(), await app.benefits(), await left()]).toEqual([[], undefined, []])
  })

  test("a session that goes on elsewhere buys nothing for the deleted account", async () => {
    await app.deleteCustomer("u1")
    await app.settle()
    await expect(app.checkout.startCheckout(app.visit("u1"), "handbook" as never)).rejects.toMatchObject({
      status: 401,
    })
    await expect(app.portal.openPortal(app.visit("u1"))).rejects.toMatchObject({ status: 401 })
    await expect(app.claimPurchases(app.visit("u1"), { verifiedEmail: "a@b.test" })).rejects.toMatchObject({
      status: 401,
    })
  })

  test("the row stays 100 days, and longer for as long as Polar has not deleted the customer", async () => {
    await act("pay", "u1", "handbook")
    await app.act("fail", 503)
    await app.deleteCustomer("u1")
    await app.settle()
    await app.sync(101 * DAY)
    expect(await row()).toMatchObject({ due: true })
    await app.act("fail", null)
    await app.sync(60)
    await app.settle()
    expect(await left()).toEqual([])
    await app.sync(DAY)
    expect(await row()).toBeUndefined()
  })

  describe("usage that is not sent yet", () => {
    const track = (amount: number) => app.usage.trackUsage({ customer: "u1" }, "api-calls" as never, { amount })
    const refuse = async () => ({ ok: false, status: 403, type: "Forbidden", detail: "no", at: undefined }) as const

    test("is sent before Polar deletes the customer, in the same request", async () => {
      await act("pay", "u1", "pro-monthly")
      await track(3)
      app.stop()
      await app.deleteCustomer("u1")
      app.state.ingest = async (_events, send) => {
        expect(await left()).toEqual(["u1"])
        return send()
      }
      await app.settle()
      expect([await usedBy(), await left()]).toEqual([[3], []])
    })

    test("holds the deletion until polar:sync has sent it", async () => {
      await act("pay", "u1", "pro-monthly")
      await track(3)
      app.state.ingest = refuse
      await app.settle()
      await app.deleteCustomer("u1")
      await app.settle()
      await app.sync()
      expect([await left(), deletes(), await app.benefits()]).toEqual([["u1"], [], undefined])
      app.state.ingest = undefined
      await app.sync()
      expect([await usedBy(), await left()]).toEqual([[3], []])
      // The state with the usage comes after the deletion, which has Polar asked once more.
      await app.settle()
      await app.sync()
      expect([await usedBy(), await left(), await row()]).toEqual([[3], [], expect.objectContaining(DONE)])
    })

    test("holds it for two hours at most", async () => {
      await act("pay", "u1", "pro-monthly")
      await track(3)
      app.state.ingest = refuse
      await app.deleteCustomer("u1")
      await app.settle()
      await app.sync(119)
      expect(await left()).toEqual(["u1"])
      await app.sync(2)
      expect([await left(), await row()]).toEqual([[], expect.objectContaining(DONE)])
    })

    test("does not hold it once Polar has refused the row for good", async () => {
      await act("pay", "u1", "pro-monthly")
      await track(3)
      app.state.ingest = async (events, send) => {
        events[0]!.metadata = "3"
        return send()
      }
      await app.deleteCustomer("u1")
      await app.settle()
      expect(await left()).toEqual([])
    })
  })

  describe("a checkout that was open at the deletion", () => {
    const start = async () => {
      const answer = await app.checkout.startCheckout(app.visit("u1"), "pro-monthly" as never)
      const url = String((answer as { to: unknown }).to)
      return url.slice(url.lastIndexOf("/") + 1)
    }
    const looks = () => app.synced.filter((call) => call.startsWith("GET /v1/checkouts/")).length
    const change = async (work: (polar: Polar) => void) => {
      // What the app does after its answers has webhooks of its own, and each writes the file.
      for (let n = 0; n < 2; n++) await app.settle()
      const polar = (await data()) as unknown as Polar
      work(polar)
      await Bun.write(app.file, JSON.stringify(polar))
    }
    /** A trial begins on the checkout: Polar makes no order for it, and its webhooks are lost. */
    const beginTrial = async (key: string) => {
      await change(({ checkouts }) => (checkouts[0]!.customer = null))
      await app.act("holdWebhooks")
      const response = await app.page("checkout", key, { action: "pay", email: "u1@buyer.test" })
      expect(response.status).toBe(303)
      await app.act("releaseWebhooks", { drop: true })
      await change((polar) => (polar.orders = []))
      await app.settle()
    }
    const statuses = async () => (await data()).subscriptions.map(({ status }) => status)

    test("a recovered order created before deletion still needs a payment check", async () => {
      await app.sync(0)
      const key = await start()
      const createdAt = new Date(app.state.now).toISOString()
      app.state.now += 1_000
      await app.deleteCustomer("u1")
      await app.settle()
      await change(({ checkouts }) => (checkouts[0]!.customer = null))
      await app.act("holdWebhooks")
      expect((await app.page("checkout", key, { action: "pay", email: "u1@buyer.test" })).status).toBe(303)
      await app.act("releaseWebhooks", { drop: true })
      await change(({ orders }) => (orders[0]!.createdAt = createdAt))
      await app.sync(60)
      expect(warnings()).toEqual([expect.stringContaining("Payment time unknown")])
      expect(app.told.find(({ name }) => name === "polar.order.paid")?.payload).toMatchObject({
        customer: null,
        paidAt: new Date(app.state.now).toISOString(),
      })
      await app.sync(60)
      await app.sync(60)
      expect([looks(), await statuses()]).toEqual([1, ["canceled"]])
    })

    test("is looked at until it is paid, and the trial it began is cancelled", async () => {
      const key = await start()
      await app.sync(60)
      await app.deleteCustomer("u1")
      await app.settle()
      expect(await left()).toEqual([])
      await app.sync(60)
      await app.sync(60)
      await beginTrial(key)
      expect([await left(), await statuses()]).toEqual([["u1"], ["active"]])
      await app.sync(60)
      expect([await left(), await statuses(), await app.benefits()]).toEqual([[], ["canceled"], undefined])
      const asked = looks()
      await app.sync(60)
      expect(looks()).toBe(asked)
    })

    test("so is one that was being made", async () => {
      app.state.afterCheckout = async () => {
        await app.deleteCustomer("u1")
        await app.settle()
      }
      const key = await start()
      await beginTrial(key)
      await app.sync(60)
      expect([await left(), await statuses()]).toEqual([[], ["canceled"]])
    })

    test("has its trial cancelled that Polar gave to the customer it had deleted", async () => {
      const key = await start()
      await app.deleteCustomer("u1")
      await app.settle()
      await beginTrial(key)
      await change((polar) => {
        const [gone, bought] = polar.customers
        polar.customers = [gone!]
        polar.checkouts[0]!.customer = polar.subscriptions[0]!.customer = gone!.id
        for (const grant of polar.grants) if (grant.customer === bought!.id) grant.customer = gone!.id
      })
      await app.sync(60)
      expect(await statuses()).toEqual(["canceled"])
    })

    test("leaves another account what Polar sold to it", async () => {
      const key = await start()
      await app.deleteCustomer("u1")
      await app.settle()
      await beginTrial(key)
      await change(({ customers }) => (customers.at(-1)!.externalId = "u2"))
      await app.sync(60)
      expect([await left(), await statuses()]).toEqual([["u2"], ["active"]])
    })

    test("is given up once it would have expired when Polar does not have it any more", async () => {
      await start()
      await app.deleteCustomer("u1")
      await app.settle()
      await change((polar) => (polar.checkouts = []))
      const due = async () => (await db().sql`select product from polar_checkouts where check_at is not null`).length
      await app.sync(60)
      expect(await due()).toBe(1)
      await app.sync(24 * 60)
      expect(await due()).toBe(0)
    })

    test("is looked at no more once it has expired, and is asked for again when Polar did not answer", async () => {
      await start()
      await app.deleteCustomer("u1")
      await app.settle()
      app.state.silent = (path) => path.startsWith("/v1/checkouts/")
      await app.sync(60)
      app.state.silent = undefined
      const asked = looks()
      await app.sync(15)
      expect(looks()).toBe(asked + 1)
      await app.sync(24 * 60)
      const last = looks()
      for (let n = 0; n < 3; n++) await app.sync(120)
      expect([looks(), await left()]).toEqual([last, []])
      expect(await db().sql`select check_at from polar_checkouts where check_at is not null`).toEqual([])
    })
  })

  test("takes a number, and no ID that cannot stand in an address", async () => {
    await act("pay", "7", "handbook")
    await app.deleteCustomer(7)
    await app.settle()
    expect(await left()).toEqual([])
    for (const id of ["", ".", "..", undefined, null])
      await expect(app.deleteCustomer(id as string)).rejects.toThrow("HAMUR_E7201")
    expect(await db().sql`select id from polar_customers`).toHaveLength(1)
  })
})
