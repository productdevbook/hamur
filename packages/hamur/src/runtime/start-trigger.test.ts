import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { anchorLike, decideIntercept } from "../app/intercept.ts"
import { startTrigger, type PrefetchFile, type StartFunction } from "./start-trigger.ts"

interface Listener {
  on: "document" | "window"
  type: string
  fn: (event: Event) => void
  capture: boolean
}

const NAME = "__hamur_start"
const holder = globalThis as unknown as Record<string, unknown>
const saved = new Map<string, PropertyDescriptor | undefined>()
let listeners: Listener[] = []
let roots: Record<string, { contains(node: unknown): boolean }> = {}
let assigned: string[] = []
let dir = ""
let entries = 0
let linked: FakeLink[] = []
let appended: FakeLink[] = []
let idles: Array<{ run: () => void; timeout?: number }> = []
let doc: { readyState: string }
let importMapText = ""

interface FakeLink {
  rel: string
  as?: string
  href: string
  integrity: string
  nonce: string
  attributes: Record<string, string>
  setAttribute(name: string, value: string): void
  getAttribute(name: string): string | null
}

function fakeLink(href = ""): FakeLink {
  let resolved = href && new URL(href, "http://localhost/docs/").href
  return {
    rel: "",
    get href() {
      return resolved
    },
    set href(value: string) {
      resolved = new URL(value, "http://localhost/docs/").href
    },
    integrity: "",
    nonce: "",
    attributes: {},
    setAttribute(name, value) {
      this.attributes[name] = value
    },
    getAttribute(name) {
      return name === "href" ? resolved : (this.attributes[name] ?? null)
    },
  }
}

function eventTarget(on: Listener["on"]) {
  return {
    addEventListener: (type: string, fn: (event: Event) => void, capture?: boolean) =>
      void listeners.push({ on, type, fn, capture: capture === true }),
    removeEventListener: (type: string, fn: (event: Event) => void, capture?: boolean) => {
      listeners = listeners.filter(
        (entry) => !(entry.on === on && entry.type === type && entry.fn === fn && entry.capture === (capture === true)),
      )
    },
  }
}

beforeEach(() => {
  listeners = []
  roots = {}
  assigned = []
  linked = []
  appended = []
  idles = []
  importMapText = ""
  dir = mkdtempSync(join(tmpdir(), "hamur-start-trigger-"))
  const fakes: Record<string, unknown> = {
    location: {
      href: "http://localhost/docs/",
      origin: "http://localhost",
      assign: (href: string) => assigned.push(href),
    },
    document: (doc = {
      getElementById: (id: string) => roots[id] ?? null,
      ...eventTarget("document"),
      readyState: "loading",
      currentScript: { nonce: "n0nce" },
      head: {
        appendChild: (link: FakeLink) => void appended.push(link),
        append: (link: FakeLink) => void appended.push(link),
      },
      createElement: () => fakeLink(),
      querySelector: (selector: string) =>
        selector === 'script[type="importmap"]' && importMapText ? { textContent: importMapText } : null,
      querySelectorAll: (selector: string) =>
        selector === 'link[rel="modulepreload"]'
          ? [...linked, ...appended]
          : selector === 'script[type="importmap"]' && importMapText
            ? [{ textContent: importMapText }]
            : [],
    } as { readyState: string }),
    window: eventTarget("window"),
    navigator: {},
    matchMedia: undefined,
    requestIdleCallback: (run: () => void, options?: { timeout?: number }) =>
      void idles.push({ run, timeout: options?.timeout }),
    PerformanceObserver: undefined,
  }
  for (const [key, value] of Object.entries(fakes)) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
  }
})

afterEach(() => {
  for (const [key, descriptor] of saved) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete holder[key]
  }
  saved.clear()
  delete holder[NAME]
  delete holder.__startTriggerLoads
  delete holder.__startTriggerSettle
  delete holder.__renderProbe
  for (const name of ["_preload", "_import", "_prefetch", "_render"]) delete holder[`__hamur${name}`]
  rmSync(dir, { recursive: true, force: true })
})

