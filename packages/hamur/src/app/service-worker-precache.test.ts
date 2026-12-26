import { describe, expect, test } from "bun:test"
import { createPrecacheScope } from "../../../../tests/utils/precache-scope.ts"
import { createPrecache, type PrecacheManifest } from "./service-worker-precache.ts"

const manifest = (over: Partial<PrecacheManifest> = {}): PrecacheManifest => ({
  buildId: "aaaaaaaaaaaaaaaa",
  baseURL: "/",
  revision: "r1r1r1r1r1r1r1r1",
  immutable: [
    { url: "/_hamur/app.abc.js", size: 100 },
    { url: "/_hamur/huge.abc.js", size: 3_000_000 },
  ],
  publicFiles: [{ url: "/robots.txt", size: 10 }],
  prerendered: [{ url: "/" }, { url: "/about" }, { url: "/about/_payload.json" }],
  ...over,
})

function start(over: Partial<PrecacheManifest> = {}, options?: { maxFileSize?: number; maxAnswers?: number }) {
  const worker = createPrecacheScope()
  createPrecache(worker.scope, manifest(over))(options)
  return worker
}

const CACHE = "hamur:/:r1r1r1r1r1r1r1r1"
const ANSWERS = `${CACHE}:answers`
const text = async (response: Response | undefined) => (await response?.text()) ?? "(no answer)"

describe("install and activate", () => {
  test("install caches immutable and public files up to maxFileSize and the home page, nothing else", async () => {
    const worker = start()
    await worker.dispatch("install")
    expect([...worker.stores.get(CACHE)!.keys()].map((key) => new URL(key).pathname).toSorted()).toEqual([
      "/",
      "/_hamur/app.abc.js",
      "/robots.txt",
    ])
    const raised = start({}, { maxFileSize: 4_000_000 })
    await raised.dispatch("install")
    expect(raised.stores.get(CACHE)!.has("http://localhost/_hamur/huge.abc.js")).toBe(true)
  })

  test("install does not add the home page when it was not prerendered, and a failed fetch fails the install", async () => {
    const worker = start({ prerendered: [{ url: "/about" }] })
    await worker.dispatch("install")
    expect(worker.stores.get(CACHE)!.has("http://localhost/")).toBe(false)
    const failing = start()
    failing.offline = true
    await expect(failing.dispatch("install")).rejects.toThrow("Failed to fetch")
  })

  test("under a base URL the home page is <baseURL>", async () => {
    const worker = start({ baseURL: "/app/", prerendered: [{ url: "/app/" }] })
    await worker.dispatch("install")
    expect(worker.stores.get("hamur:/app/:r1r1r1r1r1r1r1r1")!.has("http://localhost/app/")).toBe(true)
  })

  test("activate deletes the other caches of its base URL, keeps foreign caches, and claims clients", async () => {
    const worker = start()
    for (const name of ["hamur:/:old", "hamur:/shop/:old", CACHE, "workbox-precache", "hamur"])
      worker.stores.set(name, new Map())
    await worker.dispatch("activate")
    expect([...worker.stores.keys()].toSorted()).toEqual(["hamur", CACHE, "hamur:/shop/:old", "workbox-precache"])
    expect(worker.claimed).toBe(true)
  })

  test("apps under / and /shop/ of one origin keep each other's caches, scoped and unscoped", async () => {
    const root = start({ assets: "/_hamur/" })
    const shop = createPrecacheScope()
    shop.scope.caches = root.scope.caches
    createPrecache(
      shop.scope,
      manifest({
        baseURL: "/shop/",
        assets: "/shop/_hamur/",
        revision: "s1s1s1s1s1s1s1s1",
        immutable: [{ url: "/shop/_hamur/app.abc.js", size: 100 }],
        publicFiles: [],
        prerendered: [],
      }),
    )()
    const old = (revision: string, file: string) => {
      root.stores.set(`hamur-${revision}`, new Map([[file, new Response("old")]]))
      root.stores.set(`hamur-${revision}-answers`, new Map())
    }
    old("1111111111111111", "http://localhost/_hamur/old.js")
    old("2222222222222222", "http://localhost/shop/_hamur/old.js")
    old("3333333333333333", "https://cdn.test/_hamur/old.js")
    await root.dispatch("install")
    await shop.dispatch("install")
    const unscoped = () => [...root.stores.keys()].filter((name) => name.startsWith("hamur-")).toSorted()
    const cdn = ["hamur-3333333333333333", "hamur-3333333333333333-answers"]

    await shop.dispatch("activate")
    expect(unscoped()).toEqual(["hamur-1111111111111111", "hamur-1111111111111111-answers", ...cdn])
    expect(root.stores.has(CACHE)).toBe(true)

    await root.dispatch("activate")
    expect(unscoped()).toEqual(cdn)
    expect(root.stores.has("hamur:/shop/:s1s1s1s1s1s1s1s1")).toBe(true)
  })

  test("SKIP_WAITING skips waiting and other messages do not", async () => {
    const worker = start()
    await worker.dispatch("message", { type: "OTHER" })
    expect(worker.skipped).toBe(false)
    await worker.dispatch("message", { type: "SKIP_WAITING" })
    expect(worker.skipped).toBe(true)
  })

  test("activate enables navigation preload, and ignores a missing API or a rejection", async () => {
    const worker = start()
    await worker.dispatch("activate")
    expect(worker.preloadEnabled).toBe(true)
    const missing = start()
    missing.withoutNavigationPreload()
    await missing.dispatch("activate")
    expect(missing.claimed).toBe(true)
    const failing = start()
    failing.failNavigationPreload()
    await failing.dispatch("activate")
    expect(failing.preloadEnabled).toBe(false)
  })

  test("the dev worker does not enable navigation preload", async () => {
    const worker = start({ revision: "dev", immutable: [], publicFiles: [], prerendered: [] })
    await worker.dispatch("activate")
    expect(worker.preloadEnabled).toBe(false)
  })

  test('in dev (revision "dev") only message and activate are listened to', () => {
    const worker = start({ revision: "dev", immutable: [], publicFiles: [], prerendered: [] })
    expect([worker.has("message"), worker.has("activate"), worker.has("install"), worker.has("fetch")]).toEqual([
      true,
      true,
      false,
      false,
    ])
  })
})

