import { afterEach, beforeEach, expect, spyOn, test } from "bun:test"
import type { AppContext } from "hamur/app"
import type { ScriptStatus } from "../types.ts"
import { consentOf } from "./consent.ts"
import { configureScripts, movedBundles, recordScript, scriptOf, scriptsOf, setScripts } from "./registry.ts"
import { bindCallbacks, createCaller, createInstance, markMounted, resolveScript, serverHead } from "./script.ts"

class FakeScript extends EventTarget {
  readonly attrs = new Map<string, string>()
  nonce = ""
  parent: Set<FakeScript> | undefined
  get src(): string {
    return new URL(this.attrs.get("src") ?? "", "http://localhost/").href
  }
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value)
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null
  }
  remove(): void {
    this.parent?.delete(this)
    this.parent = undefined
  }
}

let tags: Set<FakeScript>
let idle: Array<() => void>

function serverTag(key: string, src: string): FakeScript {
  const tag = new FakeScript()
  tag.setAttribute("src", src)
  tag.setAttribute("data-hamur-script", key)
  tag.parent = tags
  tags.add(tag)
  return tag
}

function installDocument(): void {
  tags = new Set()
  idle = []
  const head = {
    querySelectorAll: () => [],
    append(child: FakeScript) {
      child.parent = tags
      tags.add(child)
    },
  }
  Object.assign(globalThis, {
    document: {
      head,
      createElement: () => new FakeScript(),
      querySelectorAll: (selector: string) =>
        selector === "script[data-hamur-script]" ? [...tags].filter((tag) => tag.attrs.has("data-hamur-script")) : [],
    },
    requestIdleCallback: (callback: () => void) => idle.push(callback),
  })
}

const runIdle = () => {
  for (const callback of idle.splice(0)) callback()
}

type Hook = () => void

function fakeApp(hydrating = false): AppContext & { mount(): void } {
  const mounted: Hook[] = []
  return {
    asyncData: { hydrating },
    modulePayload: {},
    hooks: {
      hookOnce: (name: string, fn: Hook) => {
        if (name === "app:mounted") mounted.push(fn)
        return () => {}
      },
    },
    mount: () => {
      for (const fn of mounted.splice(0)) fn()
    },
  } as unknown as AppContext & { mount(): void }
}

const scriptTags = () => [...tags].filter((tag) => tag.getAttribute("src") === "/s.js")

beforeEach(installDocument)
afterEach(() => {
  delete (globalThis as { document?: unknown }).document
  delete (globalThis as { requestIdleCallback?: unknown }).requestIdleCallback
})

test("an input is its src, async, and for a cross-origin src crossorigin anonymous and referrerpolicy no-referrer", () => {
  expect(resolveScript("/s.js")).toEqual({ key: "/s.js", src: "/s.js", attributes: { src: "/s.js", async: true } })
  expect(resolveScript({ src: "https://x.test/a.js", key: "a", defer: true })).toEqual({
    key: "a",
    src: "https://x.test/a.js",
    attributes: {
      src: "https://x.test/a.js",
      async: true,
      defer: true,
      crossorigin: "anonymous",
      referrerpolicy: "no-referrer",
    },
  })
  expect(
    resolveScript({ src: "https://x.test/a.js", async: false, crossorigin: false, referrerpolicy: "origin" })
      .attributes,
  ).toEqual({ src: "https://x.test/a.js", referrerpolicy: "origin" })
  expect(resolveScript({ src: "//cdn.test/a.js", crossorigin: "use-credentials" }).attributes.crossorigin).toBe(
    "use-credentials",
  )
})

