import { test, afterEach, beforeEach, expect } from "bun:test"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
import { onEachDatabase } from "../../test/databases.ts"
import { isActionFailure } from "hamur/server"
import { forgetUnused } from "./seat-claims.ts"
import { unavailable } from "./request.ts"
const products = {
  team: { interval: "month", per: "seat", benefits: ["pro"] },
  pass: { per: "seat", benefits: ["book"] },
} as const
const alice = { id: "alice", email: "alice@buyer.test" }
const bob = { id: "bob", email: "bob@buyer.test" }
const config = { team: { ...products.team, benefits: ["pro"] }, pass: { ...products.pass, benefits: ["book"] } }
let app: FakeApp
const payer = () => app.visit("company")
const list = () => app.teamSeats.getSeats(payer())
const give = async (person: { id?: string; email: string }, invite?: true) => {
  const seat = await app.teamSeats.assignSeat(payer(), "team", person, { invite })
  if (isActionFailure(seat)) throw new Error(JSON.stringify(seat.data))
  return seat
}
beforeEach(async () => {
  app = await fakeApp({ products: config })
  await app.act("pay", "company", "team")
  await app.settle()
})
afterEach(async () => app.close())
test("one seat across clicks, a stale revoke after reuse and another payer", async () => {
  const first = await give(alice)
  await app.settle()
  expect(await app.access.hasAccess(app.visit("alice"), "pro")).toBe(true)
  expect(await give(alice)).toEqual(first)
  expect(await app.teamSeats.assignSeat(payer(), "team", bob)).toMatchObject({ data: { reason: "full" } })
  expect((await list())[0]).toMatchObject({ free: 0, total: 1, seats: [first] })
  await app.teamSeats.revokeSeat(app.visit("other"), first.id)
  expect((await list())[0]?.free).toBe(0)
  await app.teamSeats.revokeSeat(payer(), first.id)
  const second = await give(bob)
  expect(second.id.split(".")[0]).toBe(first.id.split(".")[0])
  expect(second.id).not.toBe(first.id)
  await app.teamSeats.revokeSeat(payer(), first.id)
  await app.settle()
  expect((await list())[0]?.seats).toEqual([second])
  expect(await app.access.hasAccess(app.visit("bob"), "pro")).toBe(true)
  expect(await app.access.hasAccess(app.visit("alice"), "pro")).toBe(false)
  await app.deleteCustomer("bob")
  await app.settle()
  expect((await list())[0]?.free).toBe(1)
})
test("the verified address binds a claimed place, never an address alone", async () => {
  const first = await give({ email: alice.email })
  expect(first).toMatchObject({ status: "claimed", user: null })
  await app.settle()
  expect(await app.access.hasAccess(app.visit(alice.id), "pro")).toBe(false)
  expect(await app.claimPurchases(app.visit(alice.id), { verifiedEmail: alice.email })).toBe("claimed")
  expect(await app.access.hasAccess(app.visit(alice.id), "pro")).toBe(true)
})
test("an invite can be resent, and waiting for Polar is shared by the app", async () => {
  const pending = await give({ email: alice.email }, true)
  expect(pending.status).toBe("pending")
  expect(await give({ email: alice.email }, true)).toEqual(pending)
  expect(app.calls.some((c) => c.endsWith("/resend"))).toBe(true)
  app.state.beforeCall = (verb, path) => {
    if (verb === "POST" && path.endsWith("resend")) throw unavailable("wait", { status: 429 }, 900000)
  }
  const event = payer()
  expect(await app.teamSeats.assignSeat(event, "team", alice, { invite: true })).toMatchObject({
    status: 429,
    data: { reason: "wait", seconds: 900 },
  })
  expect(event.response.headers.get("retry-after")).toBe("900")
  app.state.beforeCall = undefined
  expect(await app.claimPurchases(app.visit(alice.id), { verifiedEmail: alice.email })).toBe("claimed")
  expect((await list())[0]?.seats[0]?.status).toBe("pending")
  await app.sync(16)
  await app.settle()
  expect((await list())[0]?.seats[0]?.status).toBe("claimed")
  expect(await app.access.hasAccess(app.visit(alice.id), "pro")).toBe(true)
})
test("a claim does not revive a removed invitation after a rate limit", async () => {
  const pending = await give({ email: alice.email }, true)
  app.state.beforeCall = (verb, path) => {
    if (verb === "POST" && path.endsWith("resend")) throw unavailable("wait", { status: 429 }, 900000)
  }
  await app.teamSeats.assignSeat(payer(), "team", alice, { invite: true })
  app.state.beforeCall = undefined
  await app.claimPurchases(app.visit(alice.id), { verifiedEmail: alice.email })
  await app.teamSeats.revokeSeat(payer(), pending.id)
  await app.sync(16)
  expect((await list())[0]?.seats).toEqual([])
})
test("an unbound grant survives cleanup until 100 days without access", async () => {
  await give({ email: alice.email })
  await app.settle()
  const row = () => app.db.first`select user_id from polar_members where email=${alice.email}`
  const at = (days: number) => forgetUnused(app.db, "fake", new Date(app.state.now + days * 86400000))
  await at(0)
  await at(101)
  expect(await row()).toBeDefined()
  await app.act("cancel", "company", { now: true })
  await app.settle()
  expect(await list()).toEqual([])
  await at(102)
  await at(201)
  expect(await row()).toBeDefined()
  await at(203)
  expect(await row()).toBeUndefined()
})
test("oldest one-time purchase first and no second seat for one person", async () => {
  for (let i = 0; i < 2; i++) {
    await app.act("pay", "company", "pass")
    app.state.now += 10000
  }
  const first = await app.teamSeats.assignSeat(payer(), "pass", alice)
  expect(await app.teamSeats.assignSeat(payer(), "pass", alice)).toEqual(first)
  expect((await list()).filter((g) => g.product === "pass").map((g) => g.free)).toEqual([0, 1])
})
test("a non-paying member can claim an invite, but cannot manage seats", async () => {
  await app.close()
  app = await fakeApp({
    products: config,
    customerFile: async (event) => ({
      id: "company",
      member: { id: event.request.headers.get("x-user") },
      pays: event.request.headers.get("x-user") === "company",
    }),
  })
  await app.act("pay", "company", "team")
  const pending = await give({ email: alice.email }, true)
  const member = app.visit(alice.id)
  await expect(app.teamSeats.getSeats(member)).rejects.toMatchObject({ status: 403 })
  await expect(app.teamSeats.assignSeat(member, "team", bob)).rejects.toMatchObject({ status: 403 })
  await expect(app.teamSeats.revokeSeat(member, pending.id)).rejects.toMatchObject({ status: 403 })
  expect(await app.claimPurchases(member, { verifiedEmail: alice.email })).toBe("claimed")
  await app.settle()
  expect(await app.access.hasAccess(app.visit(alice.id), "pro")).toBe(true)
})
onEachDatabase("hamur_polar_seat_bindings", (db) => {
  test("only one of two simultaneous claimers receives both seats", async () => {
    const instance = await fakeApp({ db: db(), products: config })
    try {
      for (const product of ["pass", "team"]) {
        await instance.act("pay", "company", product)
        await instance.teamSeats.assignSeat(
          instance.visit("company"),
          product,
          { email: alice.email },
          { invite: true },
        )
      }
      await Promise.all(
        ["a", "b"].map((id) => instance.claimPurchases(instance.visit(id), { verifiedEmail: alice.email })),
      )
      await instance.settle()
      const seats = (await instance.teamSeats.getSeats(instance.visit("company"))).flatMap((g) => g.seats)
      expect(seats).toHaveLength(2)
      expect(seats.every((s) => s.status === "claimed" && s.user !== null && s.user === seats[0]?.user)).toBe(true)
      const readers = await Promise.all(["a", "b"].map((id) => instance.access.hasAccess(instance.visit(id), "pro")))
      expect(readers.filter(Boolean)).toHaveLength(1)
    } finally {
      await instance.close()
    }
  })
})

