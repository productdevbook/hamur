import { afterEach, beforeEach, describe, expect, jest, spyOn, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRouteAnnouncer } from "../app/announcer.ts"
import { setIslandPageConfig, type IslandPageConfig } from "../app/island-page.ts"
import { stringify } from "../shared/serialize.ts"
import { islandContext } from "./island-app.ts"
import { adoptIslandChunks, hydrateElement, type SharedIslandContext } from "./islands.ts"
import startSwaps, {
  executesScript,
  fetchDocument,
  followingSheet,
  hashEntry,
  keepAnnouncer,
  persistedOf,
  regionPlan,
  restoreReturned,
  regionsOf,
  sameBuild,
  stylesheetKey,
  orderSheets,
  swapHost,
  swapSubmit,
  swapTarget,
  SWAP_STATE,
} from "./swap.ts"
import { createHeldDocuments, watchSwapLinks } from "./swap-prefetch.ts"

interface Fake {
  attributes: Record<string, string>
  parent?: Fake
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  closest(selector: string): Fake | null
  parentElement: { closest(selector: string): Fake | null } | null
}

/** An element whose `closest` matches `[attribute]` and tag selectors against itself and its parents. */
function fake(tag: string, attributes: Record<string, string> = {}, parent?: Fake): Fake {
  const matches = (element: Fake & { tag?: string }, selector: string) =>
    selector.split(",").some((part) => {
      const one = part.trim()
      const attribute = /\[([^\]=]+)\]$/.exec(one)
      const name = attribute ? one.slice(0, attribute.index) : one
      return (!name || name === element.tag) && (!attribute || attribute[1]! in element.attributes)
    })
  const element: Fake & { tag: string } = {
    tag,
    attributes,
    parent,
    getAttribute: (name) => attributes[name] ?? null,
    hasAttribute: (name) => name in attributes,
    closest(selector) {
      for (let at: Fake | undefined = element; at; at = at.parent)
        if (matches(at as Fake & { tag: string }, selector)) return at
      return null
    },
    get parentElement() {
      return parent ?? null
    },
  }
  return element
}

test("a document reloaded for /b and gone back to /a before the swap module loaded reloads once", () => {
  const { location, sessionStorage } = globalThis
  const session = new Map<string, string>()
  let reloads = 0
  const entries = spyOn(performance, "getEntriesByType").mockImplementation(
    () => [{ type: "reload" }] as unknown as PerformanceEntryList,
  )
  Object.assign(globalThis, {
    location: { href: "http://localhost/a", reload: () => void reloads++ },
    sessionStorage: {
      getItem: (key: string) => session.get(key) ?? null,
      setItem: (key: string, value: string) => void session.set(key, value),
    },
  })
  try {
    startSwaps({ marked: new WeakSet(), baseURL: "/", path: "/b?", adopt() {} })
    expect(reloads).toBe(1)
  } finally {
    Object.assign(globalThis, { location, sessionStorage })
    entries.mockRestore()
  }
})

const click = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }
const current = new URL("https://example.test/docs/a?x=1")

test("a link inside a data-hamur-swap element the server wrote swaps; one an island wrote does not", () => {
  const nav = fake("nav", { "data-hamur-swap": "" })
  const link = fake("a", { href: "/docs/b#top" }, nav)
  expect(swapTarget(click, link, current, "/", new Set([nav]))?.href).toBe("https://example.test/docs/b#top")
  expect(swapTarget(click, link, current, "/", new Set())).toBeUndefined()
  expect(swapTarget(click, fake("a", { href: "/docs/b" }), current, "/", new Set([nav]))).toBeUndefined()
})

