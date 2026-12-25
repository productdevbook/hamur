import { test, expect, afterEach } from "bun:test"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E7215 } from "../diagnostics/HAMUR_E7215.ts"
import { isActionFailure } from "hamur/server"
import { onEachDatabase } from "../../test/databases.ts"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import { createAccess } from "./access.ts"
import { createEvents } from "./events.ts"
import { emptyState, type DatedState } from "./state.ts"
import { readCopy, storeState, markDeleted } from "./copy.ts"
import type { PolarCall } from "./request.ts"
import type { ProductName } from "../index.ts"
import type { PolarProduct } from "../types.ts"

const products: Record<string, PolarProduct> = {
  seats: { per: "seat", interval: "month", benefits: ["pro"] },
  pass: { per: "seat", benefits: ["pro"] },
  flat: { benefits: ["pro"] },
}
let app: FakeApp
afterEach(async () => {
  if (app) await app.close()
})

function team(user: string, pays = true) {
  return { id: "team", email: "billing@buyer.test", member: { id: user, email: user + "@buyer.test" }, pays }
}
async function shop() {
  app = await fakeApp({
    products,
    customerFile: async (event) => {
      const id = event.request.headers.get("x-user")
      return id ? team(id, id === "alice") : null
    },
  })
}
async function buy(product: string, seat?: false) {
  const started = await app.checkout.startCheckout(app.visit("alice"), product as ProductName, { seat })
  if (isActionFailure(started)) throw new Error(JSON.stringify(started.data))
  app.state.now += 1000
  const paid = await app.page("checkout", started.to.split("/").at(-1)!, { action: "pay", email: "billing@buyer.test" })
  expect(paid.status).toBe(303)
  return paid.headers.get("location")!
}

test.each(["seats", "pass"])("the first seat of %s is the buyer's, even with no return", async (product) => {
  await shop()
  await buy(product)
  await app.settle()
  await app.settle()
  expect(await app.access.hasAccess(app.visit("alice"), "pro")).toBe(true)
  expect(await app.access.hasAccess(app.visit("bob"), "pro")).toBe(false)
  expect(await app.access.hasAccess({ customer: "team" }, "pro")).toBe(false)
  expect(await app.access.hasAccess({ customer: "alice" }, "pro")).toBe(true)
  expect(await app.access.hasAccess({ customer: "other", member: "alice" }, "pro")).toBe(false)
  expect((await app.access.getBilling(app.visit("bob"))).subscriptions).toEqual([])
  expect(app.told.filter((e) => e.name === "polar.access.granted").map((e) => e.payload)).toEqual([
    { customer: "team", member: "alice", benefit: "pro" },
  ])
  await app.deleteCustomer("alice")
  expect(await app.access.hasAccess({ customer: "team", member: "alice" }, "pro")).toBe(false)
  await app.settle()
})

test("a buyer comes back before the webhook and a late delivery cannot restore a revoked seat", async () => {
  await shop()
  await app.act("holdWebhooks")
  const url = await buy("pass")
  await app.checkout.comeBack(app.visit("alice", url))
  expect((await app.access.getBilling(app.visit("alice"))).access).toEqual(["pro"])
  const result = await app.call("GET", "/v1/orders/")
  if (!result.ok) throw new Error("orders")
  const order = (result.data as { items: { id: string }[] }).items[0]!.id
  const list = await app.call("GET", "/v1/customer-seats", { query: { order_id: order } })
  if (!list.ok) throw new Error("seats")
  const seat = (list.data as { seats: { id: string }[] }).seats[0]!.id
  await app.call("DELETE", "/v1/customer-seats/" + seat)
  await app.act("releaseWebhooks", { twice: true })
  await app.settle()
  expect(await app.access.hasAccess(app.visit("alice"), "pro")).toBe(false)
})

