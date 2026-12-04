import { expect, spyOn, test } from "bun:test"
import type { RenderContext } from "../adapter/types.ts"
import type { AppContext } from "../app/app.ts"
import type { AppPluginRecord } from "../app/plugin.ts"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler } from "./handler.ts"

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