describe("the fallback document", () => {
  const fallback = {
    url: "/200.html",
    payloads: "/_payloads.json",
    answers: ({ pathname }: URL) => pathname !== "/rss.xml",
  }

  test("install caches it, and a navigation to an address without a cached copy is answered with it offline", async () => {
    const worker = start({ fallback })
    await worker.dispatch("install")
    await worker.request({ url: "/about", mode: "navigate" })
    worker.offline = true
    expect(await text(await worker.request({ url: "/item/1?q=1", mode: "navigate" }))).toBe("content of /200.html")
    expect(await text(await worker.request({ url: "/about", mode: "navigate" }))).toBe("content of /about")
    expect(await text(await worker.request({ url: "/", mode: "navigate" }))).toBe("content of /")
  })

  test("online the network's answer wins, and nothing but a navigation to a page gets the document", async () => {
    const worker = start({ fallback })
    await worker.dispatch("install")
    expect(await text(await worker.request({ url: "/item/1", mode: "navigate" }))).toBe("content of /item/1")
    worker.offline = true
    for (const request of [
      { url: "/item/2/_payload.json" },
      { url: "/plain.txt" },
      { url: "/_hamur/huge.abc.js", mode: "navigate" },
      { url: "/rss.xml", mode: "navigate" },
    ])
      await expect(worker.request(request)).rejects.toThrow("Failed to fetch")
  })

  test("the payload list is cached with it, read from the network first and from the cache offline", async () => {
    const worker = start({ fallback })
    const { fetch } = worker.scope
    const modes: Array<[string, string | undefined]> = []
    worker.scope.fetch = (async (input: string, init?: RequestInit) => {
      if (typeof input === "string") modes.push([new URL(input).pathname, init?.cache])
      return fetch(input)
    }) as typeof fetch
    await worker.dispatch("install")
    expect(modes.filter(([, cache]) => cache === "reload").toSorted()).toEqual([
      ["/200.html", "reload"],
      ["/_payloads.json", "reload"],
    ])
    const before = worker.network.length
    expect(await text(await worker.request({ url: "/_payloads.json?_b=b1" }))).toBe("content of /_payloads.json")
    expect(worker.network.length).toBe(before + 1)
    worker.offline = true
    expect(await text(await worker.request({ url: "/_payloads.json?_b=b1" }))).toBe("content of /_payloads.json")
  })

  test("a host that redirects the file gives a copy a navigation may be answered with; one without it fails the install", async () => {
    const answering = (answer: () => Response) => {
      const worker = start({ fallback })
      const { fetch } = worker.scope
      worker.scope.fetch = (async (input: string) =>
        input.endsWith("/200.html") ? answer() : fetch(input)) as typeof fetch
      return worker
    }
    const moved = answering(() => {
      const response = new Response("shell", { headers: { "content-type": "text/html" } })
      return Object.defineProperty(response, "redirected", { value: true })
    })
    await moved.dispatch("install")
    const stored = moved.stores.get(CACHE)!.get("http://localhost/200.html")!
    expect([stored.redirected, stored.headers.get("content-type"), await text(stored)]).toEqual([
      false,
      "text/html",
      "shell",
    ])
    const missing = answering(() => new Response("missing", { status: 404 }))
    await expect(missing.dispatch("install")).rejects.toThrow("404 http://localhost/200.html")
  })
})

