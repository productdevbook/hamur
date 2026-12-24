import { fakePolar } from "@hamur/polar/test"
import { fetch, setup } from "hamur/test"
import { beforeEach, expect, test } from "bun:test"

setup({ rootDir: import.meta.dir + "/..", env: { HAMUR_KEY: "Bwc".repeat(14) + "B" } })
beforeEach(() => fakePolar.reset())

const open = (path: string, cookie = "") =>
  fetch(path, { redirect: "manual", headers: { cookie, accept: "text/html" } })
const post = (path: string, cookie: string, fields: Record<string, string> = {}) =>
  fetch(path, { method: "POST", body: new URLSearchParams(fields), redirect: "manual", headers: { cookie } })
const text = async (path: string, cookie: string) =>
  (await (await open(path, cookie)).text()).replace(/<!--.*?-->/g, "")

/** Sends the form of `main` at `index`, as a browser without JavaScript does. */
async function press(page: string, cookie: string, fields: Record<string, string> = {}, index = 0) {
  const [, main = ""] = (await (await open(page, cookie)).text()).split("<main>")
  const action = [...main.matchAll(/<form[^>]* action="([^"]+)"/g)][index]![1]!
  return post(action.replaceAll("&amp;", "&"), cookie, fields)
}

const below = (address: string) => new URL(address).pathname + new URL(address).search

/** Presses Pay at the checkout that `answer` leads to, and comes back to the app. */
async function pay(answer: Response, cookie: string) {
  expect(answer.status).toBe(303)
  const checkout = below(answer.headers.get("location")!)
  const paid = await post(checkout, "", { action: "pay", email: "ada@buyer.test" })
  return open(below(paid.headers.get("location")!), cookie)
}

test("the plan opens the reports and the handbook is sold once", async () => {
  const signedIn = await press("/login", "", { email: "ada@buyer.test", password: "analytical-engine" })
  const cookie = signedIn.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ")
  expect((await open("/reports", cookie)).headers.get("location")).toBe("/pricing")

  const back = await pay(await press("/pricing", cookie), cookie)
  expect([back.status, back.headers.get("location")]).toEqual([303, "/account"])
  expect(await text("/account", cookie)).toContain("pro-monthly, current period ends on ")
  expect(await text("/reports", cookie)).toContain("November 2026")
  expect((await open("/handbook", cookie)).headers.get("location")).toBe("/pricing")

  await pay(await press("/pricing", cookie, {}, 1), cookie)
  expect(await text("/handbook", cookie)).toContain("Read the numbers")
  const again = await press("/pricing", cookie, {}, 1)
  expect([again.status, await again.text()]).toEqual([409, expect.stringContaining("You have this already.")])

  await fakePolar.cancel("ada", { now: true })
  expect((await open("/reports", cookie)).headers.get("location")).toBe("/pricing")
})