test("seat false, a flat plan and the spending boundary", async () => {
  await shop()
  await buy("seats", false)
  await app.settle()
  expect(await app.access.hasAccess(app.visit("alice"), "pro")).toBe(false)
  await buy("flat")
  await app.settle()
  expect(await app.access.hasAccess(app.visit("bob"), "pro")).toBe(true)
  await expect(app.checkout.startCheckout(app.visit("bob"), "pass" as ProductName)).rejects.toMatchObject({
    status: 403,
  })
  await expect(app.portal.changePlan(app.visit("bob"), "seats" as ProductName)).rejects.toMatchObject({ status: 403 })
  await expect(
    app.checkout.startCheckout(app.visit(undefined), "pass" as ProductName, { guest: true }),
  ).rejects.toThrow("guest")
  expect(isActionFailure(await app.portal.openPortal(app.visit("bob")))).toBe(true)
})

test("a team needs an explicit spending decision", async () => {
  app = await fakeApp({ products, customerFile: async () => ({ ...team("bob"), pays: undefined }) })
  await expect(app.access.hasAccess(app.visit("bob"), "pro")).rejects.toThrow("true or false beside member")
})

onEachDatabase("hamur_polar_members", (db) => {
  test("unsettled, mixed, settled and lost grants are scoped by member", async () => {
    let reads = 0,
      calls = 0
    let down = true
    const names = { products, meters: [] }
    const keys = {
      server: "fake" as const,
      names,
      now: () => Date.now(),
      database: () =>
        new Proxy(db(), {
          get(target, property) {
            if (property === "first" || property === "sql" || property === "run") reads++
            return Reflect.get(target, property, target)
          },
        }),
    }
    const state = (second: number, grants: string[]): DatedState => ({
      asOf: new Date(1000 * second),
      polarId: "payer",
      state: {
        ...emptyState(),
        benefits: grants.map((grant) => ({ grant, member: "m", user: "alice", benefit: "pro" })),
      },
    })
    const call: PolarCall = async (_, path) => {
      calls++
      if (down) throw new Error("offline")
      if (path === "/v1/benefit-grants/")
        return {
          ok: true,
          at: new Date(),
          data: {
            items: ["flat", "seat"].map((id) => ({
              id,
              customer_id: "payer",
              is_granted: true,
              order_id: id,
              member_id: "m",
              member: { id: "m", customer_id: "payer", role: "owner", external_id: "alice" },
            })),
          },
        }
      const id = path.split("/").at(-1)
      return { ok: true, at: new Date(), data: { id, customer_id: "payer", seats: id === "seat" ? 1 : null } }
    }
    const told: unknown[] = []
    const events = createEvents({
      ...keys,
      call,
      settle: 0,
      log: () => {
        throw new Error("unexpected log")
      },
      emit: async (name, payload) => {
        told.push([name, payload])
      },
      later: (work) => work(),
    })
    const access = createAccess({
      ...keys,
      store: events.store,
      read: async () => {
        throw new Error("remote read")
      },
      customerFile: undefined,
      sessionUser: undefined,
    })
    const opens = (member: string) => access.hasAccess({ customer: "team", member }, "pro")
    await events.store("team", state(1, ["seat", "flat"]))
    reads = 0
    expect(await opens("alice")).toBe(true)
    expect(reads).toBe(1)
    expect(await opens("bob")).toBe(false)
    expect(told).toEqual([])
    down = false
    await events.store("team", state(2, ["seat", "flat"]))
    expect(await opens("bob")).toBe(true)
    const before = calls
    await events.store("team", state(3, ["seat"]))
    expect(calls).toBe(before)
    expect(await opens("alice")).toBe(true)
    expect(await opens("bob")).toBe(false)
    expect(told).toContainEqual(["polar.access.revoked", { customer: "team", benefit: "pro", member: null }])
    await events.store("team", state(4, []))
    expect(told).toContainEqual(["polar.access.revoked", { customer: "team", benefit: "pro", member: "alice" }])
  })
  test("an ordinary shop reads the old copy unchanged with just the link and copy reads", async () => {
    let reads = 0
    const old = { ...emptyState(), benefits: [{ grant: "g", benefit: "pro" }] }
    const data = { state: old, polarId: "ordinary", asOf: new Date(5000) }
    await storeState(db(), "fake", "ordinary", data)
    const keys = {
      server: "fake" as const,
      names: { products: { flat: products.flat! }, meters: [] },
      now: () => 1,
      database: () =>
        new Proxy(db(), {
          get(target, property) {
            if (property === "first" || property === "sql" || property === "run") reads++
            return Reflect.get(target, property, target)
          },
        }),
    }
    let calls = 0
    const remote = async (): Promise<never> => {
      calls++
      throw new Error("asked Polar")
    }
    const events = createEvents({
      ...keys,
      call: remote,
      settle: 0,
      emit: remote,
      later: () => {},
      log: () => {
        throw new Error("unexpected log")
      },
    })
    const access = createAccess({
      ...keys,
      read: remote,
      store: events.store,
      customerFile: undefined,
      sessionUser: undefined,
    })
    expect(await access.hasAccess({ customer: "ordinary" }, "pro")).toBe(true)
    expect(reads).toBe(2)
    reads = 0
    await events.store("ordinary", { ...data, asOf: new Date(6000) })
    expect(reads).toBe(2) // read the row and update it
    expect(calls).toBe(0)
    expect((await readCopy(db(), "fake", "ordinary")).state).toEqual(old)
  })
})