describe("fetch", () => {
  test("a precached file is answered cache first and a miss goes to the network", async () => {
    const worker = start()
    await worker.dispatch("install")
    const before = worker.network.length
    worker.offline = true
    expect(await text(await worker.request({ url: "/robots.txt" }))).toBe("content of /robots.txt")
    expect(worker.network.length).toBe(before)
    worker.stores.get(CACHE)!.delete("http://localhost/robots.txt")
    await expect(worker.request({ url: "/robots.txt" })).rejects.toThrow("Failed to fetch")
  })

  test("a navigation is network first, cached when 200, and answered from the cache when the network fails", async () => {
    const worker = start()
    await worker.dispatch("install")
    expect(await text(await worker.request({ url: "/about", mode: "navigate" }))).toBe("content of /about")
    expect(worker.stores.get(CACHE)!.has("http://localhost/about")).toBe(true)
    worker.offline = true
    expect(await text(await worker.request({ url: "/about", mode: "navigate" }))).toBe("content of /about")
    await expect(worker.request({ url: "/missing", mode: "navigate" })).rejects.toThrow("Failed to fetch")
  })

  test("a navigation uses the preloaded response without a fetch, and stores it", async () => {
    const worker = start()
    await worker.dispatch("install")
    const before = worker.network.length
    const response = await worker.request({ url: "/about", mode: "navigate", preload: new Response("early") })
    expect(await text(response)).toBe("early")
    expect(worker.network.length).toBe(before)
    expect(await text(worker.stores.get(CACHE)!.get("http://localhost/about"))).toBe("early")
  })

  test("a navigation without a preloaded response fetches once", async () => {
    const worker = start()
    await worker.dispatch("install")
    const before = worker.network.length
    expect(await text(await worker.request({ url: "/about", mode: "navigate" }))).toBe("content of /about")
    expect(worker.network.length).toBe(before + 1)
  })

  test("a rejected preload answers the cached copy or fails, with no fetch", async () => {
    const worker = start()
    await worker.dispatch("install")
    await worker.request({ url: "/about", mode: "navigate" })
    const before = worker.network.length
    const failed = () => Promise.reject(new TypeError("preload failed"))
    expect(await text(await worker.request({ url: "/about", mode: "navigate", preload: failed() }))).toBe(
      "content of /about",
    )
    await expect(worker.request({ url: "/missing", mode: "navigate", preload: failed() })).rejects.toThrow(
      "preload failed",
    )
    expect(worker.network.length).toBe(before)
  })

  test("a precached URL never reads the preloaded response", async () => {
    const worker = start()
    await worker.dispatch("install")
    const response = await worker.request({ url: "/robots.txt", mode: "navigate", preload: new Response("early") })
    expect(await text(response)).toBe("content of /robots.txt")
  })

  test("a listed payload file is stored under its path whatever its query, and GET <baseURL>_hamur/fn/ is network first under the whole URL", async () => {
    const worker = start()
    await worker.dispatch("install")
    await worker.request({ url: "/about/_payload.json?_b=aaa" })
    await worker.request({ url: "/about/_search/lang~3Den/_payload.json?_b=aaa" })
    await worker.request({ url: "/_hamur/fn/abc?x=1" })
    worker.offline = true
    expect(await text(await worker.request({ url: "/about/_payload.json?_b=bbb" }))).toBe(
      "content of /about/_payload.json",
    )
    await expect(worker.request({ url: "/about/_search/lang~3Den/_payload.json?_b=bbb" })).rejects.toThrow(
      "Failed to fetch",
    )
    expect(await text(await worker.request({ url: "/_hamur/fn/abc?x=1" }))).toBe("content of /_hamur/fn/abc")
    await expect(worker.request({ url: "/_hamur/fn/abc?x=2" })).rejects.toThrow("Failed to fetch")
  })

  test("never answers a non-GET, a range request, sw.js, the version file, other _hamur paths or foreign origins", async () => {
    const worker = start()
    await worker.dispatch("install")
    for (const request of [
      { url: "/about", method: "POST", mode: "navigate" },
      { url: "/robots.txt", headers: { range: "bytes=0-1" } },
      { url: "/sw.js", mode: "navigate" },
      { url: "/_version.json" },
      { url: "/_hamur/islands/Counter" },
      { url: "/_hamur/reports" },
      { url: "https://other.test/x.js" },
    ])
      expect(await worker.request(request)).toBeUndefined()
  })

  test("never stores a no-store answer or an event stream", async () => {
    const worker = start()
    await worker.dispatch("install")
    const stored = () =>
      [...worker.stores.values()].flatMap((cache) => [...cache.keys()]).map((key) => new URL(key).pathname)
    worker.answerWith("/nostore", { "cache-control": "no-store" })
    worker.answerWith("/stream", { "content-type": "text/event-stream" })
    await worker.request({ url: "/nostore", mode: "navigate" })
    await worker.request({ url: "/stream", mode: "navigate" })
    expect(stored()).not.toContain("/nostore")
    expect(stored()).not.toContain("/stream")
  })

  test("another GET is stored only when the answer is immutable, then served cache first", async () => {
    const worker = start()
    await worker.dispatch("install")
    worker.answerWith("/_hamur/kept.def.js", { "cache-control": "public, max-age=31536000, immutable" })
    await worker.request({ url: "/_hamur/kept.def.js" })
    await worker.request({ url: "/plain.txt" })
    worker.offline = true
    expect(await text(await worker.request({ url: "/_hamur/kept.def.js" }))).toBe("content of /_hamur/kept.def.js")
    await expect(worker.request({ url: "/plain.txt" })).rejects.toThrow("Failed to fetch")
  })
})

