import { afterEach, expect, test } from "bun:test"
import type { DevtoolsPage } from "../app/devtools.ts"
import { createAsyncData } from "../app/async-data.ts"
import { setDevReads } from "../app/dev-reads.ts"
import { createState } from "../app/state.ts"
import { markSettled } from "../shared/deferred.ts"
import { DEVTOOLS_HOOK, installDevtoolsHook } from "./devtools-hook.ts"
import type { AdapterClientEntry, ClientContext } from "./types.ts"

const saved = Object.getOwnPropertyDescriptor(globalThis, "document")

afterEach(() => {
  delete (globalThis as Record<string, unknown>)[DEVTOOLS_HOOK]
  if (saved) Object.defineProperty(globalThis, "document", saved)
  else delete (globalThis as Record<string, unknown>).document
})

function fakeDocument(payloadText: string): void {
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { getElementById: (id: string) => (id === "__hamur_payload" ? { textContent: payloadText } : null) },
  })
}

function context() {
  const calls: { navigate: string[]; refresh: string[] } = { navigate: [], refresh: [] }
  let state: "idle" | "loading" = "idle"
  const app = { state: createState({ count: 1 }), asyncData: createAsyncData({ ssr: true }) }
  const navigator = {
    currentRoute: {
      name: "blog-slug",
      path: "/blog/a",
      params: { slug: "a" },
      matched: [
        { name: "blog", path: "/blog", meta: {} },
        { name: "blog-slug", path: "/blog/:slug", meta: {} },
      ],
    },
    peek: () => ({ state, pending: false }),
    navigate: async (href: string) => void calls.navigate.push(href),
    refresh: async (key: string) => void calls.refresh.push(key),
  }
  const ctx = {
    app,
    navigator,
    payload: {
      data: { $async: {} },
      reads: { blog: { title: "Blog" }, "blog-slug": { slug: "a" } },
      state: { count: 1 },
    },
    href: (path: string) => `/base${path}`,
  } as unknown as ClientContext
  return { ctx, app, calls, setLoading: (on: boolean) => void (state = on ? "loading" : "idle") }
}

const hook = () => (globalThis as Record<string, unknown>)[DEVTOOLS_HOOK] as DevtoolsPage

test("installDevtoolsHook sets window.__hamur_devtools and keeps every export of the adapter", () => {
  const seen: string[] = []
  const adapter = {
    hydrate: () => void seen.push("hydrate"),
    mount: () => void seen.push("mount"),
    update: () => void seen.push("update"),
    hydrationCanBeAborted: true,
  }
  const watched: AdapterClientEntry = installDevtoolsHook<AdapterClientEntry>(adapter)
  expect(hook().version).toBe(1)
  expect(watched.hydrationCanBeAborted).toBe(true)
  const { ctx } = context()
  void watched.hydrate(ctx)
  void watched.update(ctx)
  expect(seen).toEqual(["hydrate", "update"])
})

test("payload() gives the reads, the state and async-data entries of the page on screen and its serialized bytes", async () => {
  const adapter = installDevtoolsHook<AdapterClientEntry>({ hydrate() {}, mount() {}, update() {} })
  const { ctx, app } = context()
  await adapter.hydrate(ctx)
  app.asyncData.fetch("ok", () => "fine")
  app.asyncData.fetch("bad", () => {
    throw new Error("boom")
  })
  await app.asyncData.settled()
  const payload = hook().payload()
  expect(payload.data).toEqual({})
  expect(payload.reads).toEqual([
    { level: "blog", name: "title", cache: "start", data: "Blog" },
    { level: "blog-slug", name: "slug", cache: "start", data: "a" },
  ])
  expect(payload.state).toEqual({ count: 1 })
  expect(payload.asyncData.map(({ key, status }) => [key, status])).toEqual([
    ["ok", "success"],
    ["bad", "error"],
  ])
  expect((payload.asyncData[1]!.error as { message: string }).message).toBe("boom")
  expect(payload.asyncData[0]).not.toHaveProperty("error")
  expect(payload.bytes).toBeGreaterThan(JSON.stringify(ctx.payload.reads).length)
})

test("payload() reads loader data without the async data of the payload", async () => {
  const adapter = installDevtoolsHook<AdapterClientEntry>({ hydrate() {}, mount() {}, update() {} })
  const { ctx } = context()
  const data = { blog: { title: "Blog" }, "blog-slug": { slug: "a" }, $async: {} }
  await adapter.hydrate({ ...ctx, payload: { ...ctx.payload, data } } as ClientContext)
  expect(hook().payload().data).toEqual({ blog: { title: "Blog" }, "blog-slug": { slug: "a" } })
})