test("sync gives a personal buyer the first seat without a return or webhook", async () => {
  app = await fakeApp({ products })
  await app.act("holdWebhooks")
  await buy("pass")
  expect(await app.access.hasAccess({ customer: "alice" }, "pro")).toBe(false)
  await app.sync(20)
  await app.sync()
  expect(await app.access.hasAccess({ customer: "alice" }, "pro")).toBe(true)
  expect(app.told.filter((e) => e.name === "polar.access.granted").map((e) => e.payload)).toEqual([
    { customer: "alice", member: "alice", benefit: "pro" },
  ])
})

test("another intent cannot take the open checkout, nor can a failed assignment open access", async () => {
  await shop()
  await app.act("holdWebhooks")
  const opened = await app.checkout.startCheckout(app.visit("alice"), "pass" as ProductName)
  if (isActionFailure(opened)) throw new Error("opening")
  expect(await app.checkout.startCheckout(app.visit("alice"), "pass" as ProductName, { seat: false })).toMatchObject({
    data: { reason: "busy" },
  })
  const url = await buy("pass")
  app.state.afterLookup = async (path) => {
    if (path.endsWith("/members")) await app.act("fail", 429)
  }
  await app.checkout.comeBack(app.visit("alice", url))
  app.state.afterLookup = undefined
  await app.act("fail", null)
  expect(await app.db.first`select name from polar_sync where name='seats'`).toEqual({ name: "seats" })
  expect(await app.access.getBilling(app.visit("alice"))).toMatchObject({ access: [], activating: ["pass"] })
  await app.sync()
  await app.sync()
  expect(await app.access.hasAccess(app.visit("alice"), "pro")).toBe(true)
})

test("the holder has a member portal and deleting the only owner revokes their seat", async () => {
  let pays = true
  app = await fakeApp({ products, customerFile: async () => ({ ...team("alice", pays), email: "alice@buyer.test" }) })
  await buy("seats")
  await app.settle()
  await app.settle()
  expect(await app.access.hasAccess(app.visit("alice"), "pro")).toBe(true)
  pays = false
  expect(isActionFailure(await app.portal.openPortal(app.visit("alice")))).toBe(true)
  await app.deleteCustomer("alice")
  await app.settle()
  expect(app.logs.some((record) => JSON.stringify(record).includes("HAMUR_W7233"))).toBe(true)
  expect((await app.readAt("team")).state.benefits).toEqual([])
})

test("a member portal uses the seat holder even when that person is not a customer", async () => {
  let personal = false
  app = await fakeApp({ products, customerFile: async () => (personal ? { id: "alice" } : team("alice")) })
  await buy("pass")
  await app.settle()
  await app.settle()
  personal = true
  const session = await app.portal.openPortal(app.visit("alice"))
  if (isActionFailure(session)) throw new Error(session.data.reason)
  const response = await app.page("portal", session.to.split("/").at(-1)!)
  expect(await response.text()).toContain("Benefits")
})

