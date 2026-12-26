import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createHooks } from "../../hooks/index.ts"
import type { AppContext } from "../app.ts"
import { createAsyncData } from "../async-data.ts"
import { RELOAD_KEY, type ChunkErrorInfo } from "../chunk.ts"
import type { Head } from "../head.ts"
import { memoryHistory } from "../history.ts"
import type { AppHooks } from "../hooks.ts"
import { createNavigator, type Navigator, type NavigatorOptions } from "./index.ts"
import { createRouteDiscovery, type ManifestRoute } from "../route-manifest.ts"
import { setRoutePaths } from "../route-paths.ts"
import { setRouteMatching, type LazyRoute } from "../routes.ts"
import { createState } from "../state.ts"

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

let dir: string
const chunk = (name: string) => join(dir, `${name}.ts`)
const record = (name: string, path: string, children: ManifestRoute[] = []): ManifestRoute => ({
  name,
  path,
  component: chunk(name),
  children,
})

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-discovery-"))
  for (const name of ["blog", "blog-slug", "docs"])
    await writeFile(chunk(name), `export default ${JSON.stringify(name)};\n`)
})
afterAll(() => rm(dir, { recursive: true, force: true }))

const realFetch = globalThis.fetch
let store: Map<string, string>
let savedStorage: PropertyDescriptor | undefined
beforeEach(() => {
  store = new Map()
  savedStorage = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage")
  Object.defineProperty(globalThis, "sessionStorage", {
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    },
    configurable: true,
    writable: true,
  })
})
afterEach(() => {
  globalThis.fetch = realFetch
  if (savedStorage) Object.defineProperty(globalThis, "sessionStorage", savedStorage)
  else delete (globalThis as { sessionStorage?: unknown }).sessionStorage
})

const app = (): AppContext => ({
  state: createState(),
  asyncData: createAsyncData(),
  hooks: createHooks<AppHooks>(),
  config: { public: {} },
  head: {
    push: () => ({ patch() {}, dispose() {} }),
    render: () => ({ title: "", head: "", htmlAttrs: "", bodyAttrs: "" }) as unknown as ReturnType<Head["render"]>,
    apply() {},
  },
  modulePayload: {},
})

interface Served {
  asked: string[]
  /** Holds every answer until `release()`. */
  hold(): () => void
}

function serve(files: Record<string, ManifestRoute[]>): Served {
  const asked: string[] = []
  let gate: Promise<void> | undefined
  globalThis.fetch = (async (input: string) => {
    asked.push(String(input))
    if (gate) await gate
    const segment = /\/([^/]+)\.json$/.exec(String(input))?.[1] ?? ""
    return Object.hasOwn(files, segment) ? Response.json(files[segment]) : new Response("", { status: 404 })
  }) as unknown as typeof fetch
  return {
    asked,
    hold() {
      let release!: () => void
      gate = new Promise<void>((resolve) => (release = resolve))
      return () => {
        gate = undefined
        release()
      }
    },
  }
}

const blog = () => [record("blog", "/blog", [record("blog-slug", "/blog/:slug")])]

async function lazyNavigator(
  segments = ["blog", "docs"],
  options: Partial<NavigatorOptions> = {},
  caseSensitive = true,
): Promise<{ navigator: Navigator; painted: string[]; history: ReturnType<typeof memoryHistory>; app: AppContext }> {
  const history = memoryHistory("/")
  const painted: string[] = []
  const context = app()
  const payload = { route: "index", data: {}, state: {}, config: {}, serverRendered: true, buildId: "b1" }
  const discovery = await createRouteDiscovery([page("index", "/"), page("user", "/:user")], {
    payload,
    pathname: "/",
    served: true,
    baseURL: "/",
    buildAssetsDir: "/_hamur/",
    segments,
    caseSensitive,
  })
  const navigator = createNavigator({
    routes: discovery.routes,
    discovery,
    baseURL: "/",
    adapter: { update: (ctx) => void painted.push(`${ctx.route.name} ${ctx.url.pathname}`) },
    root: {} as Element,
    payload,
    app: context,
    history,
    ...options,
  })
  return { navigator, painted, history, app: context }
}

