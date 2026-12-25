import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const TEMPLATE = join(import.meta.dir, "../packages/hamur/templates/html")
const TIMEOUT = 60_000

const CONFIG = `import { defineConfig } from "hamur"
import db from "@hamur/db"
import polar from "@hamur/polar"

export default defineConfig(() => ({
  framework: "html",
  app: { baseURL: "/shop/" },
  use: [
    db({ migrate: "start" }),
    polar({
      customer: "server/customer.ts",
      products: {
        "pro-monthly": { interval: "month", benefits: ["pro"] },
        "pro-yearly": { interval: "year", benefits: ["pro"] },
        handbook: { benefits: ["handbook"] },
      },
      meters: ["api-calls"],
    }),
  ],
  site: { url: "https://acme.dev" },
}))
`

const CUSTOMER = `export default async (event) => {
  const id = event.request.headers.get("x-user")
  return id === null || id === "guest" ? null : { id, email: id + "@buyer.test" }
}
`

const BILLING = `import {
  getOrders,
  getDownloads,
  changePlan,
  claimPurchases,
  deleteCustomer,
  getBilling,
  getProducts,
  openPortal,
  polarRequest,
  startCheckout,
  trackUsage,
} from "@hamur/polar/server"
import { requireAccess } from "@hamur/polar/middleware"
import { defineHandler } from "hamur/server"

export const pro = defineHandler({
  route: "/pro",
  method: "GET",
  raw: true,
  middleware: [requireAccess("pro")],
  handler: () => ({ secret: 42 }),
})

export const downloads = defineHandler({ route: "/downloads", method: "GET", raw: true, handler: (_, { event }) => getDownloads(event) })
export const history = defineHandler({ route: "/history", method: "GET", raw: true, handler: (_, { event }) => getOrders(event) })

export const billing = defineHandler({
  route: "/billing",
  method: "GET",
  raw: true,
  handler: (_, { event }) => getBilling(event),
})

export const prices = defineHandler({ route: "/prices", method: "GET", raw: true, handler: () => getProducts() })

export const buyPro = defineHandler({ method: "POST", handler: (_, { event }) => startCheckout(event, "pro-monthly") })

export const buyYearly = defineHandler({ method: "POST", handler: (_, { event }) => startCheckout(event, "pro-yearly") })

export const manage = defineHandler({ method: "POST", handler: (_, { event }) => openPortal(event) })

export const goYearly = defineHandler({ method: "POST", handler: (_, { event }) => changePlan(event, "pro-yearly") })

export const buyAsGuest = defineHandler({
  route: "/guest",
  method: "POST",
  raw: true,
  handler: (_, { event }) => startCheckout(event, "handbook", { guest: true, to: "/thanks" }),
})

export const count = defineHandler({
  route: "/count",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    await trackUsage(event, "api-calls", { id: event.url.searchParams.get("id") ?? undefined })
    return { counted: true }
  },
})

export const claim = defineHandler({
  route: "/claim",
  method: "POST",
  raw: true,
  handler: async (_, { event }) => ({
    result: await claimPurchases(event, { verifiedEmail: String(event.url.searchParams.get("email")) }),
  }),
})

export const leave = defineHandler({
  route: "/leave",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    await deleteCustomer(event.request.headers.get("x-user")!)
    return getBilling(event)
  },
})

export const buy = defineHandler({
  route: "/buy",
  method: "POST",
  raw: true,
  handler: (_, { event }) =>
    polarRequest("POST", "/v1/checkouts/", {
      body: {
        external_products: ["pro-monthly"],
        external_customer_id: event.request.headers.get("x-user"),
        success_url: "https://acme.dev/account",
      },
    }),
})
`

const SERVER = `import { createError, defineMiddleware, defineServer } from "hamur/server"

export { downloads, history, billing, buy, buyAsGuest, buyPro, buyYearly, claim, count, goYearly, leave, manage, prices, pro } from "./billing.ts"
export { runSync, toldEvents } from "./told.ts"

export default defineServer({
  middleware: [
    {
      route: "/**",
      handler: defineMiddleware(({ event, next }) => {
        if (!event.request.headers.get("x-user")) throw createError({ status: 401 })
        return next()
      }),
    },
  ],
})
`