/** A client entry that counts its loads and exports `started`, settled by the returned function; `failed` exports none, as an entry whose app modules did not load. */
function entry(failed = false): { url: string; settle: () => void } {
  let settle: () => void = () => {}
  holder.__startTriggerSettle = (done: () => void) => void (settle = done)
  const file = join(dir, `entry-${++entries}.mjs`)
  writeFileSync(
    file,
    `globalThis.__startTriggerLoads = (globalThis.__startTriggerLoads ?? 0) + 1;\nexport const started = ${failed ? "undefined" : "new Promise((resolve) => globalThis.__startTriggerSettle(resolve))"};\n`,
  )
  return { url: pathToFileURL(file).href, settle: () => settle() }
}

function anchor(href: string, attrs: Record<string, string> = {}) {
  const all: Record<string, string> = { href, ...attrs }
  const element = {
    getAttribute: (name: string) => all[name] ?? null,
    hasAttribute: (name: string) => name in all,
    matches: (selector: string) => selector.split(",").includes("a[href]"),
    closest: (selector: string) =>
      selector === "a[href]"
        ? element
        : selector === "[data-hamur-reload]" && "data-hamur-reload" in all
          ? element
          : null,
  }
  return element
}

function fire(
  type: string,
  link: ReturnType<typeof anchor>,
  extra: Partial<MouseEvent> = {},
  app?: (event: { preventDefault(): void }) => void,
  onWindow?: (event: { preventDefault(): void }) => void,
): { prevented: boolean } {
  const state = { prevented: false }
  const event = {
    type,
    target: { closest: (selector: string) => (selector === "a[href]" ? link : null) },
    composedPath: () => [link],
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    preventDefault() {
      state.prevented = true
      event.defaultPrevented = true
    },
    ...extra,
  }
  const run = (on: Listener["on"], capture: boolean) => {
    for (const listener of listeners.filter(
      (entry) => entry.on === on && entry.type === type && entry.capture === capture,
    ))
      listener.fn(event as unknown as Event)
  }
  run("window", true)
  run("document", true)
  app?.(event)
  run("document", false)
  onWindow?.(event)
  run("window", false)
  return state
}

async function until(done: () => boolean, ms = 10_000): Promise<void> {
  for (const end = Date.now() + ms; !done() && Date.now() < end;) await Bun.sleep(5)
}

/** Waits for the entry the trigger imported to evaluate, settles it and awaits each start, so no import outlives the test. */
async function finish(settle: () => void, ...starts: StartFunction[]): Promise<void> {
  while (loads() === 0) await Bun.sleep(1)
  settle()
  await Promise.all(starts.map((start) => start()))
}

const loads = () => (holder.__startTriggerLoads as number | undefined) ?? 0
const startOf = () => holder[NAME] as StartFunction

test("a hover or focus of an app link imports the entry once; every call returns the same start", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  fire("pointerover", anchor("/docs/guide"))
  fire("focusin", anchor("/docs/api"))
  const first = startOf()()
  expect(startOf()()).toBe(first)
  await until(() => loads() > 0)
  expect(loads()).toBe(1)
  settle()
  await first
})

test("a page with an element whose id is matches, which window has as a property, starts on a link and ignores the rest", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  const link = anchor("/docs/guide")
  const page = { matches: {} }
  fire("pointerover", link, { composedPath: () => [{}, page] as never })
  await Bun.sleep(20)
  expect(loads()).toBe(0)
  fire("pointerover", link, { composedPath: () => [link, page] as never })
  await finish(settle, startOf())
})

test("a plain click on an app link is prevented, held and handed over; the start is called", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  expect(fire("click", anchor("/docs/guide")).prevented).toBe(true)
  await until(() => loads() > 0)
  expect(loads()).toBe(1)
  expect(startOf().clicks.stop()?.href).toBe("http://localhost/docs/guide")
  expect(startOf().clicks.stop()).toBeUndefined()
  settle()
  await startOf()()
})