test("a navigation below an unread segment reads its file once, then matches; a second navigation reads nothing", async () => {
  const served = serve({ blog: blog() })
  const { navigator, painted } = await lazyNavigator()
  try {
    await navigator.navigate("/blog/first")
    expect(served.asked).toEqual(["/_hamur/manifest/b1/blog.json"])
    expect(navigator.currentRoute.name).toBe("blog-slug")
    await navigator.navigate("/blog")
    await navigator.navigate("/blog/second")
    expect(served.asked).toHaveLength(1)
    expect(painted).toEqual(["blog-slug /blog/first", "blog /blog", "blog-slug /blog/second"])
  } finally {
    navigator.destroy()
  }
})

test("a first segment the build wrote no file for is matched by the client entry without a request", async () => {
  const served = serve({})
  const { navigator, painted } = await lazyNavigator()
  try {
    await navigator.navigate("/ada")
    expect(served.asked).toEqual([])
    expect(painted).toEqual(["user /ada"])
  } finally {
    navigator.destroy()
  }
})

test("two navigations into the same unread segment share one request, and only the newer one commits", async () => {
  const served = serve({ blog: blog() })
  const release = served.hold()
  const { navigator, painted } = await lazyNavigator()
  try {
    const first = navigator.navigate("/blog/a")
    const second = navigator.navigate("/blog/b")
    await Bun.sleep(10)
    release()
    await Promise.allSettled([first, second])
    expect(served.asked).toEqual(["/_hamur/manifest/b1/blog.json"])
    expect(painted).toEqual(["blog-slug /blog/b"])
  } finally {
    navigator.destroy()
  }
})

test("a navigation that waits for a file does not apply after a newer navigation", async () => {
  const served = serve({ blog: blog() })
  const release = served.hold()
  const { navigator, painted, history } = await lazyNavigator()
  try {
    const stale = navigator.navigate("/blog/a")
    await Bun.sleep(5)
    release()
    await navigator.navigate("/ada")
    await Promise.allSettled([stale])
    await Bun.sleep(10)
    expect(painted).toEqual(["user /ada"])
    expect(navigator.currentRoute.name).toBe("user")
    expect(history.location).toBe("http://localhost/ada")
  } finally {
    navigator.destroy()
  }
})

test("a path no record of the read file matches still takes the 404 path: a document load", async () => {
  serve({ blog: blog() })
  const { navigator, painted, history } = await lazyNavigator()
  try {
    await navigator.navigate("/blog/a/b/c")
    expect(painted).toEqual([])
    expect(history.location).toBe("http://localhost/blog/a/b/c")
    expect(navigator.currentRoute.name).not.toBe("blog-slug")
  } finally {
    navigator.destroy()
  }
})

test("a 404 for the file (another build) reloads the target under the chunk reload stamp", async () => {
  const served = serve({})
  const { navigator, painted, history, app: context } = await lazyNavigator()
  const reported: ChunkErrorInfo[] = []
  context.hooks!.hook("app:chunkError", (info) => void reported.push(info))
  try {
    await navigator.navigate("/docs/intro")
    expect(served.asked).toEqual(["/_hamur/manifest/b1/docs.json"])
    expect(painted).toEqual([])
    expect(JSON.parse(store.get(RELOAD_KEY)!).url).toBe("http://localhost/docs/intro")
    expect(reported.map((info) => [info.stage, info.reload, info.url])).toEqual([
      ["navigation", true, "http://localhost/docs/intro"],
    ])
    expect(history.location).toBe("http://localhost/docs/intro")
  } finally {
    navigator.destroy()
  }
})

test("a failed request behaves like a failed chunk load and is asked again by the next navigation", async () => {
  let fail = true
  const asked: string[] = []
  globalThis.fetch = (async (input: string) => {
    asked.push(String(input))
    if (fail) throw new TypeError("Failed to fetch")
    return Response.json(blog())
  }) as unknown as typeof fetch
  const { navigator, painted, app: context } = await lazyNavigator()
  const reported: ChunkErrorInfo[] = []
  context.hooks!.hook("app:chunkError", (info) => void reported.push(info))
  try {
    await navigator.navigate("/blog/a")
    expect(asked).toHaveLength(2)
    expect(reported.map((info) => info.reload)).toEqual([true])
    expect(painted).toEqual([])
    fail = false
    await navigator.navigate("/blog/b")
    expect(asked).toHaveLength(3)
    expect(painted).toEqual(["blog-slug /blog/b"])
  } finally {
    navigator.destroy()
  }
})