const keysOf = (worker: ReturnType<typeof createPrecacheScope>, name: string): string[] =>
  [...(worker.stores.get(name)?.keys() ?? [])].map((key) => key.replace("http://localhost", ""))

const allKeys = (worker: ReturnType<typeof createPrecacheScope>): string[] =>
  [...worker.stores.keys()].flatMap((name) => keysOf(worker, name))

describe("what is stored, and under which key", () => {
  const staticBuild = (over: Partial<PrecacheManifest> = {}) =>
    start({
      staticOutput: true,
      prerendered: [{ url: "/" }, { url: "/reset" }, { url: "/about/_payload.json" }],
      fallback: { url: "/200.html", payloads: "/_payloads.json", answers: () => true },
      ...over,
    })

  test("static: a listed page is stored under its path, and no key of either cache holds the query", async () => {
    const worker = staticBuild()
    await worker.dispatch("install")
    await worker.request({ url: "/reset?token=abc", mode: "navigate" })
    expect(keysOf(worker, CACHE)).toContain("/reset")
    expect(allKeys(worker).filter((key) => key.includes("token"))).toEqual([])
    expect(worker.stores.has(ANSWERS)).toBe(false)
  })

  test("static: an address no page is listed for is stored nowhere and answered offline with the fallback document", async () => {
    const worker = staticBuild()
    await worker.dispatch("install")
    const before = allKeys(worker).toSorted()
    expect(await text(await worker.request({ url: "/item/1", mode: "navigate" }))).toBe("content of /item/1")
    expect(allKeys(worker).toSorted()).toEqual(before)
    worker.offline = true
    expect(await text(await worker.request({ url: "/item/1", mode: "navigate" }))).toBe("content of /200.html")
  })

  test("static: a query on the home page gives the key of the home page", async () => {
    const worker = staticBuild()
    await worker.dispatch("install")
    await worker.request({ url: "/?utm_source=x", mode: "navigate" })
    expect(allKeys(worker).filter((key) => key.includes("?") || key.includes("utm"))).toEqual([])
    expect(keysOf(worker, CACHE).filter((key) => key === "/")).toEqual(["/"])
  })

  test("static: the payload list is one entry whatever its query, and a payload file nothing lists is not stored", async () => {
    const worker = staticBuild()
    await worker.dispatch("install")
    await worker.request({ url: "/_payloads.json?_b=x" })
    await worker.request({ url: "/item/1/_payload.json?_b=x" })
    expect(allKeys(worker).filter((key) => key.startsWith("/_payloads.json"))).toEqual(["/_payloads.json"])
    expect(allKeys(worker).filter((key) => key.includes("/item/"))).toEqual([])
    worker.offline = true
    await expect(worker.request({ url: "/item/1/_payload.json?_b=x" })).rejects.toThrow("Failed to fetch")
  })

  test("a server preset never stores a navigation with a query, a listed page included, and answers it from nothing offline", async () => {
    const worker = start()
    await worker.dispatch("install")
    await worker.request({ url: "/a?x=1", mode: "navigate" })
    await worker.request({ url: "/about?x=1", mode: "navigate" })
    expect(allKeys(worker).filter((key) => key.includes("?"))).toEqual([])
    expect(worker.stores.has(ANSWERS)).toBe(false)
    worker.offline = true
    await expect(worker.request({ url: "/a?x=1", mode: "navigate" })).rejects.toThrow("Failed to fetch")
  })

  test("a server preset stores a listed page in the files cache and another navigation in the answers cache, and answers both offline", async () => {
    const worker = start()
    await worker.dispatch("install")
    await worker.request({ url: "/about", mode: "navigate" })
    await worker.request({ url: "/a", mode: "navigate" })
    expect(keysOf(worker, CACHE)).toContain("/about")
    expect(keysOf(worker, ANSWERS)).toEqual(["/a"])
    worker.offline = true
    expect(await text(await worker.request({ url: "/a", mode: "navigate" }))).toBe("content of /a")
    expect(await text(await worker.request({ url: "/about", mode: "navigate" }))).toBe("content of /about")
  })
})

