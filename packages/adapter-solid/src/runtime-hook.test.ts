import { expect, test } from "bun:test"
import { join } from "node:path"
import type { RenderContext } from "hamur/adapter"
import { createAppContext, createHead, createState } from "hamur/adapter"
import { onAppReady, useRuntimeHook } from "./index.ts"
import { render } from "./runtime/server.ts"

test("on the server onAppReady does nothing", async () => {
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  let ran = 0
  const Page = () => {
    useRuntimeHook("page:finish", () => void ran++)
    onAppReady(() => void ran++)
    return "page"
  }
  const context = {
    url: new URL("http://localhost/"),
    route: {
      name: "index",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    tree: { components: [{ id: "p", component: Page }] },
    payload: {},
    head: {},
    app,
    stream: false,
    baseURL: "/",
    href: (to: string) => to,
  } as unknown as RenderContext
  await render(context)
  await app.hooks.callHook("app:mounted", app)
  await new Promise((resolve) => setTimeout(resolve, 10))
  expect(ran).toBe(0)
})

test("a component's hooks stop with it, page:data comes before page:finish, onAppReady fires once after app:mounted and a throw is logged", async () => {
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/runtime-hook-client.ts")], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  const result = JSON.parse(out)
  expect(result.readyBefore).toBe(0)
  expect(result.ready).toBe(1)
  expect(result.whileMounted).toEqual(['data {"index":{"n":1}}', "finish"])
  expect(result.order).toEqual(result.whileMounted)
  expect(result.errors).toEqual(["boom"])
})