test("a prefetch reads the file, so the navigation after it makes no request; a named location resolves before its record is read", async () => {
  const served = serve({ blog: blog() })
  setRoutePaths(
    [
      { name: "index", path: "/" },
      { name: "user", path: "/:user" },
      { name: "blog", path: "/blog" },
      { name: "blog-slug", path: "/blog/:slug" },
    ],
    "/",
  )
  const { navigator, painted } = await lazyNavigator()
  try {
    expect(navigator.hasRoute("blog-slug")).toBe(true)
    const target = { name: "blog-slug", params: { slug: "a" } }
    const before = navigator.resolve(target)
    expect(before).toMatchObject(target)
    expect(navigator.resolve("/blog").name).toBe("blog")
    expect(served.asked).toEqual([])
    expect(await navigator.prefetch("/blog/a", { data: false })).toEqual({ type: "chunks" })
    expect(served.asked).toHaveLength(1)
    expect(navigator.resolve(target)).toEqual(before)
    await navigator.navigate(target)
    expect(served.asked).toHaveLength(1)
    expect(painted).toEqual(["blog-slug /blog/a"])
  } finally {
    navigator.destroy()
    setRoutePaths([], "/")
  }
})

test('trailingSlash "redirect" drops the slash of a path below an unread segment, read before the slash is decided', async () => {
  const served = serve({ blog: blog() })
  const { navigator, painted, history } = await lazyNavigator(undefined, { trailingSlash: "redirect" })
  try {
    await navigator.navigate("/blog/first/")
    expect(served.asked).toHaveLength(1)
    expect(history.location).toBe("http://localhost/blog/first")
    expect(painted).toEqual(["blog-slug /blog/first"])
  } finally {
    navigator.destroy()
  }
})

test("under caseSensitive false a path below an unread segment commits its canonical case", async () => {
  setRouteMatching({ caseSensitive: false })
  const served = serve({ blog: blog() })
  try {
    const { navigator, painted, history } = await lazyNavigator(undefined, {}, false)
    try {
      await navigator.navigate("/BLOG/first")
      expect(served.asked).toEqual(["/_hamur/manifest/b1/blog.json"])
      expect(history.location).toBe("http://localhost/blog/first")
      expect(painted).toEqual(["blog-slug /blog/first"])
    } finally {
      navigator.destroy()
    }
  } finally {
    setRouteMatching()
  }
})

const BROWSER_KEYS = [
  "location",
  "history",
  "document",
  "requestAnimationFrame",
  "scrollTo",
  "scrollX",
  "scrollY",
  "addEventListener",
  "removeEventListener",
  "HTMLAnchorElement",
] as const

/** A window with the history, location and document listeners the navigator's browser mode uses; returns the restore and the click. */
function fakeBrowser(): { assigned: string[]; click(href: string): void; restore(): void } {
  const assigned: string[] = []
  const documentListeners = new Map<string, Array<(event: unknown) => void>>()
  let href = "http://localhost/"
  const fakeHistory = {
    state: null as unknown,
    length: 1,
    scrollRestoration: "auto",
    replaceState(state: unknown, _title: string, to?: string) {
      fakeHistory.state = state
      if (to) href = new URL(to, href).href
    },
    pushState(state: unknown, _title: string, to?: string) {
      fakeHistory.state = state
      fakeHistory.length++
      if (to) href = new URL(to, href).href
    },
    go() {},
  }
  const fakes: Record<string, unknown> = {
    location: {
      get href() {
        return href
      },
      origin: "http://localhost",
      assign: (to: string) => void assigned.push(to),
      reload: () => void assigned.push("reload"),
      replace: (to: string) => void assigned.push(`replace ${to}`),
    },
    history: fakeHistory,
    document: {
      title: "",
      body: { append() {} },
      addEventListener: (type: string, fn: (event: unknown) => void) =>
        void documentListeners.set(type, [...(documentListeners.get(type) ?? []), fn]),
      removeEventListener() {},
      getElementById: () => null,
      getElementsByName: () => [],
      createElement: () => ({ id: "", style: {}, textContent: "", setAttribute() {} }),
    },
    requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
    scrollTo() {},
    scrollX: 0,
    scrollY: 0,
    addEventListener() {},
    removeEventListener() {},
    HTMLAnchorElement: Object,
  }
  const saved = new Map(BROWSER_KEYS.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const key of BROWSER_KEYS)
    Object.defineProperty(globalThis, key, { value: fakes[key], configurable: true, writable: true })
  return {
    assigned,
    click(to) {
      const anchor = { getAttribute: (name: string) => (name === "href" ? to : null), hasAttribute: () => false }
      for (const fn of documentListeners.get("click") ?? [])
        fn({
          target: { closest: () => anchor },
          composedPath: () => [anchor],
          button: 0,
          defaultPrevented: false,
          preventDefault() {},
        })
    },
    restore() {
      for (const key of BROWSER_KEYS) {
        const descriptor = saved.get(key)
        if (descriptor) Object.defineProperty(globalThis, key, descriptor)
        else delete (globalThis as Record<string, unknown>)[key]
      }
    },
  }
}