const TOLD = `import { defineHandler, runTask } from "hamur/server"

export const told = []

export const runSync = defineHandler({
  route: "/sync",
  method: "POST",
  raw: true,
  handler: async (_, { event }) => {
    const text = await event.request.text()
    await runTask("polar:sync", text ? JSON.parse(text) : undefined)
    return { done: true }
  },
})

export const toldEvents = defineHandler({ route: "/told", method: "GET", raw: true, handler: () => told })
`

const listenerOf = (event: string) => `import { defineListener } from "hamur/server"
import { told } from "../told.ts"

export default defineListener({
  on: "${event}",
  run(payload) {
    told.push({ event: "${event}", ...payload })
  },
})
`

const PRICING = `import { Form } from "@hamur/adapter-html"
import { buyPro, buyYearly } from "#server"

export default () => Form({ action: buyPro }, "<button>Monthly</button>") + Form({ action: buyYearly }, "<button>Yearly</button>")
`

const ACCOUNT = `import { Form } from "@hamur/adapter-html"
import { goYearly, manage } from "#server"

export default () => Form({ action: manage }, "<button>Manage</button>") + Form({ action: goYearly }, "<button>Yearly</button>")
`

const BUILT = `import { fetch, setup } from "hamur/test"
import { fakePolar } from "@hamur/polar/test"
import { beforeEach, expect, test } from "bun:test"

setup({ rootDir: import.meta.dir + "/..", preset: "bun", server: "bun" })
beforeEach(() => fakePolar.reset())

const askAs = (user: string, path: string, init: RequestInit = {}) =>
  fetch(path, { redirect: "manual", ...init, headers: { ...(init.headers as Record<string, string>), "x-user": user } })
const ask = (path: string, init?: RequestInit) => askAs("u1", path, init)
const status = async () => (await ask("/pro")).status

test("a customer who paid gets in, until the payment fails or the subscription ends", async () => {
  expect(await status()).toBe(403)
  await fakePolar.pay("u1", "pro-monthly")
  expect(await status()).toBe(200)
  await fakePolar.failPayment("u1")
  expect(await status()).toBe(403)
  await fakePolar.renew("u1")
  expect(await status()).toBe(200)
  await fakePolar.cancel("u1")
  expect(await status()).toBe(200)
  await fakePolar.renew("u1")
  expect(await status()).toBe(403)
})

test("the file path under the app base checks access on each visit",async()=>{
  await fakePolar.benefit("handbook",{files:[{name:"A #?.txt",text:"A book"}]})
  await fakePolar.pay("u73","handbook")
  const [book]=await (await askAs("u73","/downloads")).json()
  expect(book.name).toBe("A #?.txt")
  expect(book.url).toBe("/shop/_hamur/polar/download/"+book.id)
  const path=book.url.slice("/shop".length)
  expect((await askAs("u74",path)).status).toBe(404)
  expect((await askAs("u73",path+"%2fother")).status).toBe(404)
  const response=await askAs("u73",path)
  expect(response.status).toBe(302)
  expect(response.headers.get("referrer-policy")).toBe("no-referrer")
  expect(response.headers.get("cache-control")).toBe("private, no-store")
  expect(await (await fetch(below(response.headers.get("location")!))).text()).toBe("A book")
})

test("the invoice under the app base opens only for the payer", async () => {
  await fakePolar.pay("u71", "handbook")
  const history = await (await askAs("u71", "/history")).json()
  const path = history.items[0].invoice
  expect(path).toStartWith("/shop/_hamur/polar/invoice/")
  const belowBase = path.slice("/shop".length)
  expect((await askAs("u72", belowBase)).status).toBe(404)
  const response = await askAs("u71", belowBase)
  expect(response.status).toBe(302)
  expect(response.headers.get("referrer-policy")).toBe("no-referrer")
  expect(await (await fetch(below(response.headers.get("location")!))).text()).toContain("FAKE-")
})

test("listeners hear of the payment and of the access", async () => {
  await fakePolar.pay("u9", "handbook", { tax: 200 })
  const heard = async () => {
    const all = (await (await ask("/told")).json()) as Array<Record<string, unknown>>
    return all.filter(({ customer }) => customer === "u9")
  }
  for (let left = 100; left > 0 && (await heard()).length < 2; left--) await Bun.sleep(50)
  expect(await heard()).toEqual([
    {
      event: "polar.order.paid",
      customer: "u9",
      order: expect.any(String),
      product: "handbook",
      currency: "usd",
      amount: 1200,
      tax: 200,
      reason: "purchase",
      subscription: null,
      duplicateOf: null,
      quantity:null,
    paidAt: expect.any(String),
    },
    { event: "polar.access.granted", customer: "u9", benefit: "handbook",member:null },
  ])
})

test("polar:sync finds a payment no webhook told of", async () => {
  await fakePolar.holdWebhooks()
  await fakePolar.pay("u10", "pro-monthly")
  await fakePolar.releaseWebhooks({ drop: true })
  expect((await askAs("u10", "/pro")).status).toBe(403)
  expect((await ask("/sync", { method: "POST" })).status).toBe(200)
  expect((await askAs("u10", "/pro")).status).toBe(200)
  const all = (await (await ask("/told")).json()) as Array<Record<string, unknown>>
  for (let left = 100; left > 0 && all.filter(({ customer }) => customer === "u10").length < 2; left--) {
    await Bun.sleep(50)
    all.splice(0, all.length, ...((await (await ask("/told")).json()) as typeof all))
  }
  expect(all.filter(({ customer }) => customer === "u10").map(({ event }) => event)).toEqual([
    "polar.order.paid",
    "polar.access.granted",
  ])
})

test("polar:sync with all finds a customer the app has never heard of, and tells nobody", async () => {
  await fakePolar.holdWebhooks()
  await fakePolar.pay("u11", "pro-monthly")
  await fakePolar.releaseWebhooks({ drop: true })
  expect((await askAs("u11", "/pro")).status).toBe(403)
  const sync = (payload: unknown) => ask("/sync", { method: "POST", body: JSON.stringify(payload) })
  expect((await sync({ all: "yes" })).status).toBe(500)
  expect((await sync({ all: true })).status).toBe(200)
  expect((await askAs("u11", "/pro")).status).toBe(200)
})

test("held, repeated and reversed webhooks end in the same access", async () => {
  await fakePolar.holdWebhooks()
  await fakePolar.pay("u1", "pro-monthly")
  expect(await status()).toBe(403)
  await fakePolar.releaseWebhooks({ twice: true, reversed: true })
  expect(await status()).toBe(200)
  expect((await (await ask("/billing")).json()).access).toEqual(["pro"])
})

test("Polar being down leaves access as it was", async () => {
  await fakePolar.pay("u1", "pro-monthly")
  await fakePolar.fail(503)
  expect(await status()).toBe(200)
  expect((await ask("/buy", { method: "POST" })).status).toBe(503)
  await fakePolar.fail(null)
  await fakePolar.lag({ payment: 1, state: 1 })
  expect((await ask("/buy", { method: "POST" })).status).toBe(200)
})

test("a checkout is paid on its page without a script, before the app's own guard", async () => {
  const checkout = await (await ask("/buy", { method: "POST" })).json()
  const path = new URL(checkout.url).pathname.replace("/shop", "")
  const page = await fetch(path)
  expect(page.status).toBe(200)
  expect(await page.text()).toContain("no money moves")
  const paid = await fetch(path, {
    method: "POST",
    body: new URLSearchParams({ action: "pay", email: "ada@shop.test", success_url: "https://evil.example/" }),
    redirect: "manual",
  })
  const location = new URL(paid.headers.get("location")!)
  expect([paid.status, location.origin + location.pathname]).toEqual([303, "https://acme.dev/account"])
  expect([...location.searchParams.keys()]).toEqual(["customer_session_token"])
  expect(await status()).toBe(200)
})

/** The addresses that the forms of a page post to, below the base of the app. */
async function formsOf(path: string): Promise<string[]> {
  const html = await (await ask(path)).text()
  return [...html.matchAll(/<form[^>]* action="([^"]+)"/g)].map(([, action]) =>
    action!.replaceAll("&amp;", "&").replace("/shop", ""),
  )
}

/** Posts a form as a browser without JavaScript does. */
const press = (user: string, action: string) => askAs(user, action, { method: "POST", body: new URLSearchParams() })

/** Posts a form as the script of the page does. */
async function call(user: string, action: string): Promise<{ kind: string | null; status: number; answer: any }> {
  const id = new URL(action, "http://a.test").searchParams.get("_fn")
  const response = await askAs(user, "/_hamur/fn/" + id, {
    method: "POST",
    body: "{}",
    headers: { "content-type": "application/json" },
  })
  return { kind: response.headers.get("x-hamur-fn"), status: response.status, answer: await response.json() }
}

const below = (url: string) => new URL(url).pathname.replace("/shop", "") + new URL(url).search

test("a form with and without JavaScript ends on the account page with access, while no webhook comes", async () => {
  await fakePolar.holdWebhooks()
  const [monthly, yearly] = (await formsOf("/pricing")) as [string, string]
  const posted = await press("u1", monthly)
  expect(posted.status).toBe(303)
  expect(posted.headers.get("cache-control")).toBe("private, no-store")
  const called = await call("u2", monthly)
  expect([called.kind, called.answer.external]).toEqual(["redirect", true])

  for (const [user, checkout] of [
    ["u1", posted.headers.get("location")!],
    ["u2", called.answer.redirect as string],
  ] as const) {
    expect((await askAs(user, "/pro")).status).toBe(403)
    const paid = await fetch(below(checkout), {
      method: "POST",
      body: new URLSearchParams({ action: "pay", email: user + "@buyer.test" }),
      redirect: "manual",
    })
    const location = paid.headers.get("location")!
    expect(location).toStartWith("https://acme.dev/shop/_hamur/polar/return?checkout_id=")
    const stranger = await askAs("u3", below(location))
    expect([stranger.status, stranger.headers.get("location")]).toEqual([303, "/shop/account"])
    const nobody = await fetch(below(location), { redirect: "manual" })
    expect([nobody.status, nobody.headers.get("location")]).toEqual([303, "/shop/account"])
    expect((await askAs(user, "/pro")).status).toBe(403)

    const back = await askAs(user, below(location))
    expect([back.status, back.headers.get("location")]).toEqual([303, "/shop/account"])
    expect([back.headers.get("cache-control"), back.headers.get("referrer-policy")]).toEqual([
      "private, no-store",
      "no-referrer",
    ])
    expect((await askAs(user, "/pro")).status).toBe(200)
  }

  const refused = await call("u1", yearly)
  expect([refused.kind, refused.status, refused.answer.failure]).toEqual([
    "failure",
    409,
    { reason: "subscribed", product: "pro-monthly" },
  ])
  expect((await press("u1", yearly)).status).toBe(409)
})

test("the plan is changed and cancelled from forms without a script", async () => {
  const [manage, yearly] = (await formsOf("/account")) as [string, string]
  expect((await press("u1", manage)).status).toBe(409)
  await fakePolar.pay("u1", "pro-monthly")

  const changed = await press("u1", yearly)
  expect([changed.status, changed.headers.get("location")]).toEqual([303, "/shop/account"])
  const billing = async () => (await (await ask("/billing")).json()).subscriptions[0]
  const subscription = await billing()
  expect(subscription).toMatchObject({ product: "pro-yearly", endsAt: null })

  const opened = await press("u1", manage)
  expect([opened.status, opened.headers.get("cache-control")]).toEqual([303, "private, no-store"])
  const portal = below(opened.headers.get("location")!)
  expect(await (await fetch(portal)).text()).toContain('href="https://acme.dev/shop/account"')
  const body = new URLSearchParams({ action: "cancel", subscription: subscription.id })
  await fetch(portal, { method: "POST", body, redirect: "manual" })
  expect(await billing()).toMatchObject({ renewsAt: null, endsAt: expect.any(String) })
  expect(await status()).toBe(200)
  await fakePolar.renew("u1")
  expect(await status()).toBe(403)

  await fakePolar.pay("u2", "pro-monthly")
  const called = await call("u2", manage)
  expect([called.kind, called.answer.external]).toEqual(["redirect", true])
})

const post = (user: string, path: string) => askAs(user, path, { method: "POST" })

test("usage is counted once by its id, after the answer", async () => {
  await fakePolar.pay("u20", "pro-monthly")
  for (const id of ["a", "a", "b"]) expect((await post("u20", "/count?id=" + id)).status).toBe(200)
  for (let left = 100; left > 0 && (await fakePolar.usage("u20", "api-calls")) < 2; left--) await Bun.sleep(50)
  await post("u20", "/count?id=a")
  await Bun.sleep(1_200)
  expect(await fakePolar.usage("u20", "api-calls")).toBe(2)
  expect((await post("guest", "/count")).status).toBe(401)
})

test("a guest buys, claims it with an account and deletes that", async () => {
  await fakePolar.holdWebhooks()
  const checkout = (await post("guest", "/guest")).headers.get("location")!
  const paid = await fetch(below(checkout), {
    method: "POST",
    body: new URLSearchParams({ action: "pay", email: "grace@buyer.test" }),
    redirect: "manual",
  })
  const back = await fetch(below(paid.headers.get("location")!), { redirect: "manual" })
  expect([back.status, back.headers.get("location")]).toEqual([303, "/shop/thanks"])
  const claimed = async (user: string, email: string) =>
    (await (await post(user, "/claim?email=" + email)).json()).result
  expect(await claimed("u21", "nobody@buyer.test")).toBe("none")
  expect(await claimed("u21", "grace@buyer.test")).toBe("claimed")
  expect(await claimed("u22", "grace@buyer.test")).toBe("taken")
  const access = async () => (await (await askAs("u21", "/billing")).json()).access
  expect(await access()).toEqual(["handbook"])
  expect((await (await post("u21", "/leave")).json()).access).toEqual([])
  expect(await access()).toEqual([])
})

test("one address opens at most 10 checkouts a minute as a guest", async () => {
  const statuses: number[] = []
  // The minute may end once in between.
  while (statuses.length < 21 && statuses.at(-1) !== 429) statuses.push((await post("guest", "/guest")).status)
  expect(new Set(statuses.slice(0, -1))).toEqual(new Set([303]))
  expect(statuses.at(-1)).toBe(429)
})

test("the prices are those of Polar", async () => {
  const prices = (await (await ask("/prices")).json()) as Array<{ name: string; price: unknown }>
  expect(prices.map(({ name, price }) => [name, price])).toEqual([
    ["pro-monthly", { amount: 1000, currency: "usd" }],
    ["pro-yearly", { amount: 1000, currency: "usd" }],
    ["handbook", { amount: 1000, currency: "usd" }],
  ])
})

test("control takes JSON alone, and a wrong name is an error of the test", async () => {
  const form = await fetch("/_hamur/polar/fake/control", { method: "POST", body: "{}" })
  expect(form.status).toBe(415)
  await expect(fakePolar.pay("u1", "nope" as never)).rejects.toThrow(
    'fakePolar.pay: product must be one of polar.products ("pro-monthly", "pro-yearly", "handbook") (got "nope")',
  )
  expect(await fakePolar.usage("u1", "api-calls")).toBe(0)
})
`

