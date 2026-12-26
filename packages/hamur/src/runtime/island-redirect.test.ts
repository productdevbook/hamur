import { afterEach, expect, spyOn, test } from "bun:test"
import { callOnce } from "../app/once.ts"
import { HamurError } from "../app/error.ts"
import { setIslandSwap } from "../app/island-page.ts"
import { inMiddleware, isRedirect, navigateTo, setNavigateTarget, type HamurRedirect } from "../app/redirect.ts"
import { setIslandTarget } from "../app/island-target.ts"
import { serverFunctionStub } from "../app/server-function-call.ts"
import { HEADER } from "../app/server-function.ts"
import { appGlobal } from "../shared/app-id.ts"
import { callIslandHook, islandContext, runIslandPlugins } from "./island-app.ts"

test("an island swap starts fresh navigation keys before page hooks run", async () => {
  const { app, route } = islandContext(null, {})
  let calls = 0
  const visit = () => callOnce(app, "seed", () => void calls++, { mode: "navigation" })
  app.hooks.hook("page:start", visit)
  await visit()
  await callIslandHook(app, "page:start", route, "push")
  expect(calls).toBe(2)
  await visit()
  expect(calls).toBe(2)
})

const restores: Array<() => void> = []
afterEach(() => {
  restores.splice(0).forEach((restore) => restore())
  setNavigateTarget(undefined)
  setIslandSwap(undefined)
  setIslandTarget(undefined)
})

function islandPage() {
  const loaded: string[][] = []
  const saved = Object.getOwnPropertyDescriptor(globalThis, "location")
  Object.defineProperty(globalThis, "location", {
    value: {
      href: "http://localhost/docs/",
      assign: (to: string) => void loaded.push(["assign", to]),
      replace: (to: string) => void loaded.push(["replace", to]),
    },
    configurable: true,
    writable: true,
  })
  restores.push(() => {
    if (saved) Object.defineProperty(globalThis, "location", saved)
    else delete (globalThis as { location?: unknown }).location
  })
  const globals = globalThis as Record<string, unknown>
  globals[appGlobal("_islands")] = () => Promise.resolve(islandContext(null, { baseURL: "/docs/" }))
  restores.push(() => delete globals[appGlobal("_islands")])
  return loaded
}

function answers(body: Record<string, unknown>) {
  const fetched = spyOn(globalThis, "fetch").mockImplementation(
    (async () => new Response(JSON.stringify(body), { headers: { [HEADER]: "redirect" } })) as unknown as typeof fetch,
  )
  restores.push(() => fetched.mockRestore())
  const logged = spyOn(console, "error").mockImplementation(() => {})
  restores.push(() => logged.mockRestore())
  return { logged }
}

const go = () => serverFunctionStub("go", { method: "POST", url: "/docs/_hamur/fn/go" })()

test("on an island page a redirect of a handler's answer loads its document, and the call rejects with the redirect", async () => {
  const loaded = islandPage()
  const { logged } = answers({ redirect: "/docs/?done=1" })
  const moved = (await go().catch((error) => error)) as HamurRedirect
  expect([isRedirect(moved), moved.to]).toEqual([true, "/docs/?done=1"])
  expect(loaded).toEqual([["assign", "/docs/?done=1"]])
  expect(logged).not.toHaveBeenCalled()
})

test("an island handler started before a swap plugin follows its redirect during setup", async () => {
  const loaded = islandPage()
  answers({ redirect: "/docs/next" })
  const pending = go().catch((error) => error)
  await inMiddleware(async () => {
    await pending
  })
  expect(loaded).toEqual([["assign", "/docs/next"]])
})

test("a redirect with replace replaces the history entry of the island page", async () => {
  const loaded = islandPage()
  answers({ redirect: "/docs/next", replace: true })
  await go().catch(() => {})
  expect(loaded).toEqual([["replace", "/docs/next"]])
})

test("an island page does not follow a redirect to another origin, and reports why instead of dropping it", async () => {
  const loaded = islandPage()
  const { logged } = answers({ redirect: "https://evil.example/" })
  const moved = await go().catch((error) => error)
  expect(isRedirect(moved)).toBe(true)
  expect(loaded).toEqual([])
  expect(logged).toHaveBeenCalledTimes(1)
  expect(String((logged.mock.calls[0]![0] as Error).message)).toContain("external: true")
})