test("adoption keeps the app ID on the seat, even though the buyer is known by another ID", async () => {
  app = await fakeApp({ products })
  await app.call("POST", "/v1/customers/", { body: { external_id: "outside", email: "alice@buyer.test" } })
  await app.settle()
  await app.claimPurchases(app.visit("alice"), { verifiedEmail: "alice@buyer.test", adopt: () => true })
  await buy("seats")
  await app.settle()
  await app.settle()
  expect(await app.access.hasAccess({ customer: "alice" }, "pro")).toBe(true)
  expect(app.told.filter((e) => e.name === "polar.access.granted").map((e) => e.payload)).toEqual([
    { customer: "alice", member: "alice", benefit: "pro" },
  ])
})

test("grant resolution follows the webhook answer, never overtakes a revocation and cannot restore a deleted member", async () => {
  await shop()
  const db = app.db
  const jobs: Array<() => Promise<void>> = []
  let calls = 0
  const call: PolarCall = async () => {
    calls++
    return {
      ok: true,
      at: new Date(),
      data: {
        items: [
          {
            id: "g",
            customer_id: "payer",
            member_id: "m",
            member: { id: "m", customer_id: "payer", role: "member", external_id: "alice" },
            manually_granted_at: "now",
            is_granted: true,
          },
        ],
      },
    }
  }
  const events = createEvents({
    database: () => db,
    server: "fake",
    names: { products, meters: [] },
    settle: 0,
    log: () => {
      throw new Error("unexpected log")
    },
    now: () => 1,
    call,
    emit: async () => {
      throw new Error("no event expected")
    },
    later: (job) => void jobs.push(job),
  })
  const state = { ...emptyState(), benefits: [{ grant: "g", member: "m", user: "alice", benefit: "pro" }] }
  await events.store("team", { polarId: "payer", state, asOf: new Date(1000) }, true)
  expect(calls).toBe(0)
  expect(await app.access.hasAccess({ customer: "team", member: "alice" }, "pro")).toBe(true)
  await events.store("team", { polarId: "payer", state: emptyState(), asOf: new Date(2000) })
  await jobs.shift()!()
  expect(calls).toBe(0)
  expect(await app.access.hasAccess({ customer: "team", member: "alice" }, "pro")).toBe(false)
  await markDeleted(db, "fake", "alice", new Date(3000), true)
  await db.run`delete from polar_members where user_id='alice'`
  await events.store("team", { polarId: "payer", state, asOf: new Date(4000) })
  expect(calls).toBe(1)
  expect(await app.access.hasAccess({ customer: "team", member: "alice" }, "pro")).toBe(false)
  expect(await db.first`select member_id from polar_members where ended_at is not null and due_at is not null`).toEqual(
    { member_id: "m" },
  )
  expect(jobs).toHaveLength(0)
})

test("the old copy stays open during the switch, then a flat subscription becomes a seat without changing the grant ID", async () => {
  await shop()
  const db = app.db
  const old = { ...emptyState(), benefits: [{ grant: "g", benefit: "pro" }] }
  const keys = { server: "fake" as const, names: { products, meters: [] }, now: () => 1, database: () => db }
  await storeState(db, "fake", "team", { state: old, asOf: new Date(1), polarId: "payer" })
  let calls = 0
  const call: PolarCall = async (_, path) => {
    calls++
    if (calls === 1) throw new Error("offline")
    if (path !== "/v1/benefit-grants/") throw new Error("the state has the subscription")
    return {
      ok: true,
      at: new Date(),
      data: {
        items: [
          {
            id: "g",
            customer_id: "payer",
            member_id: "m",
            member: { id: "m", customer_id: "payer", external_id: "alice", role: "owner" },
            subscription_id: "s",
            is_granted: true,
          },
        ],
      },
    }
  }
  const events = createEvents({
    ...keys,
    call,
    settle: 0,
    log: () => {
      throw new Error("unexpected log")
    },
    emit: async () => {},
    later: (work) => work(),
  })
  const store = (at: number, seats: number | null) =>
    events.store("team", {
      asOf: new Date(at),
      polarId: "payer",
      state: {
        ...old,
        benefits: [{ ...old.benefits[0]!, member: "m", user: "alice" }],
        subscriptions: [
          {
            id: "s",
            product: "flat",
            status: "active",
            amount: 100,
            currency: "usd",
            interval: "month",
            periodEnd: "2030-01-01",
            trialEnd: null,
            cancelled: false,
            endsAt: null,
            seats,
          },
        ],
      },
    })
  const opens = (member: string) => app.access.hasAccess({ customer: "team", member }, "pro")
  await store(2, null)
  expect(await opens("bob")).toBe(true)
  await store(3, null)
  await store(4, null)
  expect(calls).toBe(2)
  expect(await opens("bob")).toBe(true)
  await store(5, 1)
  expect(calls).toBe(3)
  expect(await opens("bob")).toBe(false)
  expect(await opens("alice")).toBe(true)
})

