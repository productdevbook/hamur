import { describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { defineMiddleware, definePlugin } from "hamur/server"
import { createAppHandler } from "../../../hamur/src/runtime/handler.ts"
import type { RequestStore } from "../../../hamur/src/server/context.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { linkRequest } from "../../../hamur/src/server/telemetry/request-id.ts"
import { markPrerender } from "../../../hamur/src/shared/prerender.ts"
import { siteBase } from "../../../hamur/src/shared/site.ts"
import { createDeploymentGate } from "./deployment.ts"
import { servedPaths, servesPath } from "./request.ts"

const ELSEWHERE = "This deployment serves the admin; the site is at https://example.com"

/** An app whose middleware answers every path, with a file of `public/` and a route rule's redirect, behind the gate. */
function serve({ baseURL = "/", url = "https://example.com", login = "/login" } = {}) {
  const gate = createDeploymentGate({ baseURL, adminPath: "/admin", login, buildAssetsDir: "/_hamur/" })
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    runtime: { name: "bun" },
    baseURL,
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    site: siteBase({ ...(url ? { url } : {}), name: "Example" }, "production"),
    siteEnv: {},
    routeRules: { "/old": { redirect: "/" } },
    server: { logLevel: "silent" },
    files: {
      read: async (path: string) =>
        path === "logo.txt" ? { open: () => "a public file", size: 13, mtimeMs: 0 } : undefined,
    },
    serverRoot: [
      {
        door: ".hamur/cms/server/door.ts",
        kind: "module",
        server: {
          plugins: [definePlugin(({ hooks }) => void hooks.hook("request", gate))],
          middleware: [defineMiddleware(() => new Response("served"))],
        },
      },
    ],
  } as unknown as Parameters<typeof createAppHandler>[0])
  const fetch = (request: Request) => handler.fetch(request)
  const at = async (path: string, method = "GET") => {
    const response = await fetch(new Request(`https://admin.test${path}`, { method }))
    const text = await response.text()
    return text === "served" ? text : [response.status, /<p>(.*?)<\/p>/.exec(text)?.[1]]
  }
  return { at, fetch }
}

describe("what the admin deployment serves", () => {
  for (const base of ["", "/docs"])
    test(`the admin, its API, Hamur's own files and the sign-in page, each with the paths below it${base && ", below app.baseURL"}`, async () => {
      const { at } = serve({ baseURL: `${base}/` })
      for (const path of [
        "/admin",
        "/admin/c/posts",
        "/admin/api/settings",
        "/api/_cms/posts",
        "/_hamur/auth/session",
        "/login",
        "/login/",
        "/login?redirect=%2Fadmin",
        "/login/github",
      ])
        for (const method of ["GET", "POST"]) expect([path, await at(base + path, method)]).toEqual([path, "served"])
      for (const path of [
        "/",
        "/logo.txt",
        "/old",
        "/adminx",
        "/Admin",
        "/login-help",
        "/de/login",
        "/auth/github",
        "/api/posts",
        "/api/_cmsx",
        "/_hamurx",
        "/%61dmin",
        "/login/../posts",
        "/login/%2e%2e/posts",
      ])
        for (const method of ["GET", "POST"])
          expect([path, await at(base + path, method)]).toEqual([path, [404, ELSEWHERE]])
      if (base) expect(await at("/admin")).toEqual([404, ELSEWHERE])
    })

  test("without site.url the message names no site", async () => {
    expect(await serve({ url: "" }).at("/")).toEqual([404, "This deployment serves the admin"])
  })

  test('a login path "/" serves the first page alone, not the site below it', async () => {
    const { at } = serve({ login: "/" })
    for (const path of ["/", "/?redirect=%2Fadmin", "/admin"]) expect(await at(path)).toBe("served")
    for (const path of ["/about", "/login", "/logo.txt"]) expect(await at(path)).toEqual([404, ELSEWHERE])
  })

  test("a call the server makes itself and a page the build prerenders pass", async () => {
    const { fetch } = serve()
    const call = new Request("https://admin.test/api/posts")
    linkRequest(call, createEvent(new Request("https://admin.test/login")))
    expect(await (await fetch(call)).text()).toBe("served")
    expect(await (await fetch(markPrerender(new Request("https://admin.test/about")))).text()).toBe("served")
  })

  test("a login path is compared as a request holds it, and app.buildAssetsDir is served unless it is the root", () => {
    const own = servedPaths("/admin", "/giriş", "/assets/")
    for (const path of ["/giri%C5%9F", "/giri%C5%9F/github", "/assets/a.js", "/_hamur/auth/session"])
      expect([path, servesPath(path, own)]).toEqual([path, true])
    for (const path of ["/giris", "/assetsx", undefined]) expect([path, servesPath(path, own)]).toEqual([path, false])
    expect(servesPath("/a.js", servedPaths("/admin", "/login", "/"))).toBe(false)
  })
})