test("an island page follows a redirect to another origin that the handler gave external: true", async () => {
  const loaded = islandPage()
  const { logged } = answers({ redirect: "https://pay.example/c/1", external: true })
  expect(isRedirect(await go().catch((error) => error))).toBe(true)
  expect(loaded).toEqual([["assign", "https://pay.example/c/1"]])
  expect(logged).not.toHaveBeenCalled()
})

test("a navigator that fails is reported, and the call still rejects with the redirect", async () => {
  const failure = new Error("navigation failed")
  setNavigateTarget({
    navigator: { navigate: () => Promise.reject(failure), replace: () => Promise.reject(failure) },
    href: (to) => String(to),
    origin: "http://localhost/",
  })
  const { logged } = answers({ redirect: "/next" })
  const moved = await go().catch((error) => error)
  expect(isRedirect(moved)).toBe(true)
  await Promise.resolve()
  expect(logged.mock.calls).toEqual([[failure]])
})

test("a page with a navigator navigates through it, not through the document", async () => {
  const loaded = islandPage()
  const calls: unknown[][] = []
  setNavigateTarget({
    navigator: {
      navigate: async (...args: unknown[]) => void calls.push(["navigate", ...args]),
      replace: async (...args: unknown[]) => void calls.push(["replace", ...args]),
    },
    href: (to) => String(to),
    origin: "http://localhost/",
  })
  answers({ redirect: "/docs/next" })
  await go().catch(() => {})
  expect(calls).toEqual([["navigate", "/docs/next", { external: false }]])
  expect(loaded).toEqual([])
})

test("a handler called while a route middleware runs leaves the redirect to the middleware, even on an island page", async () => {
  const loaded = islandPage()
  const { logged } = answers({ redirect: "/docs/next" })
  const moved = await inMiddleware(() => go().catch((error) => error))
  expect(isRedirect(moved)).toBe(true)
  expect(loaded).toEqual([])
  expect(logged).not.toHaveBeenCalled()
})

test("without an island page or a navigator the redirect is the call's only effect", async () => {
  const { logged } = answers({ redirect: "/next" })
  const moved = await go().catch((error) => error)
  expect([isRedirect(moved), moved instanceof HamurError]).toEqual([true, false])
  expect(logged).not.toHaveBeenCalled()
})

test("navigateTo in an island plugin replaces the document; to the page on screen it is app:error", async () => {
  const loaded = islandPage()
  const logged = spyOn(console, "error").mockImplementation(() => {})
  restores.push(() => logged.mockRestore())
  const errors: string[] = []
  const run = (to: "/login" | "/") => {
    const { app } = islandContext('{"route":"index","state":{}}', { baseURL: "/docs/" })
    app.hooks.hook("app:error", (error) => void errors.push(error.message))
    return runIslandPlugins(
      [{ name: "session", file: "session.ts", load: async () => ({ default: () => navigateTo(to) }) }],
      app,
      ["session.ts"],
    )
  }
  await run("/login")
  expect(loaded).toEqual([["replace", "/docs/login"]])
  expect(errors).toEqual([])
  await run("/")
  expect(loaded).toHaveLength(1)
  expect(errors).toEqual(['Redirect loop: "/docs/" was reached twice in one navigation'])
})

test("navigateTo on an island page makes the islands' app when no island did, and loads the document under the base while no swap module runs", async () => {
  const loaded = islandPage()
  expect(await navigateTo("/b")).toBeUndefined()
  await navigateTo({ path: "/b", query: { page: 2 }, hash: "x" }, { replace: true })
  await navigateTo({ query: { page: 3 } })
  islandContext(null, { baseURL: "/docs/", trailingSlash: "always" })
  await navigateTo("/b?x=1")
  expect(loaded).toEqual([
    ["assign", "http://localhost/docs/b"],
    ["replace", "http://localhost/docs/b?page=2#x"],
    ["assign", "http://localhost/docs/?page=3"],
    ["assign", "http://localhost/docs/b/?x=1"],
  ])
})

