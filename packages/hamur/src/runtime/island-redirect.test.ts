import { afterEach, expect, spyOn, test } from "bun:test"
import { HamurError } from "../app/error.ts"
import { inMiddleware, isRedirect, navigateTo, setNavigateTarget, type HamurRedirect } from "../app/redirect.ts"
import { serverFunctionStub } from "../app/server-function-call.ts"
import { HEADER } from "../app/server-function.ts"
import { appGlobal } from "../shared/app-id.ts"
import { islandContext, runIslandPlugins } from "./island-app.ts"

const restores: Array<() => void> = []
afterEach(() => {
  restores.splice(0).forEach((restore) => restore())
  setNavigateTarget(undefined)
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
  globals[appGlobal("_islands")] = true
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
