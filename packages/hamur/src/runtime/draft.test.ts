import { afterAll, beforeAll, expect, test } from "bun:test"
import type { RouteRule } from "../config/types.ts"
import type { LazyRoute } from "../app/routes.ts"
import { configureAppKey } from "../server/crypto/app-key.ts"
import { DRAFT_COOKIE } from "../server/draft.ts"
import { useDraftMode } from "../server/draft-mode.ts"
import { memoryDriver } from "../server/storage/drivers/memory.ts"
import { mountStorage } from "../server/storage/index.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { defineHandler } from "./function.ts"
import { createAppHandler } from "./handler.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { readsOf } from "../../../../tests/utils/server-reads.ts"

const KEY = btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => (i * 13 + 5) & 0xff)))
const saved = process.env.HAMUR_KEY
const silent = { dev: false, warn: () => {} }

beforeAll(() => {
  process.env.HAMUR_KEY = KEY
})
afterAll(() => {
  if (saved === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = saved
  configureAppKey(saved, silent)
})

function setup(routeRules: Record<string, RouteRule>, options: Partial<Parameters<typeof createAppHandler>[0]> = {}) {
  mountStorage("cache", memoryDriver())
  const counts = { page: 0, api: 0, fn: 0 }
  const post: LazyRoute = {
    name: "post",
    path: "/post",
    children: [],
    component: async () => ({ default: "post" }),
    ...readsOf({ post: (_input, { event }) => ({ n: ++counts.page, draft: useDraftMode(event).enabled }) }),
  }
  const read = defineHandler({ method: "GET", cache: { maxAge: 60 }, handler: () => ++counts.fn })
  const handler = createAppHandler({
    routes: [post],
    adapter: {
      render: async ({ payload }) => ({
        body: `<p>${JSON.stringify((payload.reads as Record<string, { post: unknown }> | undefined)?.post?.post)}|${String(payload.draft === true)}</p>`,
      }),
    },
    rootId: "r",
    server: { logLevel: "silent" },
    serverRoutes: rawRoutes([
      {
        name: "draft",
        path: "/api/draft",
        handler: async () =>
          ({
            default: (event: Parameters<typeof useDraftMode>[0]) => (useDraftMode(event).enable(), { on: true }),
          }) as never,
      },
      { name: "count", path: "/api/count", handler: async () => ({ default: () => ({ n: ++counts.api }) }) as never },
    ]),
    serverFunctions: new Map([
      ["read", { name: "todo.read", label: "todo.ts#read", method: read.method, load: async () => read }],
    ]),
    routeRules,
    ...options,
  })
  const get = (path: string, cookie?: string, headers: Record<string, string> = {}) =>
    handler.fetch(
      new Request(`http://localhost${path}`, {
        headers: {
          ...(path.startsWith("/api/") || path.startsWith("/_hamur/") ? {} : { accept: "text/html" }),
          ...(cookie ? { cookie } : {}),
          ...headers,
        },
      }),
    )
  const enable = async () => {
    const answer = await get("/api/draft")
    const line = answer.headers.getSetCookie().find((entry) => entry.startsWith(`${DRAFT_COOKIE}=`))
    expect(line).toBeDefined()
    return line!.split(";")[0]!
  }
  return { get, enable, counts }
}

test("an swr page is cached; a draft request renders it fresh with useDraftMode(event).enabled in its read, payload draft and private, no-store, and stores nothing", async () => {
  const { get, enable } = setup(
    { "/post": { swr: 3600 }, "/api/count": { swr: 3600 } },
    { cdnTagHeader: "netlify-cache-tag", runtime: { name: "netlify" }, lifetime: "request", startup: "request" },
  )
  const first = await get("/post")
  expect(await first.text()).toContain(`<p>{"n":1,"draft":false}|false</p>`)
  expect(first.headers.get("cache-control")).toStartWith("public, s-maxage=3600")
  expect(first.headers.has("netlify-cache-tag")).toBe(true)
  expect(await (await get("/post")).text()).toContain(`{"n":1,"draft":false}`)

  const cookie = await enable()
  const draft = await get("/post", cookie)
  expect(await draft.text()).toContain(`<p>{"n":2,"draft":true}|true</p>`)
  expect(draft.headers.get("cache-control")).toBe("private, no-store")
  expect(draft.headers.has("netlify-cache-tag")).toBe(false)
  expect(draft.headers.has("netlify-cdn-cache-control")).toBe(false)
  expect(await (await get("/post", cookie)).text()).toContain(`{"n":3,"draft":true}`)

  const published = await get("/post")
  expect(await published.text()).toContain(`<p>{"n":1,"draft":false}|false</p>`)
  expect(published.headers.get("cache-control")).toStartWith("public, s-maxage=3600")
})

test("a draft request skips the rule cache of a server route and a cached GET function, and neither stores its answer", async () => {
  const { get, enable, counts } = setup({ "/api/count": { swr: 3600 } })
  await get("/api/count")
  await get("/api/count")
  await get(`/_hamur/fn/read?input=${encodeURIComponent(stringify(1))}`)
  await get(`/_hamur/fn/read?input=${encodeURIComponent(stringify(1))}`)
  expect([counts.api, counts.fn]).toEqual([1, 1])

  const cookie = await enable()
  const api = await get("/api/count", cookie)
  expect(await api.json()).toEqual({ n: 2 })
  expect(api.headers.get("cache-control")).toBe("private, no-store")
  const fn = await get(`/_hamur/fn/read?input=${encodeURIComponent(stringify(1))}`, cookie)
  expect((parse(await fn.text()) as { value: number }).value).toBe(2)
  expect(fn.headers.get("cache-control")).toBe("private, no-store")

  expect(await (await get("/api/count")).json()).toEqual({ n: 1 })
  expect(
    (parse(await (await get(`/_hamur/fn/read?input=${encodeURIComponent(stringify(1))}`)).text()) as { value: number })
      .value,
  ).toBe(1)
})

test("a forged or tampered draft cookie is ignored: the cached page answers", async () => {
  const { get, enable } = setup({ "/post": { swr: 3600 } })
  expect(await (await get("/post")).text()).toContain(`{"n":1,"draft":false}`)
  const cookie = await enable()
  const tampered = `${cookie.slice(0, -2)}${cookie.endsWith("AA") ? "BA" : "AA"}`
  for (const value of [
    tampered,
    `${DRAFT_COOKIE}=1`,
    `${DRAFT_COOKIE}=${"0".repeat(16)}.${cookie.slice(cookie.lastIndexOf(".") + 1)}`,
  ]) {
    const answer = await get("/post", value)
    expect(await answer.text()).toContain(`{"n":1,"draft":false}|false`)
    expect(answer.headers.get("cache-control")).toStartWith("public, s-maxage=3600")
  }
})

test("on bun and node a draft request renders a prerendered page instead of its file; assets are still served", async () => {
  const FILES: Record<string, string> = { "post/index.html": "<p>prerendered</p>", "logo.svg": "<svg/>" }
  const { get, enable } = setup(
    {},
    {
      files: {
        read: async (path) =>
          path in FILES ? { open: () => FILES[path]!, size: FILES[path]!.length, mtimeMs: 0 } : undefined,
      },
    },
  )
  expect(await (await get("/post")).text()).toBe("<p>prerendered</p>")
  const cookie = await enable()
  expect(await (await get("/post", cookie)).text()).toContain(`"draft":true`)
  expect(await (await get("/logo.svg", cookie)).text()).toBe("<svg/>")
})

test("a draft request renders a prerendered catch-all or dotted page instead of its file; an asset under a catch-all is still served", async () => {
  const docs: LazyRoute = {
    name: "docs",
    path: "/docs/**:path",
    children: [],
    component: async () => ({ default: "docs" }),
  }
  const version: LazyRoute = {
    name: "version",
    path: "/v1.2",
    children: [],
    component: async () => ({ default: "version" }),
  }
  const post: LazyRoute = { name: "post", path: "/post", children: [], component: async () => ({ default: "post" }) }
  const FILES: Record<string, string> = {
    "docs/a/index.html": "<p>prerendered docs</p>",
    "v1.2/index.html": "<p>prerendered version</p>",
    "docs/logo.svg": "<svg/>",
  }
  const { get, enable } = setup(
    {},
    {
      routes: [docs, version, post],
      files: {
        read: async (path) =>
          path in FILES ? { open: () => FILES[path]!, size: FILES[path]!.length, mtimeMs: 0 } : undefined,
      },
    },
  )
  expect(await (await get("/docs/a")).text()).toBe("<p>prerendered docs</p>")
  expect(await (await get("/v1.2/")).text()).toBe("<p>prerendered version</p>")
  const cookie = await enable()
  for (const path of ["/docs/a", "/v1.2/"]) {
    const answer = await get(path, cookie)
    expect(await answer.text()).toContain("|true</p>")
    expect(answer.headers.get("cache-control")).toBe("private, no-store")
  }
  const etag = (await get("/docs/a")).headers.get("etag")!
  const conditional = await get("/docs/a", cookie, { "if-none-match": etag })
  expect(conditional.status).toBe(200)
  expect(await conditional.text()).toContain("|true</p>")
  expect(await (await get("/docs/logo.svg", cookie)).text()).toBe("<svg/>")
})