test("a modified or target=_blank click, a download, a data-hamur-reload link and a link outside the base are left alone", async () => {
  const { url } = entry()
  startTrigger(NAME, url, "/docs/")
  const left = [
    fire("click", anchor("/docs/guide"), { metaKey: true }),
    fire("click", anchor("/docs/guide"), { button: 1 }),
    fire("click", anchor("/docs/guide", { target: "_blank" })),
    fire("click", anchor("/docs/file.zip", { download: "" })),
    fire("click", anchor("/docs/guide", { "data-hamur-reload": "" })),
    fire("click", anchor("/blog/post")),
    fire("click", anchor("https://example.com/docs/guide")),
    fire("click", anchor("#section")),
    fire("click", anchor("/docs/?q=1#top", { rel: "nofollow External" })),
  ]
  fire("pointerover", anchor("/blog/post"))
  expect(left.map((state) => state.prevented)).toEqual([false, false, false, false, false, false, false, false, false])
  await Bun.sleep(20)
  expect(loads()).toBe(0)
  expect(startOf().clicks.stop()).toBeUndefined()
})

test("a back or forward to another path or query starts the app; one to a hash of the page does not", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  location.href = "http://localhost/docs/#section"
  fire("popstate", anchor("/docs/"))
  await Bun.sleep(20)
  expect(loads()).toBe(0)
  location.href = "http://localhost/docs/guide"
  fire("popstate", anchor("/docs/"))
  await finish(settle, startOf())
  expect(loads()).toBe(1)
})

test("the listeners are gone once the start settled", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  expect(listeners.map((entry) => entry.type).toSorted()).toEqual(["click", "focusin", "pointerover", "popstate"])
  const started = startOf()()
  await until(() => loads() > 0)
  expect(listeners).toHaveLength(4)
  settle()
  await started
  expect(listeners).toEqual([])
})

test("a click is held exactly when decideIntercept without the page probe takes it", async () => {
  const { url, settle } = entry()
  const starts: StartFunction[] = []
  const cases: Array<[string, Record<string, string>?]> = [
    ["/docs/guide"],
    ["/docs"],
    ["/docs/?q=1#top"],
    ["/docs/guide", { target: "_self" }],
    ["/docs/guide", { "data-hamur-reload": "false" }],
    ["guide"],
    ["#section"],
    ["/docs/#top"],
    ["/docs/guide", { rel: "nofollow External" }],
    ["/docsx"],
    ["/blog"],
    ["mailto:a@example.com"],
    ["https://example.com/docs/guide"],
    ["http://[bad"],
    [""],
    ["/docs/guide", { target: "_blank" }],
    ["/docs/guide", { download: "" }],
    ["/docs/guide", { "data-hamur-reload": "" }],
  ]
  const held = cases.map(([href, attrs]) => {
    listeners = []
    startTrigger(NAME, url, "/docs/")
    fire("click", anchor(href, attrs))
    starts.push(startOf())
    return startOf().clicks.stop() !== undefined
  })
  const decided = cases.map(
    ([href, attrs]) =>
      decideIntercept(
        { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false },
        anchorLike(anchor(href, attrs)),
        { current: "http://localhost/docs/", baseURL: "/docs/" },
      ).intercept,
  )
  expect(held).toEqual(decided)
  expect(held.filter(Boolean)).toHaveLength(6)
  await finish(settle, ...starts.filter((_, at) => held[at]))
})

test("a click an app handler prevented, on the link or delegated on window, is left alone; the held copy keeps the real defaultPrevented", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  fire("click", anchor("/docs/guide"), {}, (event) => event.preventDefault())
  fire("click", anchor("/docs/guide"), {}, undefined, (event) => event.preventDefault())
  expect(startOf().clicks.stop()).toBeUndefined()
  startTrigger(NAME, url, "/docs/")
  fire("click", anchor("/docs/guide"))
  expect(startOf().clicks.stop()?.click.defaultPrevented).toBe(false)
  await finish(settle, startOf())
})

test("handing the clicks over removes the listeners, so a later click is the navigator's alone", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/")
  fire("pointerover", anchor("/docs/guide"))
  startOf().clicks.stop()
  expect(listeners).toEqual([])
  expect(fire("click", anchor("/docs/guide")).prevented).toBe(false)
  await until(() => loads() > 0)
  expect(loads()).toBe(1)
  settle()
  await startOf()()
})

test("with a root id only a link inside that root starts the app", async () => {
  const { url, settle } = entry()
  const inside = anchor("/docs/guide")
  roots.shop = { contains: (node) => node === inside }
  startTrigger(NAME, url, "/docs/", "shop")
  expect(fire("click", anchor("/docs/guide")).prevented).toBe(false)
  await Bun.sleep(20)
  expect(loads()).toBe(0)
  expect(fire("click", inside).prevented).toBe(true)
  await until(() => loads() > 0)
  expect(loads()).toBe(1)
  settle()
  await startOf()()
})