describe("a newer release while this worker is active", () => {
  const NEWER = "bbbbbbbbbbbbbbbb"
  const OWN = "aaaaaaaaaaaaaaaa"
  const html = (release: string, buildId?: string) =>
    `<h1>${release}</h1>${buildId ? `<script type="application/json" id="hamur">{"data":{},"buildId":"${buildId}"}</script>` : ""}`
  const HTML = { "content-type": "text/html; charset=utf-8" }
  const JSON_TYPE = { "content-type": "application/json" }

  const release = (name: string, buildId: string): Record<string, string> => ({
    "/": html(name, buildId),
    "/about": html(name, buildId),
    "/200.html": html(`${name} fallback`, buildId),
    "/about/_payload.json": JSON.stringify({ data: { name }, buildId }),
    "/_payloads.json": JSON.stringify({ buildId, paths: [name] }),
  })
  const serving = (network: Record<string, string>) => {
    const worker = createPrecacheScope(network)
    for (const path of Object.keys(network)) worker.answerWith(path, path.endsWith(".json") ? JSON_TYPE : HTML)
    return worker
  }
  const single = {
    staticOutput: true,
    fallback: { url: "/200.html", payloads: "/_payloads.json", answers: () => true },
  }

  test("its payload list, pages and payload files are answered online and never replace the stored ones", async () => {
    const first = release("A", OWN)
    const network = { ...first }
    const worker = serving(network)
    createPrecache(worker.scope, manifest(single))()
    await worker.dispatch("install")
    const requests = [
      { url: "/about", mode: "navigate" },
      { url: `/about/_payload.json?_b=${OWN}` },
      { url: `/_payloads.json?_b=${OWN}` },
    ]
    for (const request of requests) await worker.request(request)

    const second = release("B", NEWER)
    Object.assign(network, second)
    const paths = ["/about", "/about/_payload.json", "/_payloads.json"]
    for (const [index, request] of requests.entries())
      expect(await text(await worker.request(request))).toBe(second[paths[index]!]!)

    worker.offline = true
    for (const [index, request] of requests.entries())
      expect(await text(await worker.request(request))).toBe(first[paths[index]!]!)
    expect(await text(await worker.request({ url: "/item/1", mode: "navigate" }))).toBe(first["/200.html"]!)
  })

  test("the payload list of a release with the same build id does not replace the stored one either", async () => {
    const network = release("A", OWN)
    const stored = network["/_payloads.json"]!
    const worker = serving(network)
    createPrecache(worker.scope, manifest(single))()
    await worker.dispatch("install")
    Object.assign(network, release("B", OWN))
    await worker.request({ url: "/_payloads.json" })
    worker.offline = true
    expect(await text(await worker.request({ url: "/_payloads.json" }))).toBe(stored)
  })

  test("a page of it that was never visited before is not stored, and offline the fallback document answers", async () => {
    const network = release("A", OWN)
    const shell = network["/200.html"]!
    const worker = serving(network)
    createPrecache(worker.scope, manifest(single))()
    await worker.dispatch("install")
    Object.assign(network, release("B", NEWER))
    await worker.request({ url: "/about", mode: "navigate" })
    expect(keysOf(worker, CACHE)).not.toContain("/about")
    worker.offline = true
    expect(await text(await worker.request({ url: "/about", mode: "navigate" }))).toBe(shell)
  })

  test("a server preset stores no document and no _hamur/fn answer of it, and stores those that name this build or none", async () => {
    const worker = serving({
      "/newer": html("B", NEWER),
      "/own": `${html("A", OWN)}<script type="application/json">{"deploy":{"buildId":"${NEWER}"}}</script>`,
      "/plain": html("A"),
    })
    worker.answerWith("/_hamur/fn/newer", { "x-hamur-build": NEWER })
    worker.answerWith("/_hamur/fn/own", { "x-hamur-build": OWN })
    createPrecache(worker.scope, manifest())()
    for (const url of ["/newer", "/own", "/plain"]) await worker.request({ url, mode: "navigate" })
    for (const url of ["/_hamur/fn/newer", "/_hamur/fn/own"]) await worker.request({ url })
    expect(keysOf(worker, ANSWERS)).toEqual(["/own", "/plain", "/_hamur/fn/own"])
  })

  test("a skipped release: the active worker reads only its own cache, and the others go when the last one activates", async () => {
    const network = release("A", OWN)
    const first = { ...network }
    const active = serving(network)
    const install = async (revision: string, buildId: string) => {
      const worker = serving(network)
      worker.scope.caches = active.scope.caches
      createPrecache(worker.scope, manifest({ ...single, revision, buildId }))()
      await worker.dispatch("install")
      return worker
    }
    createPrecache(active.scope, manifest(single))()
    await active.dispatch("install")
    await active.dispatch("activate")

    Object.assign(network, release("B", NEWER))
    await install("r2", NEWER)
    Object.assign(network, release("C", "cccccccccccccccc"))
    const last = await install("r3", "cccccccccccccccc")
    await active.request({ url: "/_payloads.json" })
    await active.request({ url: "/about", mode: "navigate" })

    expect([...active.stores.keys()].filter((name) => !name.endsWith(":answers"))).toEqual([
      CACHE,
      "hamur:/:r2",
      "hamur:/:r3",
    ])
    active.offline = true
    expect(await text(await active.request({ url: "/_payloads.json" }))).toBe(first["/_payloads.json"]!)
    expect(await text(await active.request({ url: "/about", mode: "navigate" }))).toBe(first["/200.html"]!)

    await last.dispatch("activate")
    expect([...active.stores.keys()]).toEqual(["hamur:/:r3"])
    last.offline = true
    expect(await text(await last.request({ url: "/_payloads.json" }))).toBe(network["/_payloads.json"]!)
  })
})