test("a src in the bundled table loads the first-party copy with its integrity and without the cross-origin defaults; the key stays the remote URL", () => {
  const table = { "https://cdn.test/a.js": { src: "/_hamur/a-1234abcd.js", integrity: "sha384-abc" } }
  expect(resolveScript("https://cdn.test/a.js", table)).toEqual({
    key: "https://cdn.test/a.js",
    src: "/_hamur/a-1234abcd.js",
    attributes: { src: "/_hamur/a-1234abcd.js", async: true, integrity: "sha384-abc" },
  })
  expect(
    resolveScript(
      {
        src: "https://cdn.test/a.js",
        crossorigin: "anonymous",
        defer: true,
        referrerpolicy: "origin",
        "data-domain": "x",
      },
      table,
    ).attributes,
  ).toEqual({
    src: "/_hamur/a-1234abcd.js",
    async: true,
    defer: true,
    integrity: "sha384-abc",
    referrerpolicy: "origin",
    "data-domain": "x",
  })
  expect(serverHead(resolveScript("https://cdn.test/a.js", table)).script?.[0]).toMatchObject({
    src: "/_hamur/a-1234abcd.js",
    integrity: "sha384-abc",
    "data-hamur-script": "https://cdn.test/a.js",
  })
  const cdn = {
    "https://cdn.test/a.js": {
      src: "https://assets.example.com/_hamur/a-1234abcd.js",
      integrity: "sha384-abc",
      crossorigin: "anonymous" as const,
    },
  }
  expect(resolveScript({ src: "https://cdn.test/a.js", crossorigin: false }, cdn).attributes).toEqual({
    src: "https://assets.example.com/_hamur/a-1234abcd.js",
    async: true,
    integrity: "sha384-abc",
    crossorigin: "anonymous",
  })
  expect(resolveScript("https://cdn.test/b.js", table).attributes).toEqual({
    src: "https://cdn.test/b.js",
    async: true,
    crossorigin: "anonymous",
    referrerpolicy: "no-referrer",
  })
})

test("an integrity the call pins on a bundled src wins over the copy's, and a different one is logged once per src", () => {
  const table = { "https://cdn.test/pinned.js": { src: "/_hamur/pinned-1234abcd.js", integrity: "sha384-abc" } }
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    expect(
      resolveScript({ src: "https://cdn.test/pinned.js", integrity: "sha384-abc" }, table).attributes.integrity,
    ).toBe("sha384-abc")
    expect(warn).not.toHaveBeenCalled()
    expect(resolveScript({ src: "https://cdn.test/pinned.js", integrity: "sha384-old" }, table).attributes).toEqual({
      src: "/_hamur/pinned-1234abcd.js",
      async: true,
      integrity: "sha384-old",
    })
    resolveScript({ src: "https://cdn.test/pinned.js", integrity: "sha384-old" }, table)
    expect(warn.mock.calls).toEqual([
      [
        '[scripts] https://cdn.test/pinned.js has integrity "sha384-old", not the bundled copy\'s "sha384-abc"; the given one is used, so the browser refuses a copy it does not match',
      ],
    ])
  } finally {
    warn.mockRestore()
  }
})

test("data-* keys of an input are written on the tag after the others; data-hamur-script stays the module's own", () => {
  expect(resolveScript({ src: "/s.js", "data-domain": "example.com", "data-hamur-script": "x" }).attributes).toEqual({
    src: "/s.js",
    async: true,
    "data-domain": "example.com",
  })
})

test("the src, trigger and key-clash errors say what is wrong", () => {
  const app = fakeApp()
  expect(() => scriptOf(app, { src: undefined as unknown as string })).toThrow(
    "scripts: src must be a non-empty string (got undefined)",
  )
  expect(() => scriptOf(app, "a.js")).toThrow(
    'scripts: "a.js" must be an absolute http or https URL, or start with "/"',
  )
  expect(() => scriptOf(app, "/s.js", { trigger: "later" as never })).toThrow(
    'scripts: trigger must be "client", "server", "manual" or a Promise (got "later")',
  )
  expect(() => scriptOf(app, "/s.js", { trigger: "later" as never })).toThrow(
    expect.objectContaining({ code: "HAMUR_E6321" }),
  )
  expect(() => scriptOf(app, "a.js")).toThrow(expect.objectContaining({ code: "HAMUR_E6328" }))
  scriptOf(app, { src: "https://a.test/a.js", key: "chat" })
  expect(() => scriptOf(app, { src: "https://b.test/b.js", key: "chat" })).toThrow(
    'scripts: key "chat" is used for "https://a.test/a.js" and "https://b.test/b.js"; a key names one script',
  )
  expect(() => scriptOf(app, { src: "https://b.test/b.js", key: "chat" })).toThrow(
    expect.objectContaining({ code: "HAMUR_E6322" }),
  )
})