const DEV = `import { fetch, setup, url } from "hamur/test"
import { fakePolar } from "@hamur/polar/test"
import { expect, test } from "bun:test"

setup({ rootDir: import.meta.dir + "/..", dev: true })

test("the devtools reach the fake past the app's own guard, and take JSON alone", async () => {
  await fakePolar.reset()
  await fakePolar.pay("u1", "pro-monthly")
  const api = "/_hamur/devtools/api/polar/"
  const read = async () => (await fetch(api + "overview")).json()
  const { customers } = await read()
  expect(customers).toMatchObject([{ id: "u1", access: ["pro"] }])
  const body = JSON.stringify({ action: "failPayment", id: customers[0].subscriptions[0].id })
  expect((await fetch(api + "act", { method: "POST", body })).status).toBe(415)
  const done = await fetch(api + "act", { method: "POST", body, headers: { "content-type": "application/json" } })
  expect(done.status).toBe(200)
  const after = await read()
  expect(after.customers).toMatchObject([{ id: "u1", access: [] }])
  expect(after.webhooks[0]).toMatchObject({ type: "customer.state_changed", status: 202, did: "stored" })
})

test("a purchase in hamur dev comes back to the server that was asked, not to site.url", async () => {
  await fakePolar.reset()
  const headers = { "x-user": "u1" }
  const action = /<form[^>]* action="\\/shop([^"]+)"/.exec(await (await fetch("/pricing", { headers })).text())![1]!
  const posted = await fetch(action, { method: "POST", headers, body: new URLSearchParams(), redirect: "manual" })
  const checkout = new URL(posted.headers.get("location")!)
  const paid = await fetch(checkout.pathname.replace("/shop", ""), {
    method: "POST",
    body: new URLSearchParams({ action: "pay", email: "u1@buyer.test" }),
    redirect: "manual",
  })
  const back = new URL(paid.headers.get("location")!)
  expect([back.origin, back.pathname]).toEqual([new URL(url("/")).origin, "/shop/_hamur/polar/return"])
})
`