describe("the answers cache", () => {
  const answered = async (urls: string[], options?: { maxAnswers?: number }) => {
    const worker = start({}, options)
    for (const url of urls) await worker.request({ url, mode: url.startsWith("/_hamur/") ? "cors" : "navigate" })
    return keysOf(worker, ANSWERS)
  }

  test("keeps the newest maxAnswers answers, a put of a stored key making it the newest", async () => {
    expect(await answered(["/a", "/b", "/c"], { maxAnswers: 2 })).toEqual(["/b", "/c"])
    expect(await answered(["/a", "/b", "/c", "/b", "/d"], { maxAnswers: 2 })).toEqual(["/b", "/d"])
  })

  test("counts an _hamur/fn answer in the same bound, and keeps 50 by default", async () => {
    expect(await answered(["/a", "/_hamur/fn/x?y=1", "/b"], { maxAnswers: 2 })).toEqual(["/_hamur/fn/x?y=1", "/b"])
    const urls = Array.from({ length: 60 }, (_, index) => `/p${index}`)
    const kept = await answered(urls)
    expect(kept).toHaveLength(50)
    expect(kept[0]).toBe("/p10")
  })

  test("maxAnswers: 0 stores no answer", async () => {
    expect(await answered(["/a", "/_hamur/fn/x"], { maxAnswers: 0 })).toEqual([])
  })

  test("answers that arrive together cannot trim each other's count", async () => {
    const worker = start({}, { maxAnswers: 2 })
    await Promise.all(["/a", "/b", "/c", "/d"].map((url) => worker.request({ url, mode: "navigate" })))
    expect(keysOf(worker, ANSWERS)).toHaveLength(2)
  })

  test("activate keeps both caches of its revision and deletes the answers cache of another", async () => {
    const worker = start()
    for (const name of [CACHE, ANSWERS, "hamur:/:old", "hamur:/:old:answers"]) worker.stores.set(name, new Map())
    await worker.dispatch("activate")
    expect([...worker.stores.keys()].toSorted()).toEqual([CACHE, ANSWERS])
  })

  test("a maxAnswers that is not an integer of 0 or more throws when precache() is called", () => {
    for (const [maxAnswers, shown] of [
      [-1, "-1"],
      [1.5, "1.5"],
      [Number.NaN, "null"],
    ] as const)
      expect(() => createPrecache(createPrecacheScope().scope, manifest())({ maxAnswers })).toThrow(
        `precache() maxAnswers must be an integer of 0 or more (got ${shown})`,
      )
  })
})