test("two callers of one src share one instance, and a client trigger adds one <script>: awaitingLoad, loading, loaded", async () => {
  const app = fakeApp()
  const first = scriptOf(app, "/s.js")
  const second = scriptOf(app, "/s.js")
  expect(second.instance).toBe(first.instance)
  const seen: ScriptStatus[] = [first.instance.status.get()]
  first.instance.status.subscribe((status) => seen.push(status))
  first.instance.start(first.trigger)
  second.instance.start(second.trigger)
  expect(scriptTags()).toHaveLength(0)
  runIdle()
  expect(scriptTags()).toHaveLength(1)
  expect(Object.fromEntries(scriptTags()[0]!.attrs)).toEqual({ src: "/s.js", async: "" })
  scriptTags()[0]!.dispatchEvent(new Event("load"))
  expect(seen).toEqual(["awaitingLoad", "loading", "loaded"])
  expect(await first.instance.load()).toBeUndefined()
  expect(scriptTags()).toHaveLength(1)
})

test("a client trigger met while hydrating waits for app:mounted, then the first idle callback", () => {
  const app = fakeApp(true)
  const { instance, trigger } = scriptOf(app, "/s.js")
  instance.start(trigger)
  expect(idle).toHaveLength(0)
  app.mount()
  expect(scriptTags()).toHaveLength(0)
  runIdle()
  expect(scriptTags()).toHaveLength(1)
})

test("an app the plugin marked mounted starts at once, even while a navigation restores its data", () => {
  const app = fakeApp(true)
  markMounted(app)
  const { instance, trigger } = scriptOf(app, "/s.js")
  instance.start(trigger)
  runIdle()
  expect(scriptTags()).toHaveLength(1)
})

test("manual waits for load(), which resolves to use()'s value; a promise trigger loads when it resolves", async () => {
  const app = fakeApp()
  const { instance, trigger } = scriptOf(app, "/s.js", { trigger: "manual", use: () => "sdk" })
  instance.start(trigger)
  runIdle()
  expect(scriptTags()).toHaveLength(0)
  const loading = instance.load()
  expect(instance.load()).toBe(loading)
  scriptTags()[0]!.dispatchEvent(new Event("load"))
  expect(await loading).toBe("sdk")

  let go!: () => void
  const later = scriptOf(app, "/later.js", { trigger: new Promise<void>((resolve) => (go = resolve)) })
  later.instance.start(later.trigger)
  expect(later.instance.status.get()).toBe("awaitingLoad")
  go()
  await Promise.resolve()
  await Promise.resolve()
  expect(later.instance.status.get()).toBe("loading")
})

test("a script bound to the consent trigger adds no tag before accept() and one after; after revoke() a later one is not added, and the loaded one stays", async () => {
  const app = fakeApp()
  const consent = consentOf(app)
  const tagged = (src: string) => [...tags].filter((tag) => tag.getAttribute("src") === src)
  const gated = scriptOf(app, "/c.js", { trigger: consent })
  const analytics = scriptOf(app, "/a.js", { trigger: consent.for("analytics") })
  const marketing = scriptOf(app, "/m.js", { trigger: consent.for("marketing") })
  for (const { instance, trigger } of [gated, analytics, marketing]) instance.start(trigger)
  runIdle()
  await Bun.sleep(1)
  expect(tags.size).toBe(0)
  consent.accept({ analytics: true, marketing: false })
  await Bun.sleep(1)
  expect(tagged("/c.js")).toHaveLength(1)
  expect(tagged("/a.js")).toHaveLength(1)
  expect(tagged("/m.js")).toHaveLength(0)
  tagged("/c.js")[0]!.dispatchEvent(new Event("load"))
  consent.revoke()
  const later = scriptOf(app, "/later.js", { trigger: consent })
  later.instance.start(later.trigger)
  await Bun.sleep(1)
  expect(tagged("/later.js")).toHaveLength(0)
  expect(tagged("/c.js")).toHaveLength(1)
  expect(gated.instance.status.get()).toBe("loaded")
  consent.accept()
  await Bun.sleep(1)
  expect(tagged("/later.js")).toHaveLength(1)
  expect(tagged("/m.js")).toHaveLength(1)
})

