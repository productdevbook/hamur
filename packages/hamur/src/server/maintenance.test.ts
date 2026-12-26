import { afterEach, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { LazyRoute } from "../app/routes.ts"
import { setEnvValues } from "../runtime/env.ts"
import { createAppHandler, type AppHandlerOptions } from "../runtime/handler.ts"
import type { RequestStore } from "./context.ts"
import { down, downProblem, MAINTENANCE_KEY, setMaintenanceStorage, up, type MaintenanceState } from "./maintenance.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage, unmountStorage, useStorage } from "./storage/index.ts"
import { runTask } from "./task.ts"

const TOKEN = "t".repeat(40)
const SECRET = "k2Hq9-preview-gate"
const saved = { key: process.env.HAMUR_KEY }

const page: LazyRoute = { name: "home", path: "/", children: [], component: async () => ({ default: "home" }) }

function app(options: Partial<AppHandlerOptions> = {}) {
  return createAppHandler({
    routes: [page],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    baseURL: "/app/",
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    writeLine: () => {},
    server: { maintenance: { storage: "maintenance-test" }, health: { path: "/up" } },
    taskEndpoint: { http: { token: { "~env": "MAINTENANCE_TEST_TOKEN" } } },
    tasks: [
      { name: "hamur:down", load: async () => ({ default: down }) },
      { name: "hamur:up", load: async () => ({ default: up }) },
    ],
    ...options,
  } as AppHandlerOptions)
}

const get = (handler: ReturnType<typeof app>, path: string, init: RequestInit & { address?: string } = {}) => {
  const { address, ...rest } = init
  return handler.fetch(new Request(`http://localhost/app${path}`, rest), address === undefined ? {} : { address })
}

beforeEach(() => {
  process.env.HAMUR_KEY = Buffer.alloc(32, 7).toString("base64url")
  setEnvValues({ MAINTENANCE_TEST_TOKEN: TOKEN })
  mountStorage("maintenance-test", memoryDriver({}))
})

afterEach(async () => {
  setSystemTime()
  setEnvValues({})
  await unmountStorage("maintenance-test")
  if (saved.key === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = saved.key
})

describe("server.maintenance", () => {
  test("a request passes until hamur:down and again after hamur:up", async () => {
    const handler = app()
    expect((await get(handler, "/")).status).toBe(200)
    await runTask("hamur:down", {})
    expect((await get(handler, "/")).status).toBe(503)
    await runTask("hamur:up", undefined)
    expect((await get(handler, "/")).status).toBe(200)
    expect(await useStorage("maintenance-test").getItem(MAINTENANCE_KEY)).toBeUndefined()
  })

  test("a document gets the error page with the message, JSON the error body, a call x-hamur-fn: error; Retry-After and no-store on each", async () => {
    const handler = app()
    await runTask("hamur:down", { retryAfter: 600, message: "Back at 14:00 UTC" })
    const document = await get(handler, "/", { headers: { accept: "text/html" } })
    expect([document.status, document.headers.get("retry-after"), document.headers.get("cache-control")]).toEqual([
      503,
      "600",
      "no-store",
    ])
    expect(await document.text()).toContain("Back at 14:00 UTC")
    const json = await get(handler, "/api/x", { headers: { accept: "application/json" } })
    expect([json.status, json.headers.get("retry-after"), await json.json()]).toMatchObject([
      503,
      "600",
      { status: 503, message: "Back at 14:00 UTC" },
    ])
    const call = await get(handler, "/_hamur/fn/anything", { method: "POST" })
    expect([call.status, call.headers.get("x-hamur-fn"), call.headers.get("retry-after")]).toEqual([
      503,
      "error",
      "600",
    ])
  })

  test("a route rule's cache-control does not replace no-store on the 503 or on the bypass redirect", async () => {
    const handler = app({
      routeRules: { "/**": { headers: { "cache-control": "public, max-age=3600" } } },
    } as Partial<AppHandlerOptions>)
    await runTask("hamur:down", { secret: SECRET })
    const refused = await get(handler, "/", { headers: { accept: "text/html" } })
    const entry = await get(handler, `/${SECRET}`)
    expect([refused.status, refused.headers.get("cache-control")]).toEqual([503, "no-store"])
    expect([entry.status, entry.headers.get("cache-control")]).toEqual([302, "no-store"])
  })

  test("the default message is Service Unavailable and Retry-After is absent when not set", async () => {
    const handler = app()
    await runTask("hamur:down", {})
    const response = await get(handler, "/api/x", { headers: { accept: "application/json" } })
    expect([response.headers.get("retry-after"), (await response.json()).message]).toEqual([
      null,
      "Service Unavailable",
    ])
  })

  test("the health endpoint keeps answering 200 and the task endpoint is never refused, so hamur up works through tasks.http", async () => {
    const handler = app()
    await runTask("hamur:down", {})
    expect((await get(handler, "/up")).status).toBe(200)
    const refused = await get(handler, "/_hamur/tasks/hamur:up", { method: "POST" })
    expect(refused.status).toBe(401)
    const up = await get(handler, "/_hamur/tasks/hamur:up", {
      method: "POST",
      headers: { authorization: `Bearer ${TOKEN}` },
    })
    expect(up.status).toBe(200)
    expect((await get(handler, "/")).status).toBe(200)
  })

  test("the secret path sets the sealed bypass cookie and redirects; the cookie, and only the cookie of this maintenance, passes", async () => {
    const handler = app()
    await runTask("hamur:down", { secret: SECRET })
    expect((await get(handler, "/wrong-secret-0123456")).status).toBe(503)
    const entry = await get(handler, `/${SECRET}`)
    expect([entry.status, entry.headers.get("location")]).toEqual([302, "/app/"])
    const cookie = entry.headers.get("set-cookie")!
    expect(cookie).toStartWith("__Host-hamur-bypass=")
    expect(cookie).toContain("HttpOnly")
    expect(cookie).toContain("SameSite=Lax")
    expect(cookie).toContain("Secure")
    expect(cookie).toContain("Max-Age=43200")
    const pair = cookie.split(";")[0]!
    expect((await get(handler, "/", { headers: { cookie: pair } })).status).toBe(200)
    expect((await get(handler, "/", { headers: { cookie: "__Host-hamur-bypass=forged" } })).status).toBe(503)
    await Bun.sleep(5)
    await runTask("hamur:down", { secret: SECRET })
    expect((await get(handler, "/", { headers: { cookie: pair } })).status).toBe(503)
  })

  test("a POST to the secret path does not set the cookie", async () => {
    const handler = app()
    await runTask("hamur:down", { secret: SECRET })
    const post = await get(handler, `/${SECRET}`, { method: "POST" })
    expect([post.status, post.headers.get("set-cookie")]).toEqual([503, null])
  })

  test("--allow passes an address and a CIDR range, and refuses another", async () => {
    const handler = app()
    await runTask("hamur:down", { allow: ["203.0.113.7", "10.0.0.0/8"] })
    expect((await get(handler, "/", { address: "203.0.113.7" })).status).toBe(200)
    expect((await get(handler, "/", { address: "10.4.5.6" })).status).toBe(200)
    expect((await get(handler, "/", { address: "203.0.113.8" })).status).toBe(503)
  })

  test("an instance reads the flag at most every 5 s", async () => {
    const handler = app()
    const storage = useStorage("maintenance-test")
    expect((await get(handler, "/")).status).toBe(200)
    const state: MaintenanceState = { since: "2026-12-03T00:00:00.000Z" }
    await storage.setItem(MAINTENANCE_KEY, state)
    expect((await get(handler, "/")).status).toBe(200)
    setSystemTime(new Date(Date.now() + 4900))
    expect((await get(handler, "/")).status).toBe(200)
    setSystemTime(new Date(Date.now() + 200))
    expect((await get(handler, "/")).status).toBe(503)
    await storage.removeItem(MAINTENANCE_KEY)
    setSystemTime(new Date(Date.now() + 5100))
    expect((await get(handler, "/")).status).toBe(200)
  })

  async function slowMount() {
    const inner = memoryDriver({})
    let held: { reached: () => void; released: Promise<void> } | undefined
    await unmountStorage("maintenance-test")
    mountStorage("maintenance-test", {
      ...inner,
      getItem: async (key) => {
        const value = await inner.getItem(key)
        const hold = held
        held = undefined
        hold?.reached()
        await hold?.released
        return value
      },
    })
    return async (handler: ReturnType<typeof app>, change: () => unknown) => {
      let release!: () => void
      let reached!: () => void
      const started = new Promise<void>((resolve) => (reached = resolve))
      held = { reached, released: new Promise<void>((resolve) => (release = resolve)) }
      const first = get(handler, "/")
      await started
      await change()
      release()
      return [(await first).status, (await get(handler, "/")).status]
    }
  }

  test("a read that began before hamur:down or hamur:up is not kept", async () => {
    const during = await slowMount()
    const handler = app()
    expect(await during(handler, () => runTask("hamur:down", {}))).toEqual([503, 503])
    setSystemTime(new Date(Date.now() + 5100))
    expect(await during(handler, () => runTask("hamur:up", undefined))).toEqual([200, 200])
  })

  test("a read of the mount named before is not kept", async () => {
    const during = await slowMount()
    const handler = app()
    mountStorage("maintenance-other", memoryDriver({}))
    try {
      await useStorage("maintenance-other").setItem(MAINTENANCE_KEY, { since: "2026-12-03T00:00:00.000Z" })
      expect(await during(handler, () => setMaintenanceStorage("maintenance-other"))).toEqual([503, 503])
    } finally {
      await unmountStorage("maintenance-other")
    }
  })

  test("without server.maintenance the mount is never read", async () => {
    const handler = app({ server: {} })
    await useStorage("maintenance-test").setItem(MAINTENANCE_KEY, { since: "x" })
    expect((await get(handler, "/")).status).toBe(200)
  })

  test("hamur:down validates its payload", async () => {
    app()
    for (const [payload, message] of [
      [{ secret: "short" }, "hamur down --secret must be 16 to 128 characters of A-Z, a-z, 0-9, - and _"],
      [{ secret: `${"a".repeat(16)}/` }, "hamur down --secret must be 16 to 128 characters of A-Z, a-z, 0-9, - and _"],
      [{ secret: "a".repeat(129) }, "hamur down --secret must be 16 to 128 characters of A-Z, a-z, 0-9, - and _"],
      [{ retryAfter: 0 }, "hamur down --retry-after must be a positive whole number of seconds"],
      [{ allow: ["nope"] }, 'hamur down --allow must be an IP address or a CIDR range (got "nope")'],
    ] as const)
      await expect(runTask("hamur:down", payload)).rejects.toThrow(message)
    expect(downProblem({ secret: "a".repeat(16), retryAfter: 1, allow: ["::1", "2001:db8::/32"] })).toBeUndefined()
    expect(downProblem({ secret: "a".repeat(128) })).toBeUndefined()
  })
})