test("the clicks the browser keeps: modifiers, another button, target, download, reload, external, another origin, outside the base, a hash on the page, swap off", () => {
  const nav = fake("nav", { "data-hamur-swap": "" })
  const marked = new Set([nav])
  const at = (attributes: Record<string, string>, parent: Fake = nav) =>
    swapTarget(click, fake("a", attributes, parent), current, "/docs/", marked)
  expect(
    swapTarget({ ...click, metaKey: true }, fake("a", { href: "/docs/b" }, nav), current, "/", marked),
  ).toBeUndefined()
  expect(swapTarget({ ...click, button: 1 }, fake("a", { href: "/docs/b" }, nav), current, "/", marked)).toBeUndefined()
  expect(
    swapTarget({ ...click, defaultPrevented: true }, fake("a", { href: "/docs/b" }, nav), current, "/", marked),
  ).toBeUndefined()
  expect(at({ href: "/docs/b", target: "_blank" })).toBeUndefined()
  expect(at({ href: "/docs/b", target: "_self" })?.pathname).toBe("/docs/b")
  expect(at({ href: "/docs/b", download: "" })).toBeUndefined()
  expect(at({ href: "/docs/b", "data-hamur-reload": "" })).toBeUndefined()
  expect(at({ href: "/docs/b", rel: "noopener External" })).toBeUndefined()
  expect(at({ href: "https://other.test/docs/b" })).toBeUndefined()
  expect(at({ href: "mailto:a@example.test" })).toBeUndefined()
  expect(at({ href: "/blog" })).toBeUndefined()
  expect(at({ href: "#part" })).toBeUndefined()
  expect(at({ href: "#" })).toBeUndefined()
  expect(at({ href: "?x=2#part" })?.search).toBe("?x=2")
  expect(at({ href: "" })).toBeUndefined()
  const off = fake("div", { "data-hamur-swap": "false" }, nav)
  expect(swapTarget(click, fake("a", { href: "/docs/b" }, off), current, "/", new Set([nav, off]))).toBeUndefined()
})

describe("a submission", () => {
  const section = fake("section", { "data-hamur-swap": "" })
  const off = fake("div", { "data-hamur-swap": "false" }, section)
  const marked = new Set([section, off])
  const submit = (
    attributes: Record<string, string>,
    {
      button,
      parent = section,
      prevented = false,
    }: { button?: Record<string, string>; parent?: Fake; prevented?: boolean } = {},
  ) => {
    const form = fake("form", attributes, parent)
    const submitter = button ? fake("button", button, form) : null
    return swapSubmit({ defaultPrevented: prevented }, form, submitter, current, "/docs/", marked)
  }

  test("of a GET form inside data-hamur-swap swaps to its action, or the button's, or the page on screen", () => {
    expect(submit({ action: "/docs/search" })).toEqual({ action: "https://example.test/docs/search", replace: false })
    expect(submit({})?.action).toBe("https://example.test/docs/a?x=1")
    expect(submit({ action: "/docs/search" }, { button: { formaction: "/docs/find" } })?.action).toBe(
      "https://example.test/docs/find",
    )
    expect(submit({ action: "/docs/search", "data-hamur-swap": "", "data-hamur-replace": "" })).toBeUndefined()
    expect(submit({ action: "/docs/search", "data-hamur-replace": "" })?.replace).toBe(true)
  })

  test("the browser keeps a POST form, another target or origin, a reload, a prevented one and one with swap off", () => {
    const action = "/docs/search"
    expect(submit({ action, method: "post" })).toBeUndefined()
    expect(submit({ action }, { button: { formmethod: "post" } })).toBeUndefined()
    expect(submit({ action, target: "_blank" })).toBeUndefined()
    expect(submit({ action }, { button: { formtarget: "_blank" } })).toBeUndefined()
    expect(submit({ action, "data-hamur-reload": "" })).toBeUndefined()
    expect(submit({ action }, { button: { "data-hamur-reload": "" } })).toBeUndefined()
    expect(submit({ action: "https://other.test/docs/search" })).toBeUndefined()
    expect(submit({ action: "/blog" })).toBeUndefined()
    expect(submit({ action }, { prevented: true })).toBeUndefined()
    expect(submit({ action }, { parent: off })).toBeUndefined()
    expect(submit({ action }, { parent: fake("main") })).toBeUndefined()
  })
})