test("the holder of one seat does not make the team own the flat product", async () => {
  await shop()
  await buy("pass")
  await app.settle()
  await app.settle()
  expect(await app.access.hasAccess(app.visit("bob"), "pro")).toBe(false)
  await buy("flat")
  await app.settle()
  expect(await app.access.hasAccess(app.visit("bob"), "pro")).toBe(true)
})

test("a personal refresh sees the loss of a seat before the webhook", async () => {
  await shop()
  await buy("seats")
  await app.settle()
  await app.settle()
  const who = { customer: "alice" }
  expect(await app.access.hasAccess(who, "pro")).toBe(true)
  await app.act("holdWebhooks")
  await app.act("failPayment", "team")
  app.state.now += 6000
  expect((await app.access.refreshBilling(who)).access).toEqual([])
})

test("a seat assigned during a payment failure gives access only after payment", async () => {
  await shop()
  await buy("seats", false)
  await app.settle()
  await app.act("failPayment", "team")
  const answer = await app.call("GET", "/v1/subscriptions/")
  if (!answer.ok) throw new Error("subscriptions")
  const id = (answer.data as { items: { id: string }[] }).items[0]!.id
  const assigned = await app.call("POST", "/v1/customer-seats", {
    body: { subscription_id: id, email: "alice@buyer.test", external_member_id: "alice", immediate_claim: true },
  })
  expect(assigned.ok).toBe(true)
  expect((await app.readAt("team")).state.benefits).toHaveLength(0)
})

test("the last owner at Polar can have a stale member role in the copy", async () => {
  app = await fakeApp({ products, customerFile: async () => ({ ...team("alice"), email: "alice@buyer.test" }) })
  await buy("seats")
  await app.settle()
  await app.settle()
  await app.db.run`update polar_members set owner=0 where user_id='alice'`
  await app.deleteCustomer("alice")
  await app.settle()
  expect((await app.readAt("team")).state.benefits).toEqual([])
  expect(JSON.stringify(app.logs)).toContain("HAMUR_W7233")
})

const missing = (scope: string) => new DiagnosticError(HAMUR_E7215, { request: "Polar", scope })
test.each(["now", "sync"])("a missing member scope leaves an account deletion independent (%s)", async (when) => {
  await shop()
  await buy("pass")
  await app.settle()
  await app.settle()
  await app.act("pay", "other", "seats")
  await app.settle()
  await markDeleted(app.db, "fake", "alice", new Date(app.state.now), true)
  app.state.beforeCall = (method, path) => {
    if (method === "DELETE" && path.includes("/members/")) throw missing("members:write")
  }
  await app.deleteCustomer("other")
  if (when === "sync") {
    app.stop()
    await expect(app.sync()).rejects.toThrow("members:write")
  } else await app.settle()
  expect(JSON.stringify(app.logs)).toContain("members:write")
  expect((await app.call("GET", "/v1/customers/external/other")).ok).toBe(false)
})