test("navigateTo swaps once the swap module runs, and loads what it does not take and document: true", async () => {
  const loaded = islandPage()
  const swapped: unknown[][] = []
  setIslandSwap((url, replace) => {
    if (!url.pathname.startsWith("/docs/b")) return undefined
    swapped.push([url.href, replace])
    return Promise.resolve({ type: "superseded" })
  })
  expect(await navigateTo("/b")).toEqual({ type: "superseded" })
  await navigateTo("/b", { replace: true })
  await navigateTo("/b", { document: true })
  await navigateTo("/a")
  await navigateTo("https://other.example/", { external: true })
  expect(swapped).toEqual([
    ["http://localhost/docs/b", false],
    ["http://localhost/docs/b", true],
  ])
  expect(loaded).toEqual([
    ["assign", "http://localhost/docs/b"],
    ["assign", "http://localhost/docs/a"],
    ["assign", "https://other.example/"],
  ])
})

test("navigateTo on an island page keeps the rules for another origin, a scheme, a named route and a new window", async () => {
  const loaded = islandPage()
  await expect(navigateTo("https://other.example/")).rejects.toThrow("external: true")
  expect(() => navigateTo("https://other.example/")).toThrow("external: true")
  expect(() => navigateTo("javascript:alert(1)" as string)).toThrow("app.linkProtocols")
  expect(() => navigateTo({ name: "post" } as never)).toThrow('No route named "post"')
  const opened: unknown[][] = []
  const saved = Object.getOwnPropertyDescriptor(globalThis, "open")
  Object.defineProperty(globalThis, "open", {
    value: (...args: unknown[]) => void opened.push(args),
    configurable: true,
    writable: true,
  })
  restores.push(() => {
    if (saved) Object.defineProperty(globalThis, "open", saved)
    else delete (globalThis as { open?: unknown }).open
  })
  await navigateTo("/b", { open: { target: "_blank" } })
  expect(opened).toEqual([["/docs/b", "_blank", "noopener=yes,noreferrer=yes"]])
  expect(loaded).toEqual([])
})

test("an island retries failed dependencies and skipped setups without duplicating hooks", async () => {
  const logged = spyOn(console, "error").mockImplementation(() => {})
  restores.push(() => logged.mockRestore())
  const { app } = islandContext('{"route":"index","state":{}}', { baseURL: "/" })
  const calls: string[] = []
  const plugins = [
    {
      name: "session",
      file: "session.ts",
      load: async () => ({
        default: {
          setup() {
            calls.push("session")
            if (calls.length === 1) throw new Error("offline")
          },
          hooks: { "app:created": () => calls.push("created") },
        },
      }),
    },
    {
      name: "cart",
      file: "cart.ts",
      load: async () => ({
        default: {
          dependsOn: ["session"],
          setup: () => void calls.push("cart"),
        },
      }),
    },
  ]
  await runIslandPlugins(plugins, app, ["cart.ts"])
  await runIslandPlugins(plugins, app, ["cart.ts"])
  await runIslandPlugins(plugins, app, ["cart.ts"])
  expect(calls).toEqual(["session", "session", "cart", "created"])
})

test("a swap shares unfinished island setup and waits for its dependencies", async () => {
  const { app } = islandContext('{"route":"index","state":{}}', { baseURL: "/" })
  const calls: string[] = []
  const started = Promise.withResolvers<void>()
  const gate = Promise.withResolvers<void>()
  const plugins = [
    {
      name: "session",
      file: "session.ts",
      load: async () => ({
        default: {
          async setup() {
            calls.push("session")
            started.resolve()
            await gate.promise
            return { provide: { session: true } }
          },
          hooks: { "app:created": () => calls.push("created") },
        },
      }),
    },
    {
      name: "cart",
      file: "cart.ts",
      load: async () => ({
        default: {
          dependsOn: ["session"],
          setup: () => void calls.push("session" in app ? "cart" : "missing"),
        },
      }),
    },
  ]
  const first = runIslandPlugins(plugins, app, ["session.ts"])
  await started.promise
  const swap = runIslandPlugins(plugins, app, ["session.ts", "cart.ts"])
  await new Promise<void>((resolve) => setImmediate(resolve))
  gate.resolve()
  await Promise.all([first, swap])
  expect(calls).toEqual(["session", "created", "cart"])
})
