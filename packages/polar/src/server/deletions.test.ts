import { afterEach, beforeEach, expect, test } from "bun:test"
import { onEachDatabase } from "../../test/databases.ts"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"

const DAY = 24 * 60

onEachDatabase("hamur_polar_deletions", (db) => {
  let app: FakeApp
  beforeEach(async () => {
    for (const table of ["customers", "checkouts", "events", "sync"]) await db().exec(`delete from polar_${table}`)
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