async function browserNavigator(
  options: Partial<NavigatorOptions> = {},
): Promise<{ navigator: Navigator; painted: string[] }> {
  const painted: string[] = []
  const payload = { route: "index", data: {}, state: {}, config: {}, serverRendered: true, buildId: "b1" }
  const discovery = await createRouteDiscovery([page("index", "/"), page("user", "/:user")], {
    payload,
    pathname: "/",
    served: true,
    baseURL: "/",
    buildAssetsDir: "/_hamur/",
    segments: ["blog"],
  })
  const navigator = createNavigator({
    routes: discovery.routes,
    discovery,
    baseURL: "/",
    adapter: { update: (ctx) => void painted.push(`${ctx.route.name} ${ctx.url.pathname}`) },
    root: {} as Element,
    payload,
    app: app(),
    ...options,
  })
  return { navigator, painted }
}

async function until(done: () => boolean): Promise<void> {
  for (let tries = 0; tries < 200 && !done(); tries++) await Bun.sleep(5)
  expect(done()).toBe(true)
}

test("a link below an unread segment that a server route of the same shape matches navigates and reads the file", async () => {
  const served = serve({ blog: blog() })
  const browser = fakeBrowser()
  const { navigator, painted } = await browserNavigator({
    paths: { server: ["/blog/:id"], public: [], proxy: [], redirect: [] },
  })
  try {
    browser.click("/blog/a")
    await until(() => painted.length === 1)
    expect(painted).toEqual(["blog-slug /blog/a"])
    expect(served.asked).toHaveLength(1)
    expect(browser.assigned).toEqual([])
  } finally {
    navigator.destroy()
    browser.restore()
  }
})

test("the app's own history.pushState to a path below an unread segment reads the file and the route follows", async () => {
  const served = serve({ blog: blog() })
  const browser = fakeBrowser()
  const { navigator, painted } = await browserNavigator()
  try {
    history.pushState(null, "", "/blog/a")
    await until(() => painted.length === 1)
    expect(painted).toEqual(["blog-slug /blog/a"])
    expect(navigator.currentRoute.name).toBe("blog-slug")
    expect(served.asked).toHaveLength(1)
    expect(browser.assigned).toEqual([])
  } finally {
    navigator.destroy()
    browser.restore()
  }
})

test("a click while a hover prefetch reads the segment's file navigates on the client, with the record shape the build writes", async () => {
  const built: ManifestRoute[] = JSON.parse(
    JSON.stringify([
      {
        name: "blog",
        path: "/blog",
        file: "app/pages/blog.tsx",
        component: chunk("blog"),
        children: [
          {
            name: "blog-slug",
            path: "/blog/:slug",
            file: "app/pages/blog/[slug].tsx",
            component: chunk("blog-slug"),
            children: [],
          },
        ],
      },
    ]),
  )
  const served = serve({ blog: built })
  const release = served.hold()
  const browser = fakeBrowser()
  const { navigator, painted } = await browserNavigator()
  try {
    const prefetched = navigator.prefetch("/blog/a", { data: false })
    await Bun.sleep(5)
    browser.click("/blog/a")
    await Bun.sleep(5)
    release()
    await prefetched
    await until(() => painted.length === 1)
    expect(painted).toEqual(["blog-slug /blog/a"])
    expect(served.asked).toHaveLength(1)
    expect(browser.assigned).toEqual([])
  } finally {
    navigator.destroy()
    browser.restore()
  }
})
