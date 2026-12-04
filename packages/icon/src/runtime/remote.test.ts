import { expect, test } from "bun:test"
import type { AppContext } from "hamur/app"
import type { IconRuntimeOptions } from "../types.ts"
import { createIcons } from "./icons.ts"
import { createRemote } from "./remote.ts"

const OPTIONS: IconRuntimeOptions = {
  prefixes: ["test"],
  serverBundle: ["test"],
  provider: "server",
  iconifyApiEndpoint: "https://api.iconify.design",
  fetchTimeout: 1500,
  cssSelectorPrefix: "i-",
  cssWherePseudo: true,
}
const app = (baseURL = "/") =>
  ({
    modulePayload: {},
    config: { public: {}, runtimeApp: { baseURL, buildAssetsDir: "/_hamur/" } },
  }) as unknown as AppContext

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => void map.delete(key),
  } as Storage
}

function setup(
  answer: (url: URL) => Response | Promise<Response>,
  storage: Storage | undefined = memoryStorage(),
  provider: "server" | "iconify" = "server",
) {
  const urls: URL[] = []
  const remote = createRemote({
    provider,
    iconifyApiEndpoint: "https://api.example.com",
    fetchTimeout: 50,
    fetch: ((input: RequestInfo | URL, init?: RequestInit) => {
      urls.push(new URL(String(input), "http://app.test"))
      const aborted = new Promise<never>((_, reject) =>
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))),
      )
      return Promise.race([Promise.resolve(answer(urls.at(-1)!)), aborted])
    }) as typeof fetch,
    storage: () => storage,
  })
  return { remote, urls, storage }
}

test("icons of one prefix asked in one microtask are one request under app.baseURL, and the answer is cached", async () => {
  const { remote, urls } = setup(() =>
    json({
      prefix: "test",
      width: 24,
      height: 24,
      icons: { a: { body: "<g/>" }, b: { body: "<g/>" }, c: { body: "<g/>" } },
    }),
  )
  const waits = ["a", "b", "c"].map((name) => remote.request("test", name, "/docs/"))
  expect(new Set(waits).size).toBe(1)
  await waits[0]
  expect(urls.map((url) => url.pathname + url.search)).toEqual(["/docs/_hamur/icons/test.json?icons=a,b,c"])
  expect(remote.lookup("test", "b")).toEqual({ body: "<g/>", width: 24, height: 24 })
  expect(remote.request("test", "a", "/docs/")).toBeUndefined()
  expect(remote.version()).toBe(1)
})

test("a prefix with more than 100 names is split, and each prefix is its own request", async () => {
  const { remote, urls } = setup((url) =>
    json({
      prefix: "x",
      icons: Object.fromEntries(
        (url.searchParams.get("icons") ?? "").split(",").map((name) => [name, { body: "<g/>" }]),
      ),
    }),
  )
  const waits = Array.from({ length: 101 }, (_, index) => remote.request("test", `n${index}`, "/"))
  await remote.request("other", "a", "/")
  await Promise.all(waits)
  const sizes = urls
    .map((url) => `${url.pathname.split("/").pop()}:${url.searchParams.get("icons")!.split(",").length}`)
    .sort()
  expect(sizes).toEqual(["other.json:1", "test.json:1", "test.json:100"])
})

test("not_found names and a 404 are kept as missing in memory and sessionStorage, and are not asked again", async () => {
  const { remote, urls, storage } = setup((url) =>
    url.pathname.endsWith("gone.json")
      ? json({ error: "x" }, 404)
      : json({ prefix: "test", icons: { a: { body: "<g/>" } }, not_found: ["b"] }),
  )
  await Promise.all([
    remote.request("test", "a", "/"),
    remote.request("test", "b", "/"),
    remote.request("gone", "a", "/"),
  ])
  expect(remote.lookup("test", "b")).toBeNull()
  expect(remote.lookup("gone", "a")).toBeNull()
  expect(remote.request("test", "b", "/")).toBeUndefined()
  expect(urls).toHaveLength(2)
  const again = createRemote({
    provider: "server",
    iconifyApiEndpoint: "https://api.example.com",
    fetchTimeout: 50,
    fetch: (() => Promise.reject(new Error("no request"))) as unknown as typeof fetch,
    storage: () => storage,
  })
  await again.request("test", "a", "/")
  await again.request("test", "b", "/")
  expect(again.lookup("test", "a")?.body).toBe("<g/>")
  expect(again.lookup("test", "b")).toBeNull()
})