test("regions are the outermost partials outside islands that the server wrote, and a name two claim is none", () => {
  const island = fake("hamur-island", { uid: "i0" })
  const main = fake("hamur-partial", { name: "main" })
  const side = fake("hamur-partial", { name: "side" })
  const inner = fake("hamur-partial", { name: "inner" }, main)
  const inIsland = fake("hamur-partial", { name: "side" }, island)
  const written = fake("hamur-partial", { name: "late" })
  const trusted = new Set([main, side, inner, inIsland])
  expect([...regionsOf([main, side, inner, inIsland, written], (element) => trusted.has(element)).keys()]).toEqual([
    "main",
    "side",
  ])
  const forged = fake("hamur-partial", { name: "main" })
  expect([...regionsOf([main, side, forged], (element) => trusted.has(element)).keys()]).toEqual(["side"])
})

test("regions are replaced alone only when both documents have the same names", () => {
  const map = (...names: string[]) => new Map(names.map((name) => [name, {}]))
  expect(regionPlan(map("main", "side"), map("side", "main"))).toEqual(["main", "side"])
  expect(regionPlan(map("main"), map("main", "side"))).toBeUndefined()
  expect(regionPlan(map("main", "side"), map("main"))).toBeUndefined()
  expect(regionPlan(map(), map())).toBeUndefined()
})

test("persisted islands are the outermost ones whose id is the page's only, and that the server wrote", () => {
  const player = fake("hamur-island", { persist: "player" })
  const inside = fake("hamur-island", { persist: "inner" }, player)
  const plain = fake("hamur-island", {})
  const a = fake("hamur-island", { persist: "twice" })
  const b = fake("hamur-island", { persist: "twice" })
  const written = fake("hamur-island", { persist: "late" })
  const trusted = new Set([player, inside, plain, a, b])
  expect([...persistedOf([player, inside, plain, a, b, written], (element) => trusted.has(element)).keys()]).toEqual([
    "player",
  ])
})

test("a stylesheet is the same across documents by its resolved href and media, or its media and text", () => {
  const link = (href: string, media?: string) => ({
    localName: "link",
    textContent: "",
    getAttribute: (name: string) => (name === "href" ? href : name === "media" ? (media ?? null) : null),
  })
  expect(stylesheetKey(link("/_hamur/a.css"), "https://example.test/x/y")).toBe(
    stylesheetKey(link("https://example.test/_hamur/a.css"), "https://example.test/"),
  )
  expect(stylesheetKey(link("a.css"), "https://example.test/x/")).not.toBe(
    stylesheetKey(link("a.css"), "https://example.test/"),
  )
  expect(stylesheetKey(link("/a.css", "print"), "https://example.test/")).not.toBe(
    stylesheetKey(link("/a.css"), "https://example.test/"),
  )
  const style = (text: string) => ({ localName: "style", textContent: text, getAttribute: () => null })
  expect(stylesheetKey(style("p{}"), "https://example.test/")).toBe(stylesheetKey(style("p{}"), "https://other.test/"))
  expect(stylesheetKey(style("p{}"), "https://example.test/")).not.toBe(
    stylesheetKey(style("a{}"), "https://example.test/"),
  )
})

test("a missing stylesheet goes in front of the first later one of the next page that is there, else last", () => {
  const present = new Map([
    ["global", 0],
    ["component", 1],
    ["old-page", 2],
  ])
  const order = ["global", "layout", "component", "page"]
  expect(followingSheet(order, 1, present)).toBe(1)
  expect(followingSheet(order, 3, present)).toBeUndefined()
  expect(followingSheet(["first", "gone", "global"], 0, present)).toBe(0)
})