const pauseAfterRemoval = () => {
  app.state.beforeCall = (verb, path) => {
    if (verb === "POST" && path === "/v1/customer-seats") throw unavailable("wait", { status: 429 }, 900000)
  }
}
const claimAlice = () => app.claimPurchases(app.visit(alice.id), { verifiedEmail: alice.email })
test("retry a replacement if the seat assignment is rate limited", async () => {
  await give({ email: alice.email }, true)
  pauseAfterRemoval()
  expect(await app.teamSeats.assignSeat(payer(), "team", alice)).toMatchObject({ status: 429 })
  app.state.beforeCall = undefined
  await app.sync(16)
  expect((await list())[0]?.seats[0]).toMatchObject({ status: "claimed", user: alice.id })
})
test("an interrupted removal resumes from intent", async () => {
  await give({ email: alice.email }, true)
  app.state.afterRemoval = () => {
    throw unavailable("offline", {})
  }
  await claimAlice().catch(() => {})
  app.state.afterRemoval = undefined
  await app.sync(6)
  expect((await list())[0]?.seats[0]).toMatchObject({ status: "claimed", user: alice.id })
})
test("drop pending claims on removal", async () => {
  const seat = await give({ email: alice.email }, true)
  pauseAfterRemoval()
  await claimAlice()
  app.state.beforeCall = undefined
  await app.teamSeats.revokeSeat(payer(), seat.id)
  await app.sync(16)
  expect((await list())[0]?.free).toBe(1)
})
test("claim a second invitation by address", async () => {
  const seat = await give(alice)
  await app.teamSeats.revokeSeat(payer(), seat.id)
  await give({ email: alice.email }, true)
  expect(await claimAlice()).toBe("claimed")
  expect((await list())[0]?.seats[0]).toMatchObject({ status: "claimed", user: alice.id })
})
test("an old first seat cannot hold up an assignment", async () => {
  const time = new Date(app.state.now - 3600000)
  await app.db
    .run`insert into polar_checkouts(server,customer_id,product,seat_user,paid_at,to_path,back_path,expires_at) values('fake','other','team','other',${time},'/','/',${time})`
  expect(await give(alice)).toMatchObject({ status: "claimed" })
})

test("warn when a replacement has no place left", async () => {
  await give({ email: alice.email }, true)
  pauseAfterRemoval()
  await claimAlice()
  app.state.beforeCall = undefined
  const group = (await list())[0]!
  await app.call("POST", "/v1/customer-seats", {
    body: { subscription_id: group.id, email: bob.email, immediate_claim: true },
  })
  await app.sync(16)
  await app.sync()
  expect(app.logs.filter((record) => JSON.stringify(record).includes("HAMUR_W7238"))).toHaveLength(1)
})
test("one unavailable checkout does not prevent a claim", async () => {
  await give({ email: alice.email }, true)
  pauseAfterRemoval()
  await claimAlice()
  app.state.beforeCall = undefined
  const time = new Date(app.state.now - 3600000)
  await app.db
    .run`insert into polar_checkouts(server,customer_id,product,seat_user,paid_at,to_path,back_path,expires_at,checkout_id,seat_due,seat_email) values('fake','other','team','other',${time},'/','/',${time},'blocked',${time},'other@buyer.test')`
  app.state.silent = (path) => path.endsWith("/blocked")
  await app.sync(16)
  expect((await list())[0]?.seats[0]).toMatchObject({ user: alice.id, status: "claimed" })
})