test("dispose drops one caller's callbacks and keeps the script; remove() removes it for all, and load() adds it again", async () => {
  const app = fakeApp()
  const { instance } = scriptOf(app, "/s.js", { trigger: "manual" })
  const a = createCaller(instance)
  const b = createCaller(instance)
  const calls: string[] = []
  a.onLoaded(() => calls.push("a"))
  b.onLoaded(() => calls.push("b"))
  void instance.load()
  scriptTags()[0]!.dispatchEvent(new Event("load"))
  expect(calls).toEqual(["a", "b"])
  a.dispose()
  expect(scriptTags()).toHaveLength(1)
  const reloaded = b.reload()
  expect(instance.status.get()).toBe("loading")
  expect(scriptTags()).toHaveLength(1)
  scriptTags()[0]!.dispatchEvent(new Event("load"))
  await reloaded
  expect(calls).toEqual(["a", "b", "b"])
  expect(a.remove()).toBe(true)
  expect(scriptTags()).toHaveLength(0)
  expect(instance.status.get()).toBe("removed")
  expect(b.remove()).toBe(false)
})

test("a failed load rejects load(), calls onError, and sets error; onLoaded is at once when loaded, Script's onLoad only on a load it sees", async () => {
  const app = fakeApp()
  const { instance } = scriptOf(app, "/s.js", { trigger: "manual" })
  const caller = createCaller(instance)
  const errors: string[] = []
  caller.onError((error) => errors.push(error.message))
  const failing = instance.load()
  scriptTags()[0]!.dispatchEvent(new Event("error"))
  await expect(failing).rejects.toThrow('scripts: "/s.js" failed to load')
  expect(errors).toEqual(['scripts: "/s.js" failed to load'])
  expect(instance.status.get()).toBe("error")

  void instance.load()
  expect(scriptTags()).toHaveLength(1)
  scriptTags()[0]!.dispatchEvent(new Event("load"))
  const seen: string[] = []
  const off = bindCallbacks(createCaller(instance), {
    onLoad: () => seen.push("load"),
    onReady: () => seen.push("ready"),
  })
  expect(seen).toEqual(["ready"])
  off()
})

test('a "server" tag of the document is adopted by its data-hamur-script: loaded when its resource entry ended, and no second tag', () => {
  const app = fakeApp()
  markMounted(app)
  const tag = serverTag("/s.js", "/s.js")
  const entries = spyOn(performance, "getEntriesByName").mockImplementation(((name: string) =>
    name === tag.src
      ? [{ responseEnd: 12, responseStatus: 200 }]
      : []) as unknown as typeof performance.getEntriesByName)
  try {
    const { instance, trigger } = scriptOf(app, "/s.js", { trigger: "server" })
    expect(instance.initial).toBe("loading")
    instance.start(trigger)
    expect(instance.status.get()).toBe("loaded")
    runIdle()
    expect(scriptTags()).toEqual([tag])
  } finally {
    entries.mockRestore()
  }
})

test('a "server" trigger with no tag in the document (a client navigation) loads as "client"', () => {
  const app = fakeApp()
  markMounted(app)
  const { instance, trigger } = scriptOf(app, "/s.js", { trigger: "server" })
  instance.start(trigger)
  runIdle()
  expect(scriptTags()).toHaveLength(1)
  expect(scriptTags()[0]!.getAttribute("data-hamur-script")).toBeNull()
})