test("an entry that did not start rejects the start, and a click still held loads its document", async () => {
  const { url } = entry(true)
  startTrigger(NAME, url, "/docs/")
  fire("click", anchor("/docs/guide"))
  await expect(startOf()()).rejects.toThrow("[hamur] the app did not start")
  await until(() => assigned.length > 0 && listeners.length === 0)
  expect(assigned).toEqual(["http://localhost/docs/guide"])
  expect(listeners).toEqual([])
})

const FILES: PrefetchFile[] = [
  { url: "/_hamur/e.js", integrity: "sha384-ZQ==" },
  { url: "/_hamur/a.js" },
  { url: "http://localhost/_hamur/g.js" },
]

/** Fires the window's `load` listeners. */
function load(): void {
  doc.readyState = "complete"
  for (const listener of listeners.filter((entry) => entry.on === "window" && entry.type === "load"))
    listener.fn({ type: "load" } as Event)
}

const shown = (links: FakeLink[]): Array<Record<string, string>> =>
  links.map(({ rel, href, integrity, nonce, attributes }) => ({ rel, href, integrity, nonce, ...attributes }))

test("after load and the idle callback each file not linked yet gets a modulepreload, in order, with crossorigin, its integrity and the script's nonce", () => {
  linked = [fakeLink("/_hamur/a.js")]
  startTrigger(NAME, entry().url, "/docs/", null, FILES, "anonymous")
  expect(idles).toEqual([])
  load()
  expect(idles.map((idle) => idle.timeout)).toEqual([3000])
  expect(appended).toEqual([])
  idles[0]!.run()
  expect(shown(appended)).toEqual([
    {
      rel: "modulepreload",
      href: "http://localhost/_hamur/e.js",
      integrity: "sha384-ZQ==",
      nonce: "n0nce",
      crossorigin: "anonymous",
    },
    {
      rel: "modulepreload",
      href: "http://localhost/_hamur/g.js",
      integrity: "",
      nonce: "n0nce",
      crossorigin: "anonymous",
    },
  ])
  expect(loads()).toBe(0)
})

test("the idle callback links nothing until no resource of the page finished for 500 ms, and asks again once that is so", async () => {
  let observed: ((list: { getEntries(): Array<{ responseEnd: number }> }) => void) | undefined
  let options: unknown
  holder.PerformanceObserver = class {
    constructor(callback: typeof observed) {
      observed = callback
    }
    observe(given: unknown) {
      options = given
    }
  }
  let now = 1000
  const saved = Object.getOwnPropertyDescriptor(globalThis, "performance")
  Object.defineProperty(globalThis, "performance", { value: { now: () => now }, configurable: true, writable: true })
  try {
    startTrigger(NAME, entry().url, "/docs/", null, FILES)
    expect(options).toEqual({ type: "resource", buffered: true })
    observed!({ getEntries: () => [{ responseEnd: 520 }, { responseEnd: 400 }] })
    load()
    idles[0]!.run()
    expect(appended).toEqual([])
    expect(idles).toHaveLength(1)
    await until(() => idles.length > 1)
    expect(idles).toHaveLength(2)
    now = 1950
    observed!({ getEntries: () => [{ responseEnd: 1460 }] })
    idles[1]!.run()
    expect(appended).toEqual([])
    await until(() => idles.length > 2)
    expect(idles).toHaveLength(3)
    now = 1970
    idles[2]!.run()
    expect(appended.map((link) => link.href)).toEqual([
      "http://localhost/_hamur/e.js",
      "http://localhost/_hamur/a.js",
      "http://localhost/_hamur/g.js",
    ])
  } finally {
    if (saved) Object.defineProperty(globalThis, "performance", saved)
  }
})