describe("the web app manifest of a server preset", () => {
  const manifestURL = "/manifest.webmanifest"

  test("install stores it, an online answer replaces the copy, and offline answers the copy", async () => {
    const network: Record<string, string> = { [manifestURL]: "one" }
    const worker = createPrecacheScope(network)
    createPrecache(worker.scope, manifest({ webManifest: manifestURL }))()
    await worker.dispatch("install")
    expect(await text(worker.stores.get(CACHE)!.get("http://localhost/manifest.webmanifest"))).toBe("one")
    network[manifestURL] = "two"
    expect(await text(await worker.request({ url: manifestURL }))).toBe("two")
    worker.offline = true
    expect(await text(await worker.request({ url: manifestURL }))).toBe("two")
  })

  test("a 404 at install fails it, and a manifest nobody names is not answered", async () => {
    const worker = start({ webManifest: manifestURL })
    const { fetch } = worker.scope
    worker.scope.fetch = (async (input: string) =>
      input.endsWith(manifestURL) ? new Response("missing", { status: 404 }) : fetch(input)) as typeof fetch
    await expect(worker.dispatch("install")).rejects.toThrow("404 http://localhost/manifest.webmanifest")
    const plain = start()
    await plain.dispatch("install")
    await plain.request({ url: manifestURL })
    expect(allKeys(plain)).not.toContain(manifestURL)
  })
})