const SOURCE = `import { callHandler, mockEvent } from "hamur/test"
import { fakePolar } from "@hamur/polar/test"
import { expect, test } from "bun:test"
import { pro } from "../server/index.ts"

const status = async () =>
  (await callHandler(pro, mockEvent("/pro", { headers: { "x-user": "u7" } }))).status

test("fakePolar drives the app of the preload", async () => {
  await fakePolar.reset()
  expect(await status()).toBe(403)
  await fakePolar.pay("u7", "pro-monthly")
  expect(await status()).toBe(200)
  await fakePolar.cancel("u7", { now: true })
  expect(await status()).toBe(403)
})
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

let app: Promise<string> | undefined

function appRoot(): Promise<string> {
  return (app ??= (async () => {
    const root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-polar-test-")))
    roots.push(root)
    await cp(TEMPLATE, root, { recursive: true })
    for (const dir of ["test", "server", "app/pages"]) await rm(join(root, dir), { recursive: true, force: true })
    await linkPackages(root)
    await writeFile(join(root, "package.json"), JSON.stringify({ name: "polar-app", private: true, type: "module" }))
    await writeFile(join(root, "bunfig.toml"), `[test]\npreload = ["hamur/test/preload"]\n`)
    const files: Record<string, string> = {
      "hamur.config.ts": CONFIG,
      "server/customer.ts": CUSTOMER,
      "server/billing.ts": BILLING,
      "server/index.ts": SERVER,
      "server/told.ts": TOLD,
      "server/listeners/paid.ts": listenerOf("polar.order.paid"),
      "server/listeners/granted.ts": listenerOf("polar.access.granted"),
      "app/pages/index.ts": `export default () => "<main>home</main>"\n`,
      "app/pages/pricing.ts": PRICING,
      "app/pages/account.ts": ACCOUNT,
      "test/built.test.ts": BUILT,
      "test/dev.test.ts": DEV,
      "test/source.test.ts": SOURCE,
    }
    for (const [file, source] of Object.entries(files)) {
      await mkdir(dirname(join(root, file)), { recursive: true })
      await writeFile(join(root, file), source)
    }
    return root
  })())
}

async function bunTest(file: string): Promise<{ code: number; output: string }> {
  const root = await appRoot()
  const env: Record<string, string | undefined> = { ...process.env }
  for (const name of ["VITEST", "HAMUR_TEST_ROOT", "HAMUR_TEST_TARGET"]) delete env[name]
  const child = track(Bun.spawn([process.execPath, "test", file], { cwd: root, env, stdout: "pipe", stderr: "pipe" }))
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, output: `${stdout}\n${stderr}` }
}

test(
  "fakePolar sells, renews and cancels in the app of setup",
  async () => {
    expect(await bunTest("test/built.test.ts")).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)

test(
  "a purchase in hamur dev comes back to it",
  async () => {
    expect(await bunTest("test/dev.test.ts")).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)

test(
  "fakePolar drives the app of the preload",
  async () => {
    expect(await bunTest("test/source.test.ts")).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)