/** A parsed document with an import map and a payload, enough for `sameBuild`. */
function page(
  map: string | undefined,
  payload: unknown,
  scripts: Array<string | null> = [],
  pageScripts: { head?: string[]; body?: string[] } = {},
): Document {
  const pageScript = (src: string) => {
    const attributes: Record<string, string> = { type: "module", src, "data-hamur-script": "", "data-hamur-head": "" }
    return {
      localName: "script",
      baseURI: "https://example.test/docs/a",
      getAttribute: (name: string) => attributes[name] ?? null,
    }
  }
  const head = (pageScripts.head ?? []).map(pageScript)
  const body = (pageScripts.body ?? []).map(pageScript)
  return {
    head: { children: head },
    body: { children: body },
    querySelectorAll: (selector: string) =>
      selector === "script"
        ? [
            ...scripts.map((type) => ({ getAttribute: (name: string) => (name === "type" ? type : null) })),
            ...head,
            ...body,
          ]
        : [],
    querySelector: (selector: string) =>
      selector.includes("importmap") && map !== undefined ? { textContent: map } : null,
    getElementById: (id: string) =>
      id === "__hamur_payload" && payload !== undefined ? { textContent: stringify(payload, "payload") } : null,
  } as unknown as Document
}

test("only an island page of the same build or a page with no script swaps in; a fully hydrated page loads", () => {
  const map = '{"imports":{"#hamur-chunk/islands/A":"/_hamur/a.js"}}'
  const here = page(map, { islands: true })
  expect(sameBuild(here, page(map, { route: {}, islands: true }), "/_hamur/")).toBe(true)
  expect(sameBuild(here, page('{"imports":{}}', { islands: true }), "/_hamur/")).toBe(false)
  expect(sameBuild(here, page(map, { route: {}, data: {} }), "/_hamur/")).toBe(false)
  expect(sameBuild(here, page(undefined, undefined), "/_hamur/")).toBe(true)
  expect(sameBuild(here, page(map, undefined), "/_hamur/")).toBe(false)
  expect(sameBuild(here, page(undefined, undefined, ["application/ld+json", "speculationrules"]), "/_hamur/")).toBe(
    true,
  )
  expect(sameBuild(here, page(undefined, undefined, [null]), "/_hamur/")).toBe(false)
  expect(sameBuild(here, page(undefined, undefined, ["module"]), "/_hamur/")).toBe(false)
})

describe("page scripts of the next page", () => {
  const holder = globalThis as { location?: unknown }
  const original = holder.location
  beforeEach(() => {
    holder.location = { href: "https://example.test/docs/a" }
  })
  afterEach(() => {
    holder.location = original
  })
  const map = '{"imports":{}}'
  const here = page(map, { islands: true })
  const built = "/_hamur/copy-0123456789abcdef.js"

  test("a page whose only scripts are built files in its head swaps in; one in its markup makes it load", () => {
    expect(sameBuild(here, page(undefined, undefined, [], { head: [built, built] }), "/_hamur/")).toBe(true)
    expect(sameBuild(here, page(undefined, undefined, [null], { head: [built] }), "/_hamur/")).toBe(false)
    expect(sameBuild(here, page(undefined, undefined, [], { body: [built] }), "/_hamur/")).toBe(false)
    const cdn = "https://cdn.test/app/_hamur/"
    const onCDN = page(undefined, undefined, [], { head: [`${cdn}copy.js`] })
    expect(sameBuild(here, onCDN, cdn)).toBe(true)
    expect(sameBuild(here, onCDN, "/_hamur/")).toBe(false)
  })

  test("a page script that is not a file of this build makes the page load, an island page too", () => {
    for (const src of [
      "https://evil.test/x.js",
      "https://evil.test/_hamur/x.js",
      "//evil.test/_hamur/x.js",
      "https://example.test@evil.test/_hamur/x.js",
      "/uploads/x.js",
      "/_hamur-x/x.js",
      "/_hamur/../uploads/x.js",
      "/_hamur/%2e%2e/uploads/x.js",
      "/_hamur/..%2fuploads%2fx.js",
      "/_hamur/..%5cuploads%5cx.js",
      "/_hamur/uploads/x.js",
      "/_hamur/x.js?redirect=https://evil.test/x.js",
      "/_hamur/x.svg",
      "/_hamur/",
      "",
      "data:text/javascript,alert(1)",
      "blob:https://example.test/_hamur/x.js",
      "https://[",
    ]) {
      expect(sameBuild(here, page(undefined, undefined, [], { head: [built, src] }), "/_hamur/"), src).toBe(false)
      expect(sameBuild(here, page(map, { islands: true }, [], { head: [src] }), "/_hamur/"), src).toBe(false)
    }
  })

  test("without a directory of the build's own every page script makes the page load", () => {
    expect(sameBuild(here, page(undefined, undefined, [], { head: ["/copy.js"] }), undefined)).toBe(false)
  })
})

