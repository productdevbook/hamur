import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { $fetch as appFetch, createFetch, FetchError } from "./index.ts"
import { setFetchBaseURL } from "./page-base.ts"
import { isNetworkError } from "./online.ts"
import { $fetch as serverFetch } from "../server/fetch.ts"
import { FetchError as ServerFetchError } from "../server/index.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

test("hamur/app exports the same FetchError and createFetch as hamur/server", () => {
  expect(FetchError).toBe(ServerFetchError)
  expect(typeof createFetch).toBe("function")
})

test("without a server build hamur/app's $fetch is the plain client: a path goes to the network fetch, not the handler", async () => {
  const handler = createAppHandler({ routes: [], adapter: { render: async () => ({ body: "" }) }, rootId: "r" })
  const original = globalThis.fetch
  const seen: string[] = []
  globalThis.fetch = (async (input: RequestInfo | URL) => (
    seen.push(String(input)),
    Response.json({ via: "network" })
  )) as typeof fetch
  try {
    expect(await appFetch("/api/x")).toEqual({ via: "network" })
    expect(seen).toEqual(["/api/x"])
    expect(appFetch).not.toBe(serverFetch)
  } finally {
    globalThis.fetch = original
    await handler.close()
  }
})

test("the client $fetch puts the app's base before a URL starting with /", async () => {
  const original = globalThis.fetch
  const seen: string[] = []
  globalThis.fetch = (async (input: RequestInfo | URL) => (seen.push(String(input)), Response.json({}))) as typeof fetch
  try {
    await createFetch({ baseURL: "/base/" })("/api/x", { query: { a: 1 } })
    setFetchBaseURL("/base/")
    await appFetch("/api/x")
    await appFetch("/base/api/y", { baseURL: "/" })
    await appFetch("https://example.com/a")
    setFetchBaseURL("/")
    await appFetch("/api/x")
    expect(seen).toEqual(["/base/api/x?a=1", "/base/api/x", "/base/api/y", "https://example.com/a", "/api/x"])
  } finally {
    setFetchBaseURL("/")
    globalThis.fetch = original
  }
})

test("a client bundle importing $fetch from hamur/app has no server runtime; the server bundle calls in process", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import { $fetch } from "hamur/app";\nexport default () => "home";\nglobalThis.__fetchProbe = $fetch;`,
    "/api/answer": `export default () => ({ answer: 42 });`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await build(hamur)
  const assets = join(app.root, ".output/public/_hamur")
  const client = (
    await Promise.all(
      (await readdir(assets)).filter((file) => file.endsWith(".js")).map((file) => Bun.file(join(assets, file)).text()),
    )
  ).join("\n")
  expect(client).toContain("FetchError")
  for (const marker of [
    "createAppHandler",
    "runHandler",
    "src/server/handler",
    "useStorage",
    "src/server/storage",
    "useSession",
    "src/server/session",
    "setAppFetch",
    "src/server/",
    "server/telemetry/",
    "server/crypto/",
    "server/memo.ts",
    "server/context.ts",
  ]) {
    expect(client).not.toContain(marker)
  }
  const server = await import(join(app.root, ".output/server/index.mjs"))
  const response: Response = await server.default.fetch(new Request("http://localhost/"))
  expect(response.status).toBe(200)
  const probe = (globalThis as Record<string, unknown>).__fetchProbe as typeof appFetch
  const original = globalThis.fetch
  globalThis.fetch = (() => Promise.reject(new Error("network used"))) as unknown as typeof fetch
  try {
    expect(await probe("/api/answer")).toEqual({ answer: 42 })
  } finally {
    globalThis.fetch = original
    delete (globalThis as Record<string, unknown>).__fetchProbe
  }
})

test("the browser $fetch and a createFetch client mark a GET or HEAD TypeError while offline as a network error, never an HTTP error, a POST or an online TypeError", async () => {
  const real = globalThis.fetch
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator")
  let onLine = false
  Object.defineProperty(globalThis, "navigator", {
    value: {
      get onLine() {
        return onLine
      },
    },
    configurable: true,
    writable: true,
  })
  let mode: "down" | "500" = "down"
  globalThis.fetch = (async () =>
    mode === "down"
      ? Promise.reject(new TypeError("Failed to fetch"))
      : new Response("no", { status: 500 })) as unknown as typeof fetch
  const failure = (call: Promise<unknown>) => call.catch((error: unknown) => error)
  try {
    const down = await failure(appFetch("/x", { retry: 0 }))
    expect(down).toBeInstanceOf(TypeError)
    expect(isNetworkError(down)).toBe(true)
    expect(isNetworkError(await failure(createFetch()("/x", { retry: 0 })))).toBe(true)
    expect(isNetworkError(await failure(appFetch("/x", { method: "HEAD", retry: 0 })))).toBe(true)
    expect(isNetworkError(await failure(appFetch("/x", { method: "POST", body: { a: 1 }, retry: 0 })))).toBe(false)
    expect(isNetworkError(await failure(createFetch()("/x", { method: "DELETE", retry: 0 })))).toBe(false)
    onLine = true
    expect(isNetworkError(await failure(appFetch("/x", { retry: 0 })))).toBe(false)
    mode = "500"
    onLine = false
    const failed = await failure(appFetch("/x", { retry: 0 }))
    expect(failed).toBeInstanceOf(FetchError)
    expect(isNetworkError(failed)).toBe(false)
  } finally {
    globalThis.fetch = real
    if (navigatorDescriptor) Object.defineProperty(globalThis, "navigator", navigatorDescriptor)
    else delete (globalThis as Record<string, unknown>).navigator
  }
})
