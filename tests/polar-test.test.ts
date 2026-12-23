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
      products: { "pro-monthly": { interval: "month", benefits: ["pro"] }, handbook: { benefits: ["handbook"] } },
      meters: ["api-calls"],
    }),
  ],
  site: { url: "https://acme.dev" },
}))
`

const CUSTOMER = `export default async (event) => {
  const id = event.request.headers.get("x-user")
  return id === null ? null : { id }
}
`

const BILLING = `import { getBilling, polarRequest } from "@hamur/polar/server"
import { requireAccess } from "@hamur/polar/middleware"
import { defineHandler } from "hamur/server"

export const pro = defineHandler({
  route: "/pro",
  method: "GET",
  raw: true,
  middleware: [requireAccess("pro")],
  handler: () => ({ secret: 42 }),
})

export const billing = defineHandler({
  route: "/billing",
  method: "GET",
  raw: true,
  handler: (_, { event }) => getBilling(event),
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

export { billing, buy, pro } from "./billing.ts"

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

const BUILT = `import { fetch, setup } from "hamur/test"
import { fakePolar } from "@hamur/polar/test"
import { beforeEach, expect, test } from "bun:test"

setup({ rootDir: import.meta.dir + "/..", preset: "bun", server: "bun" })
beforeEach(() => fakePolar.reset())

const ask = (path: string, init: RequestInit = {}) => fetch(path, { ...init, headers: { "x-user": "u1" } })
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

test("control takes JSON alone, and a wrong name is an error of the test", async () => {
  const form = await fetch("/_hamur/polar/fake/control", { method: "POST", body: "{}" })
  expect(form.status).toBe(415)
  await expect(fakePolar.pay("u1", "nope" as never)).rejects.toThrow(
    'fakePolar.pay: product must be one of polar.products ("pro-monthly", "handbook") (got "nope")',
  )
  expect(await fakePolar.usage("u1", "api-calls")).toBe(0)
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
      "app/pages/index.ts": `export default () => "<main>home</main>"\n`,
      "test/built.test.ts": BUILT,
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
  "fakePolar drives the app of the preload",
  async () => {
    expect(await bunTest("test/source.test.ts")).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)