test("payload() lists the reads of the page: those the page asked for with their state, the others as it started with", async () => {
  const adapter = installDevtoolsHook<AdapterClientEntry>({ hydrate() {}, mount() {}, update() {} })
  const { ctx } = context()
  fakeDocument("{}")
  const late = Promise.resolve(["good"])
  markSettled(late, { status: "fulfilled", value: ["good"] })
  const reads = { "layout:default": { user: "ada" }, posts: { post: "one", late, waiting: new Promise(() => {}) } }
  await adapter.hydrate({ ...ctx, payload: { ...ctx.payload, reads } } as ClientContext)
  setDevReads(() => [{ level: "posts", name: "post", input: { id: "1" }, cache: "fresh", ms: 12 }])
  try {
    expect(hook().payload().reads).toEqual([
      { level: "layout:default", name: "user", cache: "start", data: "ada" },
      { level: "posts", name: "post", input: { id: "1" }, cache: "fresh", ms: 12, data: "one" },
      { level: "posts", name: "late", lazy: true, cache: "start", data: ["good"] },
      { level: "posts", name: "waiting", lazy: true, cache: "pending" },
    ])
  } finally {
    setDevReads(undefined)
  }
})

test("router.current() gives each matched route its loader data; pending() follows the navigator", async () => {
  const adapter = installDevtoolsHook<AdapterClientEntry>({ hydrate() {}, mount() {}, update() {} })
  const { ctx, setLoading } = context()
  const data = { blog: { title: "Blog" }, "blog-slug": { slug: "a" } }
  await adapter.mount({ ...ctx, payload: { ...ctx.payload, data } } as ClientContext)
  expect(hook().router.current()).toEqual({
    name: "blog-slug",
    path: "/blog/a",
    params: { slug: "a" },
    matches: [
      { name: "blog", path: "/blog", data: { title: "Blog" } },
      { name: "blog-slug", path: "/blog/:slug", data: { slug: "a" } },
    ],
  })
  expect(hook().router.pending()).toBe(false)
  setLoading(true)
  expect(hook().router.pending()).toBe(true)
})

test("setState writes through the app's state store, so its subscribers hear it; refresh and navigate go to the navigator", async () => {
  const adapter = installDevtoolsHook<AdapterClientEntry>({ hydrate() {}, mount() {}, update() {} })
  const { ctx, app, calls } = context()
  await adapter.hydrate(ctx)
  const heard: unknown[] = []
  app.state.subscribe("count", (value) => heard.push(value))
  hook().setState("count", 5)
  expect(app.state.get("count")).toBe(5)
  expect(heard).toEqual([5])
  await hook().refresh("posts")
  await hook().router.navigate("/about")
  expect(calls).toEqual({ refresh: ["posts"], navigate: ["/base/about"] })
})

test("before the page started, payload() measures the document's payload and setState throws", () => {
  fakeDocument('{"data":{}}')
  installDevtoolsHook<AdapterClientEntry>({ hydrate() {}, mount() {}, update() {} })
  expect(hook().payload()).toEqual({ data: {}, reads: [], state: {}, asyncData: [], bytes: 11 })
  expect(() => hook().setState("count", 1)).toThrow("The page hook has no app yet: the page has not started")
})

test("head() lists the elements of document.head with their attributes and non-empty text", () => {
  const child = (localName: string, attributes: Array<[string, string]>, textContent = "") => ({
    localName,
    attributes: attributes.map(([name, value]) => ({ name, value })),
    textContent,
  })
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      getElementById: () => null,
      head: {
        children: [
          child("title", [], "Home"),
          child("meta", [
            ["property", "og:title"],
            ["content", "Home"],
          ]),
          child("link", [
            ["rel", "canonical"],
            ["href", "https://example.test/"],
          ]),
        ],
      },
    },
  })
  installDevtoolsHook<AdapterClientEntry>({ hydrate() {}, mount() {}, update() {} })
  expect(hook().head()).toEqual([
    { tag: "title", attrs: {}, text: "Home" },
    { tag: "meta", attrs: { property: "og:title", content: "Home" } },
    { tag: "link", attrs: { rel: "canonical", href: "https://example.test/" } },
  ])
})

test("badge() is empty without the indicator, on('badge') hears the toolbar arrive, and toolbar is a plain member", () => {
  installDevtoolsHook<AdapterClientEntry>({ hydrate() {}, mount() {}, update() {} })
  expect(hook().badge()).toBe("")
  const heard: unknown[] = []
  const stop = hook().on("badge", (text) => void heard.push(text))
  const toolbar = { open() {}, close() {} }
  hook().toolbar = toolbar
  expect(hook().toolbar).toBe(toolbar)
  expect(heard).toEqual([""])
  stop()
  hook().toolbar = undefined
  expect(heard).toEqual([""])
})