test.each(["full", "ended", "other", "email"])(
  "a first seat that cannot be assigned stops trying (%s)",
  async (why) => {
    app = await fakeApp({ products, customerFile: async () => ({ ...team("alice"), email: "alice@buyer.test" }) })
    await app.act("holdWebhooks")
    await buy("seats")
    const data = (await Bun.file(app.file).json()) as {
      members: { id: string; customer_id: string; external_id: string }[]
      subscriptions: { id: string }[]
    }
    const owner = data.members[0]!
    if (why === "email") {
      owner.external_id = "former"
      await Bun.write(app.file, JSON.stringify(data))
    } else if (why === "full") {
      const result = await app.call("POST", "/v1/customer-seats", {
        body: {
          subscription_id: data.subscriptions[0]!.id,
          external_member_id: "bob",
          email: "bob@buyer.test",
          immediate_claim: true,
        },
      })
      expect(result.ok).toBe(true)
    } else {
      await app.db
        .run`insert into polar_members(server,member_id,customer_id,polar_id,user_id,owner,ended_at) values('fake',${owner.id},'team',${owner.customer_id},'bob',1,${why === "ended" ? new Date(app.state.now) : null})`
    }
    await app.sync(20)
    expect(await app.db.first`select seat_user,seat_due,seat_email from polar_checkouts`).toEqual({
      seat_user: null,
      seat_due: null,
      seat_email: null,
    })
    await app.sync(20)
    expect(app.logs.filter((record) => JSON.stringify(record).includes("HAMUR_W7234"))).toHaveLength(1)
    expect(app.synced.filter((call) => call === "POST /v1/customer-seats").length).toBeLessThanOrEqual(1)
  },
)

test("a member's grant neither blocks the team's flat checkout nor completes its activation", async () => {
  await shop()
  await buy("seats")
  await app.settle()
  await app.settle()
  expect(await app.access.hasAccess(app.visit("alice"), "pro")).toBe(true)
  await app.act("holdWebhooks")
  const url = await buy("flat")
  const data = (await Bun.file(app.file).json()) as { grants: { member?: string }[] }
  data.grants = data.grants.filter((g) => g.member)
  await Bun.write(app.file, JSON.stringify(data))
  app.state.slept.length = 0
  await app.checkout.comeBack(app.visit("alice", url))
  expect(app.state.slept.length).toBeGreaterThan(0)
  expect((await app.access.getBilling(app.visit("alice"))).activating).toContain("flat")
})

test("a missing grant scope is reported once across customers and later resolution still works", async () => {
  await shop()
  app.state.beforeCall = (_, path) => {
    if (path === "/v1/benefit-grants/") throw missing("benefits:read")
  }
  for (const id of ["team", "other"]) {
    await app.act("pay", id, "flat")
    await app.settle()
  }
  expect(app.logs.filter((record) => JSON.stringify(record).includes("benefits:read"))).toHaveLength(1)
  expect(await app.access.hasAccess(app.visit("bob"), "pro")).toBe(false)
  app.state.beforeCall = undefined
  await app.sync(20)
  expect(await app.access.hasAccess(app.visit("bob"), "pro")).toBe(true)
})

test.each(["personal", "team"])("a later seat held by the owner names only a known person (%s)", async (kind) => {
  if (kind === "team") await shop()
  else app = await fakeApp({ products })
  await buy("seats", false)
  await app.settle()
  const data = (await Bun.file(app.file).json()) as { members: { id: string }[]; subscriptions: { id: string }[] }
  const answer = await app.call("POST", "/v1/customer-seats", {
    body: { subscription_id: data.subscriptions[0]!.id, member_id: data.members[0]!.id, immediate_claim: true },
  })
  if (!answer.ok) throw new Error("seat")
  await app.settle()
  await app.settle()
  const payload = { customer: "alice", member: "alice", benefit: "pro" }
  const expected = kind === "team" ? [] : [payload]
  expect(app.told.filter((e) => e.name === "polar.access.granted").map((e) => e.payload)).toEqual(expected)
  await app.call("DELETE", "/v1/customer-seats/" + (answer.data as { id: string }).id)
  await app.settle()
  await app.settle()
  expect(app.told.filter((e) => e.name === "polar.access.revoked").map((e) => e.payload)).toEqual(expected)
})

