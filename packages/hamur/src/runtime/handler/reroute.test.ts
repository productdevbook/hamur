import { afterEach, expect, spyOn, test } from "bun:test"
import { rawRoutes } from "../../../../../tests/utils/route.ts"
import { createError } from "../../app/error.ts"
import type { LazyRoute } from "../../app/routes.ts"
import type { HamurEvent } from "../../server/event.ts"
import { eventHandler } from "../../server/handler.ts"
import { createMcpMetadata } from "../../server/mcp/metadata.ts"
import { setReroute } from "../../shared/reroute.ts"
import { createAppHandler } from "../handler.ts"

afterEach(() => setReroute(undefined))

/** `input` returns `path` for `/a`. */
const sends = (path: string) => setReroute({ input: (url) => (url.pathname === "/a" ? path : undefined) })

const page = (name: string): LazyRoute => ({
  name,
  path: `/${name}`,
  children: [],
  component: async () => ({ default: name }),
})

const route = (path: string, answer: (event: HamurEvent) => unknown) =>
  rawRoutes([{ name: path, path, handler: async () => ({ default: eventHandler(answer) }) }])

function app(options: Partial<Parameters<typeof createAppHandler>[0]> = {}) {
  const handler = createAppHandler({
    routes: [page("a"), page("b")],
    adapter: { render: async (ctx) => ({ body: `<p>${ctx.route.name}</p>` }) },
    rootId: "r",
    errorPage: "E",
    writeLine: () => {},
    ...options,
  })
  return (init?: RequestInit) =>
    handler.fetch(new Request("http://localhost/a", { headers: { accept: "text/html" }, ...init }))
}

test("each endpoint answers the path input returned", async () => {
  const get = app({
    graphql: () => ({ path: "/graphql", serve: async () => new Response("the graphql endpoint") }),
    openapi: {
      path: "/openapi.json",
      ui: { path: "/reference", serve: () => new Response("the reference") },
      serve: async () => new Response("the document"),
    },
    webManifest: { name: "The manifest" },
    server: { syncedState: { path: "/synced" } },
  })
  for (const [path, text] of [
    ["/graphql", "the graphql endpoint"],
    ["/openapi.json", "the document"],
    ["/reference", "the reference"],
    ["/manifest.webmanifest", "The manifest"],
  ] as const) {
    sends(path)
    expect(await (await get()).text()).toContain(text)
  }
  sends("/synced")
  expect((await get()).status).toBe(426)
})

test("the server component, server island and task endpoints answer the path input returned", async () => {
  const get = app({ taskEndpoint: { http: { token: { "~env": "REROUTE_TEST_TASKS_TOKEN" } } } })
  for (const path of ["/_hamur/components/Card", "/_hamur/islands/Card"]) {
    sends(path)
    const refused = await get({ method: "DELETE" })
    expect([refused.status, refused.headers.get("allow")]).toEqual([405, "GET, HEAD, POST"])
  }
  sends("/_hamur/tasks/report")
  expect((await get({ method: "POST" })).status).toBe(503)
})

test("a path input writes on its URL and does not return changes nothing", async () => {
  for (const result of [undefined, "/a"]) {
    setReroute({
      input: (url) => {
        url.pathname = "/b"
        return result
      },
    })
    let ran = 0
    const get = app({ routes: [page("a")], serverRoutes: route("/b", () => ({ ran: ++ran })) })
    const answer = await get()
    expect([answer.status, await answer.text()]).toEqual([200, expect.stringContaining("<p>a</p>")])
    expect(ran).toBe(0)
  }
})

test("the path input returns meets its own rules, as a string and as the URL it was given", async () => {
  for (const asURL of [false, true]) {
    setReroute({
      input: (url) => {
        if (url.pathname !== "/a") return undefined
        url.pathname = "/b"
        return asURL ? url : "/b"
      },
    })
    let ran = 0
    const get = app({
      routes: [],
      serverRoutes: route("/b", () => ({ ran: ++ran })),
      routeRules: { "/b": { basicAuth: { username: "a", password: "b" } } },
    })
    expect((await get()).status).toBe(401)
    expect(ran).toBe(0)
    const allowed = await get({ headers: { authorization: `Basic ${btoa("a:b")}` } })
    expect(await allowed.json()).toEqual({ ran: 1 })
  }
})

test("the request log filters by the path asked for, not the one input returned", async () => {
  sends("/b")
  for (const [skip, records] of [
    ["/b", 1],
    ["/a", 0],
  ] as const) {
    const lines: string[] = []
    const get = app({
      serverRoutes: route("/b", () => ({ from: "b" })),
      routes: [],
      server: { requestLog: { skip: [skip] } },
      writeLine: (_level, line) => void lines.push(line),
    })
    expect(await (await get()).json()).toEqual({ from: "b" })
    expect(lines.filter((line) => line.includes('"status":200'))).toHaveLength(records)
  }
})

test("a 401 has the MCP challenge of the path asked for, not of the one input returned", async () => {
  sends("/b")
  const get = app({
    routes: [],
    serverRoutes: route("/b", () => {
      throw createError({ status: 401 })
    }),
    mcpMetadata: createMcpMetadata([
      { route: "/a", authorizationServers: ["https://auth.example.com"] },
      { route: "/b", authorizationServers: ["https://auth.example.com"] },
    ]),
  })
  const refused = await get()
  expect(refused.status).toBe(401)
  expect(refused.headers.get("www-authenticate")).toBe(
    'Bearer resource_metadata="http://localhost/.well-known/oauth-protected-resource/a"',
  )
})

test("the warning of a nonce page under a cache-control rule names the path asked for, not the one input returned", async () => {
  sends("/b")
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const get = app({
      dev: true,
      writeLine: undefined,
      server: { requestLog: false },
      routeRules: { "/*": { headers: { "cache-control": "public, s-maxage=600" } } },
      serverMiddleware: [
        {
          name: "nonce",
          handler: async () => ({
            default: eventHandler((event) => void (event.context.nonce = "Tk9OQ0Utbm9uY2Utbm9uY2UtMTI=")),
          }),
        },
      ],
    })
    expect((await get()).headers.get("cache-control")).toBe("no-store")
    expect(warn.mock.calls.flat().join("\n")).toContain("headers.cache-control is ignored on /a:")
  } finally {
    warn.mockRestore()
  }
})