test("a script runs without a type, with a JavaScript MIME type or as a module, and not as data", () => {
  const scripts = (...types: Array<string | null>) => ({
    querySelectorAll: () => types.map((type) => ({ getAttribute: () => type })),
  })
  for (const type of [
    null,
    "",
    " Text/JavaScript ",
    "application/javascript",
    "module",
    "text/ecmascript",
    "application/x-javascript",
  ])
    expect(executesScript(scripts(type)), String(type)).toBe(true)
  for (const type of ["application/json", "importmap", "speculationrules", "text/template", "text/plain"])
    expect(executesScript(scripts(type)), type).toBe(false)
  expect(executesScript(scripts())).toBe(false)
})

test("a hash entry of the page on screen keeps the index stamped in it, else takes the next one and is stamped", () => {
  expect(hashEntry(null, 2)).toEqual({ index: 3, write: true })
  expect(hashEntry({ other: 1 }, 0)).toEqual({ index: 1, write: true })
  expect(hashEntry({ [SWAP_STATE]: { index: 1, key: "k" } }, 4)).toEqual({ index: 1, write: false })
})

test("a redirect, an error status, an answer that is not HTML or one from another origin is not swapped", async () => {
  const url = new URL("https://example.test/b")
  const answer =
    (init: { status?: number; type?: string; redirected?: boolean; url?: string; contentType?: string }) => async () =>
      ({
        status: init.status ?? 200,
        ok: (init.status ?? 200) < 300,
        type: init.type ?? "basic",
        redirected: init.redirected ?? false,
        url: init.url ?? url.href,
        headers: new Headers({ "content-type": init.contentType ?? "text/html; charset=utf-8" }),
        text: async () => "",
      }) as unknown as Response
  const signal = new AbortController().signal
  expect(await fetchDocument(url, signal, answer({ type: "opaqueredirect", status: 0 }))).toBeUndefined()
  expect(await fetchDocument(url, signal, answer({ redirected: true }))).toBeUndefined()
  expect(await fetchDocument(url, signal, answer({ status: 404 }))).toBeUndefined()
  expect(await fetchDocument(url, signal, answer({ contentType: "application/json" }))).toBeUndefined()
  expect(await fetchDocument(url, signal, answer({ url: "https://other.test/b" }))).toBeUndefined()
  const asked: RequestInit[] = []
  await fetchDocument(url, signal, async (_input, init) => (asked.push(init), answer({ status: 500 })()))
  expect(asked[0]).toMatchObject({ redirect: "manual", signal, headers: { accept: "text/html" } })
})

