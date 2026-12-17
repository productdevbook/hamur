import { describe, expect, spyOn, test } from "bun:test"
import type { RenderContext } from "../adapter/types.ts"
import type { AppContext } from "../app/app.ts"
import type { AppPluginRecord } from "../app/plugin.ts"
import { navigateTo } from "../app/redirect.ts"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler } from "./handler.ts"
import { rootPlugins } from "../../../../tests/utils/route.ts"

const route = (name: string, path: string, component: unknown = name): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: component }),
})
const record = (name: string, plugin: (app: AppContext) => unknown): AppPluginRecord => ({
  name,
  load: async () => ({ default: plugin }),
})

function setup(plugins: AppPluginRecord[], routes: LazyRoute[] = [route("index", "/")]) {
  const renders: RenderContext[] = []
  const handler = createAppHandler({
    routes,
    plugins,
    adapter: { render: async (ctx) => (renders.push(ctx), { body: "" }) },
    rootId: "r",
    errorPage: "E",
    config: { public: { api: "/api", theme: "dark" } },
  })
  return { handler, renders }
}

test("each request gets its own app context; the adapter's ctx.app has the provides, config and the request head", async () => {
  let runs = 0
  const { handler, renders } = setup([record("count", () => ({ provide: { run: ++runs } }))])
  await handler.fetch(new Request("http://localhost/"))
  await handler.fetch(new Request("http://localhost/"))
  const [first, second] = renders.map((ctx) => ctx.app as AppContext & { run: number })
  expect([first!.run, second!.run]).toEqual([1, 2])
  expect(first!.hooks).not.toBe(second!.hooks)
  expect(first!.config).toEqual({
    public: { api: "/api", theme: "dark" },
    runtimeApp: { baseURL: "/", buildAssetsDir: "/_hamur/" },
  })
  expect(first!.head).toBe(renders[0]!.head as AppContext["head"])
})

test("the error page of an unmatched path renders with the plugins run and their page:error hook called", async () => {
  const errors: number[] = []
  const { handler, renders } = setup([
    record("errors", (app) => {
      app.hooks.hook("page:error", (error) => void errors.push(error.status))
      return { provide: { helper: "h" } }
    }),
  ])
  expect(
    (await handler.fetch(new Request("http://localhost/missing", { headers: { accept: "text/html" } }))).status,
  ).toBe(404)
  expect(errors).toEqual([404])
  expect((renders[0]!.app as AppContext & { helper: string }).helper).toBe("h")
})

test("a render error reuses the request's app context for the error page with a fresh head", async () => {
  const error = spyOn(console, "error").mockImplementation(() => {})
  try {
    let runs = 0
    const renders: RenderContext[] = []
    const handler = createAppHandler({
      routes: [route("index", "/")],
      plugins: [record("count", () => void runs++)],
      adapter: {
        render: async (ctx) => {
          renders.push(ctx)
          if (!ctx.tree.error) throw new Error("boom")
          return { body: "" }
        },
      },
      rootId: "r",
      errorPage: "E",
    })
    expect((await handler.fetch(new Request("http://localhost/"))).status).toBe(500)
    expect(runs).toBe(1)
    expect(renders[1]!.app).toBe(renders[0]!.app)
    expect(renders[1]!.head).not.toBe(renders[0]!.head)
    expect((renders[1]!.app as AppContext).head).toBe(renders[1]!.head as AppContext["head"])
  } finally {
    error.mockRestore()
  }
})

describe("navigateTo in an app plugin", () => {
  async function answered(plugins: AppPluginRecord[], path = "/", headers: Record<string, string> = {}) {
    const hooked: unknown[] = []
    const logged = spyOn(console, "error").mockImplementation(() => {})
    try {
      const renders: RenderContext[] = []
      const handler = createAppHandler({
        routes: [route("index", "/"), route("post", "/posts/:id")],
        plugins,
        serverRoot: rootPlugins([
          {
            load: async () => ({
              default: (server) => void server.hooks.hook("error", (error) => void hooked.push(error)),
            }),
          },
        ]),
        adapter: { render: async (ctx) => (renders.push(ctx), { body: "" }) },
        rootId: "r",
        errorPage: "E",
      })
      const response = await handler.fetch(new Request(`http://localhost${path}`, { headers }))
      return { response, hooked, renders, logs: logged.mock.calls.length }
    } finally {
      logged.mockRestore()
    }
  }

  test("answers the document with the redirect, its cookies and status; the error hook and the log do not see it", async () => {
    const { response, hooked, renders, logs } = await answered([
      record("session", async (app) => {
        app.cookies!.set("from", "plugin")
        await navigateTo("/login")
      }),
      record("after", () => {
        throw new Error("runs after the redirect")
      }),
    ])
    expect([response.status, response.headers.get("location")]).toEqual([302, "/login"])
    expect(response.headers.get("set-cookie")).toStartWith("from=")
    expect([hooked, renders, logs]).toEqual([[], [], 0])
    const named = await answered([
      record("moved", () => navigateTo({ name: "post", params: { id: "7" } }, { redirectCode: 301 })),
    ])
    expect([named.response.status, named.response.headers.get("location")]).toEqual([301, "/posts/7"])
  })

  test("to the URL being answered is a 500 that names the loop", async () => {
    const { response, hooked } = await answered([record("self", () => navigateTo("/"))])
    expect(response.status).toBe(500)
    expect(response.headers.get("location")).toBeNull()
    expect(hooked).toEqual([
      expect.objectContaining({ message: 'Redirect loop: "/" was reached twice in one navigation' }),
    ])
  })

  test("to another origin needs external: true", async () => {
    const away = (external: boolean) =>
      answered([record("away", () => navigateTo("https://other.example/x" as string, { external }))])
    const allowed = await away(true)
    expect([allowed.response.status, allowed.response.headers.get("location")]).toEqual([
      302,
      "https://other.example/x",
    ])
    const refused = await away(false)
    expect([refused.response.status, refused.response.headers.get("location")]).toEqual([500, null])
  })

  test("beside a plugin that fails at the same time is not followed: the errors stand", async () => {
    const parallel = (name: string, setup: () => unknown): AppPluginRecord => ({
      name,
      load: async () => ({ default: { parallel: true, setup } }),
    })
    const { response, hooked } = await answered([
      parallel("broken", async () => {
        throw new Error("no session store")
      }),
      parallel("moved", async () => navigateTo("/login")),
    ])
    expect([response.status, response.headers.get("location")]).toEqual([500, null])
    expect(hooked).toHaveLength(1)
  })

  test("while an error page starts the app shows the built-in error page", async () => {
    const { response, renders } = await answered([record("session", () => navigateTo("/login"))], "/missing", {
      accept: "text/html",
    })
    expect([response.status, response.headers.get("location")]).toEqual([404, null])
    expect(await response.text()).toContain("<h1>404</h1>")
    expect(renders).toEqual([])
  })
})
