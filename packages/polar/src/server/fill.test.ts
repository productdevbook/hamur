import { afterEach, beforeEach, expect, test } from "bun:test"
import { readFile, writeFile } from "node:fs/promises"
import { onEachDatabase } from "../../test/databases.ts"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import { createError } from "../../../hamur/src/server/index.ts"
import type { FakeCustomer, FakeData } from "../fake/data.ts"

const DAY = 86_400_000

onEachDatabase("hamur_polar_fill", (db) => {
  let app: FakeApp

  beforeEach(async () => {
    for (const table of ["customers", "products", "checkouts", "events", "sync"])
      await db().exec(`delete from polar_${table}`)
    app = await fakeApp({ db: db() })
  })
  afterEach(() => app.close())

  /** Does at Polar what no webhook tells of. */
  async function unheard(work: () => Promise<unknown>): Promise<void> {
    await app.act("holdWebhooks")
    await work()
    await app.act("releaseWebhooks", { drop: true })
    await app.settle()
  }

  /** Gives Polar `count` customers who have nothing, older than all others. */
  async function people(count: number, fields: (at: number) => Partial<FakeCustomer> = () => ({})): Promise<void> {
    await app.act("holdWebhooks")
    const data = JSON.parse(await readFile(app.file, "utf8")) as FakeData
    const customers = Array.from({ length: count }, (_, at) => ({
      id: crypto.randomUUID(),
      createdAt: new Date(app.state.now - 30 * DAY + at).toISOString(),
      externalId: `c${at}`,
      email: `c${at}@buyer.test`,
      name: null,
      metadata: {},
      deletedAt: null,
      ...fields(at),
    }))
    data.customers.unshift(...customers)
    data.held = false
    await writeFile(app.file, JSON.stringify(data))
  }

  const all = (minutes = 0) => app.sync(minutes, undefined, true)
  const statesRead = () => app.synced.filter((call) => call.startsWith("GET state ")).map((call) => call.slice(10))
  const listed = () => app.synced.filter((call) => call === "GET /v1/customers/").length
  const rows = async () =>
    Number((await db().first<{ n: number | string }>`select count(*) as n from polar_customers`)!.n)
  const unread = async () =>
    Number((await db().first<{ n: number | string }>`select count(*) as n from polar_customers where as_of is null`)!.n)
  const places = async () =>
    (await db().sql<{ name: string }>`select name from polar_sync where name like 'fill:%'`).map(({ name }) => name)

  test("every customer of Polar is read, those with a subscription first, over as many runs as it takes", async () => {
    await unheard(async () => {
      for (const id of ["u1", "u2", "u3"]) await app.act("pay", id, "pro-monthly")
      await app.act("failPayment", "u3")
    })
    app.state.now += 4 * DAY
    await people(230)
    expect(await all()).toEqual({ read: 100, unread: 0, stopped: false })
    expect(statesRead().slice(0, 3).toSorted()).toEqual(["u1", "u2", "u3"])
    expect(await rows()).toBe(233)
    expect(await app.isDue()).toBe(true)
    await app.sync()
    await app.sync()
    expect(statesRead().toSorted()).toEqual([...new Set(statesRead())].toSorted())
    expect(await unread()).toBe(0)
    expect(await app.benefits("u1")).toEqual(["pro"])
    expect(await app.benefits("u3")).toEqual([])
    expect(await places()).toEqual([])
    expect(await app.isDue()).toBe(false)
  })

  test("a list that was stopped goes on a page before where it was, and one that ended begins anew", async () => {
    await unheard(() => app.act("pay", "u1", "pro-monthly"))
    await people(1150)
    await all()
    expect(listed()).toBe(10)
    expect(await places()).toEqual(["fill:all:10"])
    await all()
    expect(listed()).toBe(14)
    expect(await rows()).toBe(1151)
    expect(await places()).toEqual([])
    await all()
    expect(listed()).toBe(24)
  })

  test("a list begun while the one before it is still being read finds who came since", async () => {
    await people(150)
    await all()
    expect(await unread()).toBe(50)
    await people(1, () => ({ externalId: "late", email: "late@buyer.test" }))
    await all(1)
    await app.sync(1)
    expect(statesRead()).toContain("late")
    expect(await unread()).toBe(0)
  })

  test("a clock days ahead of Polar's, which has whoever was read due again at once, keeps nobody from a turn", async () => {
    await unheard(() => app.act("pay", "u1", "pro-monthly"))
    const { state } = await app.readAt("u1")
    await people(230)
    app.state.answerState = async () => {
      app.state.now += 10
      return { state, polarId: undefined, asOf: new Date(app.state.now - 2 * DAY) }
    }
    await all()
    await app.sync(1)
    await app.sync(1)
    expect(await unread()).toBe(0)
  })

  test("a list that Polar does not answer is told as stopped, and the next run goes on with it", async () => {
    await unheard(() => app.act("pay", "u1", "pro-monthly"))
    await people(120)
    let asked = 0
    app.state.silent = (path) => path === "/v1/customers/" && ++asked === 3
    expect(await all()).toEqual({ read: 101, unread: 0, stopped: true }) // The waiting buyer and the first 100 others.
    expect(await app.benefits()).toEqual(["pro"])
    expect(await places()).toEqual(["fill:all:2"])
    app.state.silent = undefined
    await app.sync()
    expect(await unread()).toBe(0)
    expect(await rows()).toBe(121)
    expect(await places()).toEqual([])
  })

  test("two runs at once list each page once", async () => {
    await unheard(() => app.act("pay", "u1", "pro-monthly"))
    await people(250)
    await all()
    app.synced.length = 0
    await all()
    await Promise.all([app.sync(0), app.sync(0)])
    expect(statesRead().toSorted()).toEqual([...new Set(statesRead())].toSorted())
    expect(await rows()).toBe(251)
  })

  test("what a customer had before the app knew them is no news, and what changes after that is", async () => {
    await unheard(async () => {
      await app.act("pay", "u1", "pro-monthly")
      await app.act("pay", "u2", "pro-monthly")
    })
    app.state.now += 4 * DAY
    await all()
    expect(await app.benefits("u1")).toEqual(["pro"])
    expect(app.told).toEqual([])
    await app.act("pay", "u1", "handbook")
    await app.act("cancel", "u2", { now: true })
    await app.settle()
    expect(app.told.map(({ name, payload }) => [name, (payload as { benefit?: string }).benefit])).toEqual([
      ["polar.order.paid", undefined],
      ["polar.access.granted", "handbook"],
      ["polar.access.revoked", "pro"],
    ])
  })

  test("a customer who buys while the list waits to be read is told of", async () => {
    await people(1)
    app.state.answerState = () => Promise.reject(createError({ status: 503 }))
    await all()
    expect(await unread()).toBe(1)
    await app.act("holdWebhooks")
    await app.act("pay", "c0", "pro-monthly")
    app.state.answerState = undefined
    await app.act("releaseWebhooks", { drop: true })
    await app.settle()
    await app.sync(60)
    await app.sync(5)
    expect(app.told.map(({ name }) => name).toSorted()).toEqual(["polar.access.granted", "polar.order.paid"])
  })

  test("a customer whose state is from after the list began is not read again, an older one is", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("pay", "u2", "pro-monthly")
    await app.settle()
    app.state.now += 60_000
    await all()
    expect(statesRead().toSorted()).toEqual(["u1", "u2"])
    app.synced.length = 0
    await app.sync()
    expect(statesRead()).toEqual([])
  })

  test("a guest, a deleted customer and an ID no address can hold keep nobody from being read", async () => {
    await unheard(() => app.act("pay", "u1", "pro-monthly"))
    app.state.now += 4 * DAY
    await people(
      4,
      (at) =>
        [
          { externalId: null },
          { externalId: "." },
          { externalId: ".." },
          { deletedAt: new Date(app.state.now).toISOString() },
        ][at]!,
    )
    expect(await all()).toEqual({ read: 1, unread: 0, stopped: false })
    expect(statesRead()).toEqual(["u1"])
    expect(await app.isDue()).toBe(false)
  })

  test("an ID longer than a key of MySQL is left out there and keeps nobody from being read", async () => {
    const long = "x".repeat(300)
    await people(2, (at) => ({ externalId: at === 0 ? long : "c1" }))
    await all()
    expect(statesRead().toSorted()).toEqual(db().dialect === "mysql" ? ["c1"] : ["c1", long])
    expect(await app.isDue()).toBe(false)
  })
})