test('the server records only: no tag, load() resolves undefined, remove() is false; "server" is one head tag per key', async () => {
  delete (globalThis as { document?: unknown }).document
  const app = fakeApp()
  const { instance, script, trigger } = scriptOf(app, { src: "https://x.test/a.js", key: "x" }, { trigger: "server" })
  instance.start(trigger)
  expect(await instance.load()).toBeUndefined()
  expect(instance.remove()).toBe(false)
  expect(instance.status.get()).toBe("loading")
  expect(serverHead(script)).toEqual({
    script: [
      {
        key: "hamur-script:x",
        src: "https://x.test/a.js",
        async: "",
        crossorigin: "anonymous",
        referrerpolicy: "no-referrer",
        "data-hamur-script": "x",
      },
    ],
  })
  recordScript(app, "/s.js", resolveScript("/s.js"), "client")
  recordScript(app, "/p.js", resolveScript("/p.js"), Promise.resolve())
  expect(app.modulePayload.scripts).toEqual({ "/s.js": { input: { src: "/s.js" }, trigger: "client" } })
})

test("a src that starts with / but resolves to another host is cross-origin and gets the defaults", () => {
  for (const src of ["/\\evil.example/x.js", "/\t/evil.example/x.js"]) {
    expect(resolveScript(src).attributes).toEqual({
      src,
      async: true,
      crossorigin: "anonymous",
      referrerpolicy: "no-referrer",
    })
  }
  expect(resolveScript("/a/b.js").attributes).toEqual({ src: "/a/b.js", async: true })
})

test("reload() while loading shares the pending load and adds no second tag; after loaded it runs the file again", async () => {
  const app = fakeApp()
  const { instance } = scriptOf(app, "/s.js", { trigger: "manual" })
  const caller = createCaller(instance)
  const loading = caller.load()
  expect(caller.reload()).toBe(loading)
  expect(scriptTags()).toHaveLength(1)
  const first = scriptTags()[0]!
  first.dispatchEvent(new Event("load"))
  await loading
  const again = caller.reload()
  expect(scriptTags()).toHaveLength(1)
  expect(scriptTags()[0]).not.toBe(first)
  scriptTags()[0]!.dispatchEvent(new Event("load"))
  await again
  expect(instance.status.get()).toBe("loaded")
})

test('an adopted "server" tag with no Resource Timing entry keeps listening, and is never replaced', async () => {
  const app = fakeApp()
  markMounted(app)
  const tag = serverTag("/s.js", "/s.js")
  const entries = spyOn(performance, "getEntriesByName").mockImplementation(
    (() => []) as unknown as typeof performance.getEntriesByName,
  )
  try {
    const { instance, trigger } = scriptOf(app, "/s.js", { trigger: "server" })
    instance.start(trigger)
    const loading = instance.load()
    runIdle()
    expect(instance.status.get()).toBe("loading")
    expect(scriptTags()).toEqual([tag])
    tag.dispatchEvent(new Event("load"))
    expect(await loading).toBeUndefined()
    expect(instance.status.get()).toBe("loaded")
  } finally {
    entries.mockRestore()
  }
})

test('an adopted "server" tag whose fetch finished without a load is an error, and a later load() adds a fresh tag', async () => {
  const app = fakeApp()
  markMounted(app)
  const tag = serverTag("/s.js", "/s.js")
  const entries = spyOn(performance, "getEntriesByName").mockImplementation(((name: string) =>
    name === tag.src
      ? [{ responseEnd: 9, responseStatus: 404 }]
      : []) as unknown as typeof performance.getEntriesByName)
  try {
    const { instance, trigger } = scriptOf(app, "/s.js", { trigger: "server" })
    const errors: string[] = []
    createCaller(instance).onError((error) => errors.push(error.message))
    instance.start(trigger)
    expect(instance.status.get()).toBe("error")
    expect(errors).toEqual(['scripts: "/s.js" failed to load'])
    const again = instance.load()
    expect(scriptTags()).toHaveLength(1)
    expect(scriptTags()[0]).not.toBe(tag)
    scriptTags()[0]!.dispatchEvent(new Event("load"))
    expect(await again).toBeUndefined()
    expect(instance.status.get()).toBe("loaded")
  } finally {
    entries.mockRestore()
  }
})

type Sdk = { gtag(...args: unknown[]): number; a: { b: { c(value: string): string } } }