test("on a document already loaded the idle callback is asked at once, and without requestIdleCallback a 1 ms timeout runs", async () => {
  doc.readyState = "complete"
  startTrigger(NAME, entry().url, "/docs/", null, FILES)
  expect(idles).toHaveLength(1)
  idles[0]!.run()
  expect(appended.map((link) => link.href)).toEqual([
    "http://localhost/_hamur/e.js",
    "http://localhost/_hamur/a.js",
    "http://localhost/_hamur/g.js",
  ])
  expect(appended.every((link) => !("crossorigin" in link.attributes))).toBe(true)
  appended = []
  holder.requestIdleCallback = undefined
  startTrigger(NAME, entry().url, "/docs/", null, FILES.slice(0, 1))
  expect(appended).toEqual([])
  await until(() => appended.length > 0)
  expect(appended.map((link) => link.href)).toEqual(["http://localhost/_hamur/e.js"])
})

test("nothing is preloaded once a hover began the start", async () => {
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/", null, FILES)
  fire("pointerover", anchor("/docs/guide"))
  load()
  for (const idle of idles) idle.run()
  expect(appended).toEqual([])
  await finish(settle, startOf())
})

test("nothing is preloaded under saveData, a 2g effectiveType, prefers-reduced-data: reduce or with an empty list, the render closure neither", () => {
  const graph = graphFile()
  render(["guide"])
  const cases: Array<() => void> = [
    () => (holder.navigator = { connection: { saveData: true } }),
    () => (holder.navigator = { connection: { effectiveType: "slow-2g" } }),
    () => (holder.navigator = { connection: { effectiveType: "2g" } }),
    () => (holder.matchMedia = (query: string) => ({ matches: query === "(prefers-reduced-data: reduce)" })),
  ]
  for (const set of cases) {
    holder.navigator = {}
    holder.matchMedia = undefined
    set()
    startTrigger(NAME, entry().url, "/docs/", null, [...FILES, { url: graph }], null, graph)
  }
  holder.navigator = { connection: { effectiveType: "4g", saveData: false } }
  holder.matchMedia = () => ({ matches: false })
  startTrigger(NAME, entry().url, "/docs/", null, [], null, graph)
  load()
  expect(idles).toEqual([])
  expect(appended).toEqual([])
})

/** A chunk graph file and its chunks, each of which sets a probe when evaluated: `a` imports `b` statically and renders `c`, `c` imports
 * `b`, the route `guide` is `a`, `layout:docs` is `d`, `x` is a route of another page, and the entry, last, renders `e`. */
function graphFile(): string {
  const graph = {
    keys: ["a", "b", "c", "d", "e", "x", "entry"],
    imports: [[1], [], [1], [], [], [], []],
    dynamic: {},
    render: { "0": [2], "6": [4] },
    routes: { guide: 0, "layout:docs": 3, other: 5 },
    files: ["fa", "fb", "fc", "fd", "fe", "fx", "fentry"],
    styles: [],
    css: {},
  }
  for (const file of graph.files) writeFileSync(join(dir, `${file}.js`), "globalThis.__renderProbe = 1;\n")
  writeFileSync(join(dir, "graph.json"), JSON.stringify(graph))
  return pathToFileURL(join(dir, "graph.json")).href
}

/** The trigger's tag carries `value` as its `data-hamur-render`, or no attribute. */
const render = (value?: unknown) => {
  ;(doc as unknown as { currentScript: unknown }).currentScript = {
    nonce: "n0nce",
    getAttribute: (name: string) =>
      name === "data-hamur-render" && value !== undefined ? JSON.stringify(value) : null,
  }
}

/** Runs the idle callback and waits for the `links` the walk appends, or without a number for 30 ms in which it may append some. */
async function idleWalk(links?: number): Promise<void> {
  load()
  for (const idle of idles) idle.run()
  if (links === undefined) await Bun.sleep(30)
  else await until(() => appended.length >= links)
}

