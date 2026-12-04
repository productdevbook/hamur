import { expect, test } from "bun:test"
import type { RenderContext } from "../adapter/types.ts"
import { runtimeConfigOf, type AppContext } from "../app/app.ts"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler } from "./handler.ts"

const route = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

test("the app context carries the handler's base URL and assets directory for useRuntimeConfig().app, outside the payload", async () => {
  const renders: RenderContext[] = []
  const handler = createAppHandler({
    routes: [route("index", "/docs/")],
    adapter: { render: async (ctx) => (renders.push(ctx), { body: "" }) },
    rootId: "r",
    baseURL: "/base",
    buildAssetsDir: "/_assets/",
    config: { public: { api: "/api" } },
  })
  const response = await handler.fetch(new Request("http://localhost/base/docs/"))
  const app = renders[0]!.app as AppContext
  expect(runtimeConfigOf(app)).toEqual({
    public: { api: "/api" },
    app: { baseURL: "/base/", buildAssetsDir: "/_assets/" },
  })
  expect(renders[0]!.payload.config).toEqual({ public: { api: "/api" } })
  expect(await response.text()).not.toContain("runtimeApp")
})