test("proxy calls made before load reach the SDK in order after it, then go straight through; two callers share the queue", async () => {
  const calls: unknown[][] = []
  const sdk: Sdk = { gtag: (...args) => calls.push(args), a: { b: { c: (value) => `c:${value}` } } }
  const app = fakeApp()
  const first = scriptOf<Sdk>(app, "/s.js", { trigger: "manual", use: () => sdk })
  const second = scriptOf<Sdk>(app, "/s.js", { trigger: "manual", use: () => sdk })
  const loading = first.instance.load()
  expect(first.instance.proxy.gtag("one")).toBeUndefined()
  second.instance.proxy.gtag("two")
  first.instance.proxy.gtag("three")
  expect(calls).toEqual([])
  scriptTags()[0]!.dispatchEvent(new Event("load"))
  expect(await loading).toBe(sdk)
  expect(calls).toEqual([["one"], ["two"], ["three"]])
  expect(first.instance.proxy.gtag("four")).toBe(4)
  expect(first.instance.proxy.a.b.c("x")).toBe("c:x")
  expect(calls).toHaveLength(4)
})

test("a script that errors drops the queued calls, nothing throws, and the calls that follow are no-ops", async () => {
  let ran = 0
  const sdk: Sdk = { gtag: () => ++ran, a: { b: { c: (value) => (ran++, value) } } }
  const { instance } = scriptOf<Sdk>(fakeApp(), "/s.js", { trigger: "manual", use: () => sdk })
  const failing = instance.load()
  instance.proxy.gtag("event")
  instance.proxy.a.b.c("x")
  scriptTags()[0]!.dispatchEvent(new Event("error"))
  await expect(failing).rejects.toThrow("failed to load")
  expect(instance.status.get()).toBe("error")
  expect(() => instance.proxy.gtag("later")).not.toThrow()
  expect(ran).toBe(0)
})

test("remove() drops the queue; a later load() starts a fresh one", async () => {
  const calls: string[] = []
  const { instance } = scriptOf<{ gtag(value: string): void }>(fakeApp(), "/s.js", {
    trigger: "manual",
    use: () => ({ gtag: (value) => calls.push(value) }),
  })
  void instance.load().catch(() => {})
  instance.proxy.gtag("dropped")
  instance.remove()
  instance.proxy.gtag("ignored")
  const loading = instance.load()
  instance.proxy.gtag("kept")
  scriptTags().at(-1)!.dispatchEvent(new Event("load"))
  await loading
  expect(calls).toEqual(["kept"])
})

test("on the server a proxy call is a no-op", async () => {
  delete (globalThis as { document?: unknown }).document
  const calls: string[] = []
  const { instance } = scriptOf<{ gtag(value: string): void }>(fakeApp(), "/s.js", {
    use: () => ({ gtag: (value) => calls.push(value) }),
  })
  expect(instance.proxy.gtag("x")).toBeUndefined()
  expect(await instance.load()).toBeUndefined()
  expect(calls).toEqual([])
})

test("defaultScriptOptions fills what a call leaves out, and a call's own option wins", () => {
  const app = fakeApp()
  configureScripts(app, {
    defaults: { trigger: "manual", warmupStrategy: "dns-prefetch", crossorigin: false },
    debug: false,
  })
  const given = scriptOf(app, "https://x.test/a.js")
  expect(given.trigger).toBe("manual")
  expect(given.warmup).toBe("dns-prefetch")
  expect(given.script.attributes).toEqual({ src: "https://x.test/a.js", async: true, referrerpolicy: "no-referrer" })
  const own = scriptOf(
    app,
    { src: "https://x.test/b.js", crossorigin: "anonymous" },
    { trigger: "client", warmupStrategy: false },
  )
  expect(own.trigger).toBe("client")
  expect(own.warmup).toBe(false)
  expect(own.script.attributes.crossorigin).toBe("anonymous")
  expect(scriptOf(fakeApp(), "https://x.test/a.js").trigger).toBe("client")
})