test("each swap replaces the island chunk table with the incoming page's, so its islands import the files it names and a left page's URL is not used", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-swap-table-"))
  try {
    const left = join(dir, "left.js")
    const next = join(dir, "next.js")
    await writeFile(left, `export default "left island";\n`)
    await writeFile(next, `export default "next island";\n`)
    const second = islandContext(stringify({ islands: true }, "payload"), {})
    adoptIslandChunks(stringify({ islands: true, chunks: { "#hamur-chunk/islands/Left": left } }, "payload"))
    adoptIslandChunks(stringify({ islands: true, chunks: { "#hamur-chunk/islands/Next": next } }, "payload"))
    const hydrated: unknown[] = []
    const island = (component: string) =>
      ({
        isConnected: true,
        childNodes: [],
        getAttribute: (name: string) => (name === "component" ? component : null),
        querySelectorAll: () => [],
      }) as unknown as Element
    const entry = {
      hydrateIsland: (_el: Element, component: unknown) => void hydrated.push(component),
      mountIsland: () => {},
      unmountIsland: () => {},
    }
    await hydrateElement(island("#hamur-chunk/islands/Next"), entry, second)
    expect(hydrated).toEqual(["next island"])
    await expect(hydrateElement(island("#hamur-chunk/islands/Left"), entry, second)).rejects.toThrow()
    expect(hydrated).toEqual(["next island"])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

describe("restoring the position a back or reload returns to", () => {
  const fakeView = (limit: number, start = { x: 0, y: 0 }) => {
    const loads: Array<() => void> = []
    const view = {
      scrollX: start.x,
      scrollY: start.y,
      moves: [] as Array<[number, number, unknown]>,
      scrollTo(options: ScrollToOptions) {
        view.moves.push([options.left!, options.top!, options.behavior])
        view.scrollX = options.left!
        view.scrollY = Math.min(options.top!, limit)
      },
      addEventListener(_type: string, listener: () => void) {
        loads.push(listener)
      },
    }
    return { view: view as unknown as Window & typeof view, load: () => loads.forEach((listener) => listener()) }
  }

  test("a window nobody scrolled goes to the position, instantly", () => {
    const { view } = fakeView(1000)
    restoreReturned({ x: 0, y: 30 }, view)
    expect(view.moves).toEqual([[0, 30, "instant"]])
  })

  test("a window the visitor or the browser already moved stays where it is", () => {
    const { view } = fakeView(1000, { x: 0, y: 12 })
    restoreReturned({ x: 0, y: 30 }, view)
    expect(view.moves).toEqual([])
  })

  test("a page too short for the position is scrolled again at load, unless the window moved meanwhile", () => {
    const short = fakeView(5)
    restoreReturned({ x: 0, y: 30 }, short.view)
    expect(short.view.scrollY).toBe(5)
    Object.assign(short.view, { scrollY: 5 })
    short.load()
    expect(short.view.moves).toHaveLength(2)

    const touched = fakeView(5)
    restoreReturned({ x: 0, y: 30 }, touched.view)
    Object.assign(touched.view, { scrollY: 2 })
    touched.load()
    expect(touched.view.moves).toHaveLength(1)
  })
})

describe("the held answer of a prefetched link", () => {
  const at = (path: string) => new URL(path, "http://localhost/")
  const held = (load: (url: URL) => Promise<string | undefined>, fits: (document: string) => boolean = () => true) => {
    const loads: string[] = []
    let time = 0
    const documents = createHeldDocuments(
      (url) => {
        loads.push(url.pathname + url.search)
        return load(url)
      },
      fits,
      { now: () => time },
    )
    return { documents, loads, pass: (ms: number) => void (time += ms) }
  }

  test("is one per URL, the hash aside, and serves one swap", async () => {
    const { documents, loads } = held(async (url) => url.pathname)
    documents.hold(at("/b"))
    documents.hold(at("/b#part"))
    documents.hold(at("/b?x=1"))
    expect(loads).toEqual(["/b", "/b?x=1"])
    expect(await documents.take(at("/b#other"))!.document).toBe("/b")
    expect(documents.take(at("/b"))).toBeUndefined()
    documents.hold(at("/b"))
    expect(loads).toEqual(["/b", "/b?x=1", "/b"])
  })

  test("lives for 30 seconds", () => {
    const { documents, loads, pass } = held(async () => "b")
    documents.hold(at("/b"))
    pass(29_999)
    documents.hold(at("/b"))
    expect(loads).toHaveLength(1)
    pass(1)
    expect(documents.take(at("/b"))).toBeUndefined()
  })

  test("is not kept when the request failed, no document came or no swap can show it", async () => {
    const answers: Record<string, () => Promise<string | undefined>> = {
      "/failed": () => Promise.reject(new Error("offline")),
      "/redirect": async () => undefined,
      "/other-build": async () => "other",
      "/fits": async () => "this",
    }
    const { documents } = held(
      (url) => answers[url.pathname]!(),
      (document) => document === "this",
    )
    for (const path of Object.keys(answers)) documents.hold(at(path))
    await Bun.sleep(0)
    expect(Object.keys(answers).filter((path) => documents.take(at(path)))).toEqual(["/fits"])
  })
})

describe("the triggers of a prefetch", () => {
  const saved = ["document", "HTMLAnchorElement", "navigator"].map(
    (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
  )
  class Anchor {
    isConnected = true
    constructor(readonly attributes: Record<string, string>) {}
    getAttribute(name: string) {
      return this.attributes[name] ?? null
    }
    closest(selector: string) {
      return selector.slice(1, -1) in this.attributes ? this : null
    }
    contains() {
      return false
    }
  }
  const listeners = new Map<string, (event: unknown) => void>()
  const held: string[] = []
  const fire = (type: string, anchor: Anchor) => listeners.get(type)!({ composedPath: () => [anchor] })
  const define = (name: string, value: unknown) =>
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  const tap = typeof PointerEvent === "function" ? "pointerdown" : "touchstart"

  beforeEach(() => {
    listeners.clear()
    held.length = 0
    define("HTMLAnchorElement", Anchor)
    define("document", {
      addEventListener: (type: string, listener: (event: unknown) => void) => void listeners.set(type, listener),
    })
    define("navigator", {})
    jest.useFakeTimers()
    watchSwapLinks(
      (anchor) => new URL(anchor.getAttribute("href")!, "http://localhost/"),
      (url) => void held.push(url.pathname),
    )
  })
  afterEach(() => {
    jest.useRealTimers()
    for (const [name, descriptor] of saved)
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete (globalThis as Record<string, unknown>)[name]
  })

  test("a hover prefetches after its delay unless the pointer left, and the press that follows asks for nothing more", () => {
    const link = new Anchor({ href: "/b", "data-hamur-prefetch": "hover tap", "data-hamur-prefetch-delay": "100" })
    fire("mouseover", link)
    jest.advanceTimersByTime(99)
    fire("mouseout", link)
    jest.advanceTimersByTime(100)
    expect(held).toEqual([])
    fire("mouseover", link)
    jest.advanceTimersByTime(100)
    expect(held).toEqual(["/b"])
    fire(tap, link)
    fire("mousedown", link)
    fire("focusin", link)
    jest.advanceTimersByTime(100)
    expect(held).toEqual(["/b"])
  })

  test("visible, render, none and a link without the attribute fetch nothing", () => {
    for (const mode of ["visible", "render", "none", undefined]) {
      const link = new Anchor({ href: "/b", ...(mode === undefined ? {} : { "data-hamur-prefetch": mode }) })
      fire("mouseover", link)
      fire(tap, link)
    }
    jest.advanceTimersByTime(1000)
    expect(held).toEqual([])
  })

  test("the data saver holds a hover back, not a tap", () => {
    define("navigator", { connection: { saveData: true } })
    const link = new Anchor({ href: "/b", "data-hamur-prefetch": "" })
    fire("mouseover", link)
    expect(held).toEqual([])
    fire(tap, link)
    expect(held).toEqual(["/b"])
  })
})

describe("the announcement of a swap", () => {
  class Region {
    id = ""
    style = { cssText: "" }
    textContent = ""
    attributes = new Map<string, string>()
    get isConnected() {
      return regions.includes(this)
    }
    setAttribute(name: string, value: string) {
      this.attributes.set(name, value)
    }
    removeAttribute(name: string) {
      this.attributes.delete(name)
    }
    remove() {
      regions.splice(regions.indexOf(this), 1)
    }
  }
  const regions: Region[] = []
  const saved = Object.getOwnPropertyDescriptor(globalThis, "document")
  beforeEach(() => {
    regions.length = 0
    Object.defineProperty(globalThis, "document", {
      value: {
        body: { append: (region: Region) => void regions.push(region) },
        createElement: () => new Region(),
        getElementById: (id: string) => regions.find((region) => region.id === id) ?? null,
      },
      configurable: true,
      writable: true,
    })
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
    setIslandPageConfig({})
    if (saved) Object.defineProperty(globalThis, "document", saved)
    else delete (globalThis as { document?: unknown }).document
  })

  const hostOf = (config: IslandPageConfig, app: () => SharedIslandContext | undefined = () => undefined) => {
    setIslandPageConfig(config)
    return swapHost({
      marked: new WeakSet(),
      baseURL: "/",
      builtBaseURL: "/",
      pluginWait: 0,
      adopt: () => ({}),
      app,
      settle: (next) => next,
      plugins: [],
      loadIslandApp: () => Promise.reject(new Error("not asked for")),
      hold() {},
      entryOf: () => undefined,
      fail() {},
    })
  }
  const settled = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve()
    jest.advanceTimersByTime(50)
  }

  test("without an islands' app the route announcer's region says the text, and no app is made for it", async () => {
    hostOf({}).announce!()!(() => "Page B")
    await settled()
    expect(regions.map(({ id, textContent }) => [id, textContent])).toEqual([["__hamur_announcer", "Page B"]])
    expect(regions[0]!.attributes.get("aria-live")).toBe("polite")
  })

  test("the islands' app made later takes the region over, and a set of an island during the swap replaces the text", async () => {
    let context: SharedIslandContext | undefined
    const host = hostOf({ routeAnnouncer: { politeness: "assertive" } }, () => context)
    host.announce!()!(() => "Page B")
    await settled()
    context = islandContext(null, {})
    const announce = host.announce!()!
    await settled()
    createRouteAnnouncer(context.app).set("3 results")
    announce(() => "Page C")
    await settled()
    expect(regions.map(({ textContent }) => textContent)).toEqual(["3 results"])
    expect(regions[0]!.attributes.get("aria-live")).toBe("assertive")
  })

  test("a region whose body a swap replaced goes into the new body, empty, before its next text", () => {
    const store = createRouteAnnouncer(islandContext(null, {}).app)
    store.set("Old")
    jest.advanceTimersByTime(50)
    const region = regions[0]!
    regions.length = 0
    keepAnnouncer(region as unknown as Element)
    expect([regions, region.textContent]).toEqual([[region], ""])
    store.set("New")
    expect(region.textContent).toBe("")
    jest.advanceTimersByTime(50)
    expect([regions.length, region.textContent]).toEqual([1, "New"])
  })

  test("a region in a kept body, or one the new body brings, stays the only one", () => {
    createRouteAnnouncer(islandContext(null, {}).app).set("Old")
    const region = regions[0]!
    region.textContent = "Old"
    keepAnnouncer(region as unknown as Element)
    expect([regions.length, region.textContent]).toEqual([1, "Old"])
    const brought = new Region()
    brought.id = region.id
    regions.splice(0, 1, brought)
    keepAnnouncer(region as unknown as Element)
    expect(regions).toEqual([brought])
  })

  test("app.routeAnnouncer: false announces nothing", () => {
    expect(hostOf({ routeAnnouncer: false }).announce!()).toBeUndefined()
  })
})

test("kept stylesheets take the order of the next page, moving only those that are out of order", () => {
  interface Sheet {
    name: string
    compareDocumentPosition(other: Sheet): number
    before(sheet: Sheet): void
  }
  const head: Sheet[] = []
  const moved: string[] = []
  const make = (name: string): Sheet => ({
    name,
    compareDocumentPosition(other) {
      return head.indexOf(other) < head.indexOf(this) ? 2 : 4
    },
    before(sheet) {
      moved.push(sheet.name)
      head.splice(head.indexOf(sheet), 1)
      head.splice(head.indexOf(this), 0, sheet)
    },
  })
  const [a, b, c] = [make("a"), make("b"), make("c")]
  head.push(c, b, a)
  orderSheets([a, c, b])
  expect(head.map(({ name }) => name)).toEqual(["a", "c", "b"])
  expect(moved).toEqual(["a"])
})
