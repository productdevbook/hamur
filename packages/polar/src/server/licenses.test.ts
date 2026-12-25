import { afterEach, beforeEach, test, expect } from "bun:test"
import { isActionFailure } from "hamur/server"
import { fakeApp, type FakeApp } from "../../test/fake-app.ts"
let app: FakeApp
beforeEach(async () => {
  app = await fakeApp()
})
afterEach(async () => app.close())
const name = "handbook"
const who = { customer: "u1" }
async function buy(activations?: number) {
  await app.act("benefit", name, { license: { activations, usage: 10 } })
  await app.act("pay", "u1", name)
  await app.settle()
  const event = app.visit("u1")
  const rows = await app.licenses.getLicenses(event)
  expect(rows).toHaveLength(1)
  expect(event.response.headers.get("cache-control")).toBe("private, no-store")
  expect(rows[0]).toMatchObject({
    benefit: name,
    status: "granted",
    usage: 0,
    activationLimit: activations ?? null,
    usageLimit: 10,
    activations: [],
  })
  return rows[0]!.key
}
test("a device is required before counting, even when every place is taken", async () => {
  const key = await buy(1)
  const { getLicenses, checkLicense, activateLicense, deactivateLicense } = app.licenses
  const need = { data: { reason: "activation" } }
  expect(await checkLicense(name, key, { use: 2 })).toMatchObject(need)
  const conditions = { device: "first" }
  const result = await activateLicense(name, key, { label: "Laptop", conditions, meta: { os: "linux" } })
  if (isActionFailure(result) || !result.activation) throw new Error("expected an activation")
  const { activation } = result
  expect(result).toMatchObject({ customer: "u1", usage: 0 })
  expect(await checkLicense(name, key)).toMatchObject(need)
  expect(await activateLicense(name, key, { label: "Other" })).toMatchObject({ data: { reason: "limit" } })
  expect(await checkLicense(name, key, { activation, conditions: { device: "other" } })).toMatchObject({
    data: { reason: "invalid" },
  })
  expect(await checkLicense(name, key, { activation, conditions, use: 3 })).toMatchObject({ usage: 3, activation })
  expect(await checkLicense(name, key, { activation, conditions, use: 8 })).toMatchObject({ data: { reason: "usage" } })
  expect((await getLicenses(who))[0]).toMatchObject({ usage: 3, activations: [{ id: activation, label: "Laptop" }] })
  await deactivateLicense(key, activation)
  await deactivateLicense(key, activation)
  expect(await checkLicense(name, key, { activation, conditions })).toMatchObject({ data: { reason: "invalid" } })
  expect((await getLicenses(who))[0]?.activations).toEqual([])
})
test("another benefit takes neither usage nor a place, another buyer sees no key", async () => {
  const key = await buy(1)
  const { getLicenses, checkLicense, activateLicense } = app.licenses
  const calls = app.calls.length
  expect(await getLicenses({ customer: "u2" })).toEqual([])
  expect(await getLicenses({ customer: "u1", member: "u2" })).toEqual([])
  expect(app.calls).toHaveLength(calls)
  const bad = { data: { reason: "invalid" } }
  expect(await activateLicense("pro", key, { label: "Wrong" })).toMatchObject(bad)
  expect(await checkLicense("pro", key, { use: 1 })).toMatchObject(bad)
  expect(await activateLicense(name, "unknown", { label: "Lost" })).toMatchObject(bad)
  expect((await getLicenses(who))[0]).toMatchObject({ usage: 0, activations: [] })
  expect(await activateLicense(name, key, { label: "Mine" })).toMatchObject({ customer: "u1" })
  expect(await activateLicense("pro", key, { label: "Wrong" })).toMatchObject(bad)
  expect(app.calls.filter((c) => c.startsWith("GET /v1/benefits/external/pro"))).toHaveLength(1)
})
test("a key without places counts once, and stops working after a refund", async () => {
  const key = await buy()
  const { getLicenses, checkLicense } = app.licenses
  expect(await checkLicense(name, key, { use: 10 })).toMatchObject({ usage: 10, activation: null })
  expect(await checkLicense(name, key)).toMatchObject({ usage: 10 })
  await app.act("refund", "u1", name, { revoke: true })
  await app.settle()
  expect(await getLicenses(who)).toEqual([])
  expect(await checkLicense(name, key)).toMatchObject({ data: { reason: "invalid" } })
})

test("a place gives its key only to the current holder", async () => {
  const team = await fakeApp({ products: { team: { interval: "month", per: "seat", benefits: ["pro"] } } })
  try {
    await team.act("benefit", "pro", { license: { activations: 1 } })
    await team.act("pay", "company", "team")
    await team.settle()
    const payer = () => team.visit("company")
    const give = (id: string) => team.teamSeats.assignSeat(payer(), "team", { id, email: id + "@buyer.test" })
    const place = await give("alice")
    if (isActionFailure(place)) throw new Error("expected a place")
    await team.settle()
    const { getLicenses, checkLicense } = team.licenses
    const [first] = await getLicenses(team.visit("alice"))
    expect(first?.benefit).toBe("pro")
    expect(await getLicenses(payer())).toEqual([])
    expect(await getLicenses(team.visit("bob"))).toEqual([])
    await team.teamSeats.revokeSeat(payer(), place.id)
    await give("bob")
    await team.settle()
    expect(await getLicenses(team.visit("alice"))).toEqual([])
    const [second] = await getLicenses(team.visit("bob"))
    expect(second?.benefit).toBe("pro")
    expect(second?.key).not.toBe(first!.key)
    expect(await checkLicense("pro", first!.key)).toMatchObject({ data: { reason: "invalid" } })
  } finally {
    await team.close()
  }
})