test("with debug each status change of a script is logged once, from the status before", () => {
  const info = spyOn(console, "info").mockImplementation(() => {})
  try {
    const app = fakeApp()
    configureScripts(app, { defaults: {}, debug: true })
    const { instance } = scriptOf(app, "/s.js", { trigger: "manual" })
    scriptOf(app, "/s.js", { trigger: "manual" })
    void instance.load()
    scriptTags()[0]!.dispatchEvent(new Event("load"))
    expect(info.mock.calls.map(([line]) => line)).toEqual([
      "[scripts] /s.js: awaitingLoad -> loading",
      "[scripts] /s.js: loading -> loaded",
    ])
  } finally {
    info.mockRestore()
  }
})

test("scriptsOf is what the app plugin set, and empty without it", () => {
  const app = fakeApp()
  expect(scriptsOf(app)).toEqual({})
  const { instance } = scriptOf(app, "/s.js")
  setScripts(app, { support: instance })
  expect(scriptsOf(app).support).toBe(instance)
})

test("movedBundles: one warning per bundled URL that the env moved every configured name away from; a dropped name or an unchanged one says nothing", () => {
  const sources = {
    widget: "https://cdn.test/w.js",
    other: "https://cdn.test/w.js",
    plausibleAnalytics: "https://plausible.io/js/script.js",
  }
  expect(
    movedBundles(sources, {
      widget: "https://cdn.test/w.js",
      other: "https://cdn.test/w.js",
      plausibleAnalytics: "https://plausible.io/js/script.js",
    }),
  ).toEqual([])
  expect(
    movedBundles(sources, {
      widget: "https://cdn.test/w2.js",
      other: "https://cdn.test/w.js",
      plausibleAnalytics: "https://stats.test/js/script.js",
    }),
  ).toEqual([
    "[scripts] https://plausible.io/js/script.js is bundled but the configured script now loads https://stats.test/js/script.js; the remote URL is used",
  ])
  expect(movedBundles(sources, { widget: "https://cdn.test/w2.js", other: "https://cdn.test/w3.js" })).toEqual([
    "[scripts] https://cdn.test/w.js is bundled but the configured script now loads https://cdn.test/w2.js; the remote URL is used",
  ])
})

test("crossorigin: false writes no attribute, and a given integrity is written as is", () => {
  expect(resolveScript("https://x.test/a.js").attributes.crossorigin).toBe("anonymous")
  expect(resolveScript({ src: "https://x.test/a.js", crossorigin: false }).attributes).not.toHaveProperty("crossorigin")
  expect(resolveScript({ src: "https://x.test/a.js", integrity: "sha384-abc" }).attributes).toMatchObject({
    integrity: "sha384-abc",
    crossorigin: "anonymous",
  })
  expect(() => resolveScript({ src: "https://x.test/a.js", integrity: "sha384-abc", crossorigin: false })).toThrow(
    'scripts: "https://x.test/a.js" has integrity and crossorigin: false; a cross-origin script is checked only with CORS',
  )
  expect(() => resolveScript({ src: "https://x.test/a.js", integrity: "sha384-abc", crossorigin: false })).toThrow(
    expect.objectContaining({ code: "HAMUR_E6320" }),
  )
})

test("in dev a failed load of a crossorigin=anonymous script logs the CORS hint once per src", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const fail = (input: Parameters<typeof resolveScript>[0], dev: boolean) => {
      void createInstance(fakeApp(), resolveScript(input), "manual", undefined, dev)
        .load()
        .catch(() => {})
      ;[...tags].at(-1)!.dispatchEvent(new Event("error"))
    }
    fail("https://x.test/a.js", true)
    fail("https://x.test/a.js", true)
    expect(warn.mock.calls).toEqual([
      ["[scripts] https://x.test/a.js failed to load; it may not send CORS headers; set crossorigin: false"],
    ])
    fail("https://x.test/b.js", false)
    fail({ src: "https://x.test/c.js", crossorigin: false }, true)
    fail("/d.js", true)
    expect(warn).toHaveBeenCalledTimes(1)
  } finally {
    warn.mockRestore()
  }
})
