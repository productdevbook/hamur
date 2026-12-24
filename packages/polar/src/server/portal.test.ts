import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { readFile, writeFile } from "node:fs/promises"
import type { HamurRedirect } from "hamur/app"
import { isActionFailure, type ActionFailure, type HamurEvent } from "hamur/server"
import { diagnostic } from "hamur/server/internal"
import { fakeApp, ORIGIN, type FakeApp } from "../../test/fake-app.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"
import { HAMUR_E7212 } from "../diagnostics/HAMUR_E7212.ts"

const SUBSCRIPTIONS = "GET /v1/subscriptions/"
const STATE = "GET state"

let app: FakeApp
let logged: string[] = []
const spies: Array<ReturnType<typeof spyOn>> = []
beforeEach(async () => {
  logged = []
  for (const method of ["log", "info", "warn", "error", "debug"] as const)
    spies.push(spyOn(console, method).mockImplementation((...line: unknown[]) => void logged.push(line.join(" "))))
  app = await fakeApp({ baseURL: "/shop/" })
})
afterEach(async () => {
  await app.close()
  for (const spy of spies.splice(0)) spy.mockRestore()
  expect(logged.join("\n")).not.toMatch(/polar_cst_|\/fake\/|buyer\.test/)
})

const shown = (answer: HamurRedirect | ActionFailure<object>): unknown =>
  isActionFailure(answer)
    ? { status: answer.status, ...(answer.data as object) }
    : [answer.status, answer.to, answer.external ?? false]

const ACCOUNT = [303, "/account", false]
const change = async (product: string, event: HamurEvent = app.visit("u1")) =>
  shown(await app.portal.changePlan(event, product as never))
const plans = async (): Promise<Array<string | null>> =>
  (await app.copy())?.subscriptions.map(({ product }) => product) ?? []

const stored = async (): Promise<any> => JSON.parse(await readFile(app.file, "utf8"))
const sold = async (): Promise<any[]> => (await stored()).subscriptions

describe("openPortal", () => {
  /** The token of the portal that opens for `user`. */
  async function open(user = "u1"): Promise<string> {
    const event = app.visit(user)
    const answer = await app.portal.openPortal(event)
    if (isActionFailure(answer)) throw new Error("no portal")
    expect([answer.status, answer.external]).toEqual([303, true])
    expect(event.response.headers.get("cache-control")).toBe("private, no-store")
    const url = String(answer.to)
    expect(url).toStartWith(`${ORIGIN}/shop/_hamur/polar/fake/portal/`)
    return url.slice(url.lastIndexOf("/") + 1)
  }

  test("opens a new session each time, whose way back is the account page", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const first = await open()
    expect(await open()).not.toBe(first)
    expect(await (await app.page("portal", first)).text()).toContain(`href="${ORIGIN}/shop/account"`)
  })

  test("cancels there at the end of the period, and access stays until then", async () => {
    await app.act("pay", "u1", "pro-monthly")
    const portal = await open()
    const id = (await app.copy())!.subscriptions[0]!.id
    await app.page("portal", portal, { action: "cancel", subscription: id })
    const { subscriptions } = await app.access.getBilling(app.visit("u1"))
    expect(subscriptions[0]).toMatchObject({ status: "active", renewsAt: null, endsAt: expect.any(String) })
    expect(await app.benefits()).toEqual(["pro"])
    await app.act("renew", "u1")
    expect(await app.benefits()).toEqual([])
  })

  test("is none for someone Polar does not know, and a 401 for a visitor without a customer", async () => {
    expect(shown(await app.portal.openPortal(app.visit("u9")))).toEqual({ status: 409, reason: "none" })
    await expect(app.portal.openPortal(app.visit(undefined))).rejects.toMatchObject({ status: 401 })
  })

  test("is an error when Polar refuses it for another reason", async () => {
    await app.act("fail", 422)
    await expect(app.portal.openPortal(app.visit("u1"))).rejects.toMatchObject({ status: 422 })
  })
})