test("at idle the graph is read and its chunks are linked in __hamur_render's order, with the import map's integrity, the nonce and crossorigin; none is evaluated", async () => {
  const graph = graphFile()
  const folder = graph.slice(0, graph.lastIndexOf("/") + 1)
  importMapText = JSON.stringify({ imports: {}, integrity: { [`${folder}fc.js`]: "sha384-Yw==" } })
  const names = ["guide", "app:root", "layout:docs", "missing"]
  render(names)
  startTrigger(NAME, entry().url, "/docs/", null, [{ url: graph, as: "fetch" }], "anonymous", graph)
  await idleWalk(6)
  const trigger = appended.map((link) => link.href)
  expect(trigger[0]).toBe(graph)
  expect(appended[0]).toMatchObject({ rel: "preload", as: "fetch", attributes: { crossorigin: "anonymous" } })
  const walked = appended.slice(1)
  expect(walked.map((link) => link.href.slice(folder.length))).toEqual(["fe.js", "fb.js", "fc.js", "fa.js", "fd.js"])
  for (const link of walked) {
    expect(link.rel).toBe("modulepreload")
    expect(link.nonce).toBe("n0nce")
    expect(link.attributes.crossorigin).toBe("anonymous")
    expect(link.integrity).toBe(link.href.endsWith("fc.js") ? "sha384-Yw==" : "")
  }
  expect(holder.__renderProbe).toBeUndefined()
  expect((await (holder[NAME] as StartFunction).graph)?.keys).toEqual(["a", "b", "c", "d", "e", "x", "entry"])

  appended = []
  const { installPreload } = await import("./preload.ts")
  installPreload(graph, "anonymous", (specifier) => import(specifier), true)
  ;(holder.__hamur_render as (names: string[]) => void)(names)
  while (appended.length < walked.length) await Bun.sleep(1)
  expect(appended.map((link) => link.href)).toEqual(trigger.slice(1))
})

test("the render walk links nothing without the attribute or with a null graph, and a name the graph lacks adds nothing to the entry's slot", async () => {
  const graph = graphFile()
  const folder = graph.slice(0, graph.lastIndexOf("/") + 1)
  startTrigger(NAME, entry().url, "/docs/", null, [{ url: graph }], null, graph)
  render(["guide"])
  startTrigger(NAME, entry().url, "/docs/", null, [{ url: graph }], null, null)
  await idleWalk()
  expect(new Set(appended.map((link) => link.href))).toEqual(new Set([graph]))
  appended = []
  idles = []
  render(["missing"])
  startTrigger(NAME, entry().url, "/docs/", null, [{ url: graph }], null, graph)
  await idleWalk(2)
  expect(appended.map((link) => link.href)).toEqual([graph, `${folder}fe.js`])
})

test("the graph's file is preloaded as a fetch with crossorigin, anonymous when the build sets none, and without the integrity Chromium ignores on it", () => {
  startTrigger(NAME, entry().url, "/docs/", null, [{ url: "/_hamur/g.json", as: "fetch", integrity: "sha384-Zw==" }])
  startTrigger(NAME, entry().url, "/docs/", null, [{ url: "/_hamur/h.json", as: "fetch" }], "use-credentials")
  load()
  for (const idle of idles) idle.run()
  expect(
    appended.map(({ rel, as, href, integrity, attributes }) => ({ rel, as, href, integrity, attributes })),
  ).toEqual([
    {
      rel: "preload",
      as: "fetch",
      href: "http://localhost/_hamur/g.json",
      integrity: "",
      attributes: { crossorigin: "anonymous" },
    },
    {
      rel: "preload",
      as: "fetch",
      href: "http://localhost/_hamur/h.json",
      integrity: "",
      attributes: { crossorigin: "use-credentials" },
    },
  ])
})

test("a failing graph read links nothing more and throws nothing", async () => {
  render(["guide"])
  const missing = pathToFileURL(join(dir, "missing-graph.json")).href
  startTrigger(NAME, entry().url, "/docs/", null, [{ url: missing }], null, missing)
  await idleWalk()
  expect(appended.map((link) => link.href)).toEqual([missing])
})

test("a hover before the idle callback links neither the runtime nor the closure", async () => {
  const graph = graphFile()
  render(["guide"])
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/", null, [{ url: graph }], null, graph)
  fire("pointerover", anchor("/docs/guide"))
  await idleWalk()
  expect(appended).toEqual([])
  await finish(settle, startOf())
})

test("a walk that began finishes when a hover starts the app while the graph loads", async () => {
  const graph = graphFile()
  render(["guide"])
  const { url, settle } = entry()
  startTrigger(NAME, url, "/docs/", null, [{ url: graph }], null, graph)
  load()
  for (const idle of idles) idle.run()
  fire("pointerover", anchor("/docs/guide"))
  await finish(settle, startOf())
  await until(() => appended.length >= 5)
  expect(appended.length).toBe(5)
})
