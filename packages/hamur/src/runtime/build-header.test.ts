import { afterEach, expect, spyOn, test } from "bun:test"
import { createHooks } from "../hooks/index.ts"
import type { AppContext } from "../app/app.ts"
import { createAppUpdate } from "../app/app-update.ts"
import { setBuildId } from "../app/data.ts"
import type { AppHooks } from "../app/hooks.ts"
import { serverFunctionStub } from "../app/server-function-call.ts"
import { defineHandler } from "./function.ts"
import { createAppHandler } from "./handler.ts"

const ID = "0123456789abcdef"
const manifest = { entry: "/_hamur/e.js", css: [], routes: {} }
const expected = new Bun.CryptoHasher("sha256").update(JSON.stringify(manifest)).digest("hex").slice(0, 16)

const adapter = {
  async render(ctx: { tree: { components: Array<{ component: unknown; props?: Record<string, unknown> }> } }) {
    const entry = ctx.tree.components.at(-1)!
    return {
      body:
        typeof entry.component === "function" ? String(await entry.component(entry.props ?? {}, ctx)) : "<main></main>",
    }
  },
}

function make(dev: boolean, baseURL?: string) {
  const fn = defineHandler({ handler: (value: string) => value })
  const failing = defineHandler({
    handler: () => {
      throw new Error("boom")
    },
  })
  const serverFunctions = new Map([
    [ID, { name: "a", label: "a.ts#a", method: fn.method, load: async () => fn }],
    ["fail", { name: "b", label: "a.ts#b", method: failing.method, load: async () => failing }],
  ])
  const handler = createAppHandler({
    routes: [],
    adapter: adapter as never,
    rootId: "r",
    manifest,
    dev,
    serverFunctions,
    serverComponents: new Map([["Card", async () => ({ default: () => "<p>card</p>" })]]),
    serverIslands: new Map([["Cart", async () => ({ default: () => "<p>cart</p>" })]]),
    server: { logLevel: "silent" },
    ...(baseURL ? { baseURL } : {}),
  } as never)
  const at = (path: string, init?: RequestInit) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "application/json" }, ...init }))
  return { at, handler }
}

test("every answer of _hamur/fn/, _hamur/islands/ and _hamur/components/ carries the server's build id, errors and unknown names included", async () => {
  const { at } = make(false)
  const answers = [
    await at(`/_hamur/fn/${ID}`, {
      method: "POST",
      body: JSON.stringify("x"),
      headers: { "content-type": "application/json" },
    }),
    await at(`/_hamur/fn/${ID}`, { method: "DELETE" }),
    await at("/_hamur/fn/fail", { method: "POST", body: "null", headers: { "content-type": "application/json" } }),
    await at("/_hamur/fn/missing", { method: "POST", body: "null", headers: { "content-type": "application/json" } }),
    await at("/_hamur/components/Card"),
    await at("/_hamur/components/Nope"),
    await at("/_hamur/islands/Cart"),
    await at("/_hamur/islands/Nope"),
  ]
  expect(answers.map((answer) => answer.headers.get("x-hamur-build"))).toEqual(answers.map(() => expected))
  expect(answers.map((answer) => answer.status)).toContain(404)
  expect(answers.map((answer) => answer.status)).toContain(500)
})

test("the header is on no other answer, and hamur dev sends none", async () => {
  const { at } = make(false)
  expect((await at("/")).headers.has("x-hamur-build")).toBe(false)
  expect((await at("/_hamur/other")).headers.has("x-hamur-build")).toBe(false)
  const dev = make(true)
  expect((await dev.at("/_hamur/components/Card")).headers.has("x-hamur-build")).toBe(false)
  expect(
    (
      await dev.at(`/_hamur/fn/${ID}`, {
        method: "POST",
        body: JSON.stringify("x"),
        headers: { "content-type": "application/json" },
      })
    ).headers.has("x-hamur-build"),
  ).toBe(false)
})

test("under app.baseURL the endpoints below it carry the header", async () => {
  const { at } = make(false, "/base/")
  expect((await at("/base/_hamur/components/Card")).headers.get("x-hamur-build")).toBe(expected)
})

const restores: Array<() => void> = []
afterEach(() => {
  restores.splice(0).forEach((restore) => restore())
  setBuildId(undefined)
})

test("the stub sends the tab's build id, and an answer with another one starts a check of the version file", async () => {
  const { handler } = make(false)
  const sent: Array<string | null> = []
  const urls: string[] = []
  const spy = spyOn(globalThis, "fetch").mockImplementation(((input: string, init?: RequestInit) => {
    sent.push(new Headers(init?.headers).get("x-hamur-build"))
    return handler.fetch(new Request(new URL(input, "http://localhost"), init))
  }) as typeof fetch)
  restores.push(() => spy.mockRestore())
  setBuildId("tab-build")
  const app = { hooks: createHooks<AppHooks>() } as unknown as AppContext
  createAppUpdate(app).start(
    { buildId: "tab-build", baseURL: "/", pollInterval: false, reloadOnNavigate: true },
    {
      fetch: async (url) => (urls.push(url), Response.json({ buildId: expected, time: 1 })),
      now: () => 0,
      setInterval: () => undefined,
      document: { visibilityState: "visible", addEventListener() {} },
    },
  )
  expect(await serverFunctionStub<string, string>(ID, { method: "POST", url: `/_hamur/fn/${ID}` })("hi")).toBe("hi")
  expect(sent).toEqual(["tab-build"])
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(urls).toEqual(["/_version.json"])
  expect(createAppUpdate(app).get().available).toBe(true)
})