test("a failed request is missing for the page but is not written to sessionStorage", async () => {
  const { remote, urls, storage } = setup(() => new Response("boom", { status: 500 }))
  await remote.request("test", "a", "/")
  expect(remote.lookup("test", "a")).toBeNull()
  expect(remote.request("test", "a", "/")).toBeUndefined()
  expect(urls).toHaveLength(1)
  expect(storage!.length).toBe(0)
})

test("a timeout is a failed request", async () => {
  const { remote } = setup(() => new Promise<Response>(() => {}))
  await remote.request("test", "a", "/")
  expect(remote.lookup("test", "a")).toBeNull()
})

test("a storage that throws is ignored", async () => {
  const storage = new Proxy({} as Storage, {
    get: () => () => {
      throw new Error("blocked")
    },
  })
  const { remote } = setup(() => json({ prefix: "test", icons: { a: { body: "<g/>" } } }), storage)
  await remote.request("test", "a", "/")
  expect(remote.lookup("test", "a")?.body).toBe("<g/>")
})

test("the iconify provider asks the configured endpoint and reads aliases and the collection size", async () => {
  const { remote, urls } = setup(
    () =>
      json({
        prefix: "mdi",
        width: 24,
        height: 24,
        icons: { home: { body: "<path/>" } },
        aliases: { house: { parent: "home" } },
      }),
    undefined,
    "iconify",
  )
  await remote.request("mdi", "house", "/")
  expect(urls[0]!.origin + urls[0]!.pathname + urls[0]!.search).toBe("https://api.example.com/mdi.json?icons=house")
  expect(remote.lookup("mdi", "house")).toEqual({ body: "<path/>", width: 24, height: 24 })
})

test("an Icon with no data draws empty and has a pending answer; the answer draws it, with no log", async () => {
  const { remote } = setup(() =>
    json({ prefix: "test", width: 24, height: 24, icons: { a: { body: '<circle r="1"/>' } } }),
  )
  const warnings: string[] = []
  const icons = createIcons(OPTIONS, (message) => warnings.push(message), new Map(), {}, remote)
  const context = app()
  const before = icons.view(context, { name: "test:a" })
  expect(before.mode === "svg" && before.nodes).toEqual([])
  expect(before.pending).toBeDefined()
  await before.pending
  const after = icons.view(context, { name: "test:a" })
  expect(after.pending).toBeUndefined()
  expect(after.mode === "svg" && after.nodes).toHaveLength(1)
  expect(warnings).toEqual([])
})

test("an icon the answer lacks logs once", async () => {
  const { remote } = setup(() => json({ prefix: "test", icons: { a: { body: "<g/>" } }, not_found: ["b"] }))
  const warnings: string[] = []
  const icons = createIcons(OPTIONS, (message) => warnings.push(message), new Map(), {}, remote)
  const context = app()
  await icons.view(context, { name: "test:b" }).pending
  icons.view(context, { name: "test:b" })
  icons.view(context, { name: "test:b", mode: "css" })
  expect(warnings).toEqual(['[icon] icon "test:b" not found'])
})

test('provider "none" makes no request and logs once', () => {
  const warnings: string[] = []
  const icons = createIcons({ ...OPTIONS, provider: "none" }, (message) => warnings.push(message), new Map())
  const view = icons.view(app(), { name: "test:a" })
  icons.view(app(), { name: "test:a" })
  expect(view.pending).toBeUndefined()
  expect(warnings).toEqual(['[icon] icon.provider is "none": "test:a" is not in the payload or the client bundle'])
})

test("subscribers hear each batch, and stop when they unsubscribe", async () => {
  const { remote } = setup(() => json({ prefix: "test", icons: { a: { body: "<g/>" }, b: { body: "<g/>" } } }))
  let heard = 0
  const stop = remote.subscribe(() => heard++)
  await remote.request("test", "a", "/")
  stop()
  await remote.request("test", "b", "/")
  expect(heard).toBe(1)
})