describe("changePlan", () => {
  test("moves the subscription, stores what Polar says after and leads to the account page", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("holdWebhooks")
    expect(await change("team-monthly")).toEqual(ACCOUNT)
    expect(app.calls).toEqual([
      SUBSCRIPTIONS,
      expect.stringMatching(/^PATCH \/v1\/subscriptions\/[\da-f-]{36}$/),
      STATE,
    ])
    expect([await plans(), await app.benefits()]).toEqual([["team-monthly"], ["pro", "team"]])
  })

  test("has the customer read again within a minute, since what it reads can be old", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("holdWebhooks")
    await app.act("lag", { state: 1 })
    const due = async () => {
      const row = await app.db.first<{ check_at: string }>`select check_at from polar_customers where id = ${"u1"}`
      return Date.parse(row!.check_at) - app.state.now
    }
    expect(await due()).toBeGreaterThan(3_600_000)
    await change("pro-monthly")
    expect(await due()).toBeGreaterThan(3_600_000)
    await change("pro-yearly")
    expect([await plans(), await due()]).toEqual([["pro-monthly"], 60_000])
  })

  test("changes nothing for the plan the customer has", async () => {
    await app.act("pay", "u1", "pro-monthly")
    expect(await change("pro-monthly")).toEqual(ACCOUNT)
    expect(app.calls).toEqual([SUBSCRIPTIONS, STATE])
  })

  test("undoes a change that the copy does not know yet", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("holdWebhooks")
    await app.act("lag", { state: 1 })
    await change("pro-yearly")
    expect(await plans()).toEqual(["pro-monthly"])
    expect(await change("pro-monthly")).toEqual(ACCOUNT)
    expect(await sold()).toMatchObject([{ product: "pro-monthly" }])
  })

  const plan = async (pending: object) => {
    const data = await stored()
    data.subscriptions[0].pending = pending
    await writeFile(app.file, JSON.stringify(data))
  }

  test.each([
    { seats: 5 },
    { units: 2 },
    { discount_id: crypto.randomUUID() },
    { discount_unset: true },
    { catalog_migration_id: crypto.randomUUID() },
  ])("is busy while the seller's own change waits too: %p", async (fields) => {
    await app.act("pay", "u1", "pro-monthly")
    await plan({ product: "pro-yearly", fields })
    for (const product of ["pro-monthly", "team-monthly"])
      expect(await change(product)).toEqual({ status: 409, reason: "busy" })
    expect(await change("pro-yearly")).toEqual(ACCOUNT)
    await plan({ product: null, fields })
    expect(await change("pro-yearly")).toEqual({ status: 409, reason: "busy" })
    expect(await change("pro-monthly")).toEqual(ACCOUNT)
    expect(app.calls.filter((call) => call.startsWith("PATCH"))).toEqual([])
    expect((await sold())[0].pending).toEqual({ product: null, fields })
  })

  test("takes back a change that waits for the next period, and does not ask for it twice", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await plan({ product: "pro-yearly" })
    const patches = () => app.calls.filter((call) => call.startsWith("PATCH")).length
    expect(await change("pro-yearly")).toEqual(ACCOUNT)
    expect(patches()).toBe(0)
    expect(await change("pro-monthly")).toEqual(ACCOUNT)
    expect(patches()).toBe(1)
    const [subscription] = await sold()
    expect([subscription.product, subscription.pending]).toEqual(["pro-monthly", undefined])
  })

  test("is cancelled for a plan that ends with its period, until the portal resumes it", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("cancel", "u1")
    for (const product of ["pro-yearly", "pro-monthly"])
      expect(await change(product)).toEqual({ status: 409, reason: "cancelled" })
    expect(app.calls).toEqual([SUBSCRIPTIONS, SUBSCRIPTIONS])
    expect(await plans()).toEqual(["pro-monthly"])
    const [{ id }] = await sold()
    await app.answer("PATCH", `/v1/subscriptions/${id}`, { cancel_at_period_end: false })
    expect(await change("pro-monthly")).toEqual(ACCOUNT)
  })

  test("is none without a subscription, unpaid after a failed payment and several with more than one", async () => {
    expect(await change("pro-yearly")).toEqual({ status: 409, reason: "none" })
    await app.act("pay", "u1", "handbook")
    expect(await change("pro-yearly")).toEqual({ status: 409, reason: "none" })
    await app.act("pay", "u1", "pro-monthly")
    await app.act("failPayment", "u1")
    expect(await change("pro-yearly")).toEqual({ status: 409, reason: "unpaid" })
    await app.act("pay", "u2", "pro-monthly")
    await app.act("pay", "u2", "team-monthly")
    for (const product of ["pro-yearly", "pro-monthly"])
      expect(await change(product, app.visit("u2"))).toEqual({ status: 409, reason: "several" })
    expect(app.calls.filter((call) => call !== SUBSCRIPTIONS)).toEqual([])
  })

  const move = async (from: string) =>
    shown(await app.portal.changePlan(app.visit("u1"), "pro-yearly" as never, { from: from as never }))

  test("a failed payment on the plan never makes the add-on the plan", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("failPayment", "u1")
    await app.act("pay", "u1", "team-monthly")
    expect(await change("pro-yearly")).toEqual({ status: 409, reason: "several" })
    expect(await move("pro-monthly")).toEqual({ status: 409, reason: "unpaid" })
    expect(app.calls).toEqual([SUBSCRIPTIONS, SUBSCRIPTIONS])
  })

  test("from selects one current product and never falls back to another", async () => {
    await app.act("pay", "u1", "team-monthly")
    expect(await move("pro-monthly")).toEqual({ status: 409, reason: "none" })
    await app.act("pay", "u1", "pro-monthly")
    const [addon, plan] = await sold()
    expect(await move("pro-monthly")).toEqual(ACCOUNT)
    expect(app.calls.filter((call) => call.startsWith("PATCH"))).toEqual([`PATCH /v1/subscriptions/${plan.id}`])
    expect((await sold())[0]).toEqual(addon)
  })

  test("from still refuses two subscriptions to the same product", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await app.act("pay", "u1", "pro-monthly")
    expect(await move("pro-monthly")).toEqual({ status: 409, reason: "several" })
    expect(app.calls).toEqual([SUBSCRIPTIONS])
  })

  test("from must name a configured subscription product", async () => {
    await expect(move("other-app")).rejects.toThrow("HAMUR_E7212")
    await expect(move("handbook")).rejects.toThrow("HAMUR_E7201")
    expect(app.calls).toEqual([])
  })

  /** Has the first subscription be one of another app of the organization. */
  const elsewhere = async () => {
    const data = await stored()
    data.subscriptions[0].product = "other-app"
    await writeFile(app.file, JSON.stringify(data))
  }

  test("never changes the subscription of another app, which is none here", async () => {
    await app.act("pay", "u1", "pro-monthly")
    await elsewhere()
    expect(await change("pro-yearly")).toEqual({ status: 409, reason: "none" })
    await app.act("failPayment", "u1")
    expect(await change("pro-yearly")).toEqual({ status: 409, reason: "none" })
    expect(app.calls.filter((call) => call.startsWith("PATCH"))).toEqual([])
    expect(await sold()).toMatchObject([{ product: "other-app" }])
  })

  test("changes the one of this app beside one of another", async () => {
    await app.act("pay", "u1", "team-monthly")
    await elsewhere()
    await app.act("pay", "u1", "pro-monthly")
    expect(await change("pro-yearly")).toEqual(ACCOUNT)
    expect((await sold()).map(({ product }) => product)).toEqual(["other-app", "pro-yearly"])
  })

  test("is payment for a 402 and busy for a 409, and the plan stays", async () => {
    await app.act("pay", "u1", "pro-monthly")
    app.state.failPatch = 402
    expect(await change("pro-yearly")).toEqual({ status: 402, reason: "payment" })
    app.state.failPatch = 409
    expect(await change("pro-yearly")).toEqual({ status: 409, reason: "busy" })
    expect(await plans()).toEqual(["pro-monthly"])
    expect(app.calls).not.toContain(STATE)
  })

  test("needs a customer and a listed subscription", async () => {
    await expect(change("pro-yearly", app.visit(undefined))).rejects.toMatchObject({ status: 401 })
    await expect(change("pro")).rejects.toThrow(
      diagnostic(HAMUR_E7212, {
        call: "changePlan",
        name: '"pro"',
        list: "polar.products",
        known: "pro-monthly, pro-yearly, team-monthly, handbook",
      }),
    )
    await expect(change("handbook")).rejects.toThrow(
      diagnostic(HAMUR_E7201, {
        subject: "changePlan: product",
        expected: "a product with an interval",
        shown: '"handbook"',
      }),
    )
    expect(app.calls).toEqual([])
  })
})