test("an interrupted sync leaves the next membership unclaimed", async () => {
  await shop()
  const stop = new AbortController()
  const time = new Date(app.state.now)
  for (let n = 0; n < 2; n++) {
    await app.db
      .run`insert into polar_members(server,member_id,customer_id,polar_id,user_id,owner,ended_at,due_at) values('fake',${crypto.randomUUID()},'team',${crypto.randomUUID()},${String(n)},0,${time},${time})`
  }
  let attempts = 0
  app.state.beforeCall = (method, path) => {
    if (method === "DELETE" && path.includes("/members/")) {
      attempts++
      stop.abort()
    }
  }
  await app.sync(5, stop.signal)
  expect(attempts).toBe(1)
  expect(await app.db.sql`select member_id from polar_members where due_at=${time}`).toHaveLength(1)
})

test("an existing invitation for the buyer finishes assignment without claiming the seat", async () => {
  await shop()
  await app.act("holdWebhooks")
  const url = await buy("pass")
  const data = (await Bun.file(app.file).json()) as { orders: { id: string }[] }
  const invite = await app.call("POST", "/v1/customer-seats", {
    body: { order_id: data.orders[0]!.id, external_member_id: "alice", email: "alice@buyer.test" },
  })
  expect(invite).toMatchObject({ ok: true, data: { status: "pending" } })
  await app.checkout.comeBack(app.visit("alice", url))
  expect(await app.db.first`select seat_user,seat_due,seat_email from polar_checkouts`).toEqual({
    seat_user: null,
    seat_due: null,
    seat_email: null,
  })
  await app.sync(20)
  expect(app.synced).not.toContain("GET /v1/customer-seats")
  expect(await app.access.hasAccess(app.visit("alice"), "pro")).toBe(false)
  expect(isActionFailure(await app.checkout.startCheckout(app.visit("alice"), "pass" as ProductName))).toBe(false)
})

test.each([400, 422])("the first seat is settled on a permanent %i", async (status) => {
  await shop()
  await app.act("holdWebhooks")
  await buy("seats")
  app.state.seatRefusal = status
  await app.sync(20)
  await app.sync(20)
  expect(await app.db.first`select seat_user from polar_checkouts`).toEqual({ seat_user: null })
  expect(app.logs.filter((record) => JSON.stringify(record).includes("HAMUR_W7234"))).toHaveLength(1)
})
test("bind only unowned members", async () => {
  app = await fakeApp({ products })
  await app.act("pay", "alice", "flat")
  await app.settle()
  expect(await app.claimPurchases(app.visit("bob"), { verifiedEmail: "alice@buyer.test" })).toBe("taken")
})
test.each(["seats", "pass"])("removing a first seat settles a retry for %s", async (product) => {
  await shop()
  await buy(product)
  await app.settle()
  const event = app.visit("alice")
  const group = (await app.teamSeats.getSeats(event))[0]!
  const seat = group.seats[0]!
  await app.db.run`update polar_checkouts set seat_user='alice',seat_email='alice@buyer.test',seat_due=${new Date(0)}`
  await app.teamSeats.revokeSeat(event, seat.id)
  const query = product === "pass" ? { order_id: group.id } : { subscription_id: group.id }
  expect(await app.call("GET", "/v1/customer-seats", { query })).toMatchObject({
    data: { seats: [{ status: "revoked", member_id: null }] },
  })
  expect(await app.db.first`select seat_user from polar_checkouts`).toEqual({ seat_user: null })
  await app.sync(10)
  expect((await app.teamSeats.getSeats(event))[0]?.free).toBe(1)
})

test("removing another occupant preserves a buyer waiting for the first seat", async () => {
  await shop()
  await app.act("holdWebhooks")
  await buy("seats")
  const event = app.visit("alice")
  const group = (await app.teamSeats.getSeats(event))[0]!
  const answer = await app.call("POST", "/v1/customer-seats", {
    body: { subscription_id: group.id, email: "bob@buyer.test", external_member_id: "bob", immediate_claim: true },
  })
  expect(answer.ok).toBe(true)
  const seat = (await app.teamSeats.getSeats(event))[0]!.seats[0]!
  await app.teamSeats.revokeSeat(event, seat.id)
  expect(await app.db.first`select seat_user from polar_checkouts`).toEqual({ seat_user: "alice" })
  await app.sync(20)
  expect((await app.teamSeats.getSeats(event))[0]?.seats[0]?.user).toBe("alice")
})
