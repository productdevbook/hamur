import { fakePolar } from "@hamur/polar/test"
import { fetch, setup } from "hamur/test"
import type { customer } from "../start/team.ts"
import { beforeEach, expect, expectTypeOf, test } from "bun:test"

test("team IDs cannot collide with numeric user IDs", () => {
  expectTypeOf<ReturnType<typeof customer>["id"]>().toEqualTypeOf<`team:${string}`>()
})

setup({ rootDir: import.meta.dir + "/.." })
beforeEach(() => fakePolar.reset())

const send = (path: string, cookie: string, input: unknown = {}) =>
  fetch(path, {
    method: "POST",
    body: JSON.stringify(input),
    redirect: "manual",
    headers: { cookie, "content-type": "application/json" },
  })

async function logIn(name: string) {
  const answer = await send("/auth/login", "", { email: name + "@buyer.test", password: "analytical-engine" })
  expect(answer.status).toBe(302)
  return answer.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ")
}

const open = (path: string, cookie = "") =>
  fetch(path, { redirect: "manual", headers: { cookie, accept: "text/html" } })
const text = async (path: string, cookie?: string) =>
  (await (await open(path, cookie)).text()).replace(/<!--.*?-->/g, "")
const post = (path: string, cookie: string, fields: Record<string, string> = {}) =>
  fetch(path, { method: "POST", body: new URLSearchParams(fields), redirect: "manual", headers: { cookie } })

/** Presses the button of the form at `index` of a page, as a browser without JavaScript does. */
async function press(page: string, cookie: string, index = 0) {
  const actions = [...(await text(page, cookie)).matchAll(/<form[^>]* action="([^"]+)"/g)]
  return post(actions[index]![1]!.replaceAll("&amp;", "&"), cookie)
}

const below = (address: string) => new URL(address).pathname + new URL(address).search

/** Pays at the checkout that a form led to and comes back to the app. */
async function pay(answer: Response, cookie: string, email: string) {
  expect(answer.status).toBe(303)
  const paid = await post(below(answer.headers.get("location")!), "", { action: "pay", email })
  return fetch(below(paid.headers.get("location")!), { redirect: "manual", headers: { cookie } })
}

test("a signed-in visitor buys the plan and the handbook and manages the plan", async () => {
  expect(await text("/pricing")).toContain("Log in to buy")
  expect((await open("/reports")).headers.get("location")).toBe("/pricing")
  const cookie = await logIn("ada")
  expect(await text("/pricing", cookie)).toContain("$10.00 a month")
  expect(await text("/", cookie)).toContain("Get Pro")
  expect((await press("/account", cookie)).status).toBe(409)

  const back = await pay(await press("/pricing", cookie), cookie, "ada@buyer.test")
  expect([back.status, back.headers.get("location")]).toEqual([303, "/account"])
  expect(await text("/account", cookie)).toContain("pro-monthly, current period ends on ")
  expect(await text("/", cookie)).toContain("Reports")
  expect(await text("/reports", cookie)).toContain("November 2026")
  expect((await open("/handbook", cookie)).headers.get("location")).toBe("/pricing")

  const again = await press("/pricing", cookie)
  expect(again.status).toBe(409)
  expect(await again.text()).toContain("You have a plan already.")

  await pay(await press("/pricing", cookie, 1), cookie, "ada@buyer.test")
  expect(await text("/handbook", cookie)).toContain("Read the numbers")
  expect((await press("/account", cookie)).headers.get("location")).toContain("/portal/")
  await fakePolar.cancel("ada")
  expect(await text("/account", cookie)).toContain("pro-monthly, ends on ")
})

test("a paid handbook awaiting its benefit cannot be bought again", async () => {
  const cookie = await logIn("ada")
  await fakePolar.pay("ada", "handbook", { grant: false })
  expect((await open("/handbook", cookie)).headers.get("location")).toBe("/pricing")
  const again = await press("/pricing", cookie, 1)
  expect(again.status).toBe(409)
  expect(await again.text()).toContain("You have this already.")
})

test("an address that is not confirmed buys nothing", async () => {
  const answer = await press("/pricing", await logIn("grace"))
  expect(answer.status).toBe(409)
  expect(await answer.text()).toContain("Confirm your email address first")
})

test("one report exported twice in a day is one unit", async () => {
  await fakePolar.pay("ada", "pro-monthly")
  const cookie = await logIn("ada")
  for (const report of ["2026-10", "2026-11", "2026-11"])
    expect((await send("/api/exports", cookie, { report })).status).toBe(200)
  for (let left = 60; left > 0 && (await fakePolar.usage("ada", "exports")) < 2; left--) await Bun.sleep(50)
  expect(await fakePolar.usage("ada", "exports")).toBe(2)
})

test("a guest buys the handbook, claims it with an account and deletes that", async () => {
  const back = await pay(await press("/guest", ""), "", "joan@buyer.test")
  expect([back.status, back.headers.get("location")]).toEqual([303, "/thanks"])
  const cookie = await logIn("joan")
  expect((await fetch("/api/handbook", { headers: { cookie } })).status).toBe(403)
  expect(await (await send("/api/claim", cookie)).json()).toEqual({ result: "claimed" })
  expect((await fetch("/api/handbook", { headers: { cookie } })).status).toBe(200)
  expect((await send("/api/claim", await logIn("grace"))).status).toBe(403)

  const left = await press("/settings", cookie)
  expect([left.status, left.headers.get("location")]).toEqual([303, "/"])
  expect((await fetch("/api/handbook", { headers: { cookie } })).status).toBe(403)
})
