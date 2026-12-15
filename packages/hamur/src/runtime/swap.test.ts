import { expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { stringify } from "../shared/serialize.ts"
import { islandContext } from "./island-app.ts"
import { adoptIslandChunks, hydrateElement } from "./islands.ts"
import {
  executesScript,
  fetchDocument,
  hashEntry,
  persistedOf,
  regionPlan,
  regionsOf,
  sameBuild,
  stylesheetKey,
  swapTarget,
  SWAP_STATE,
} from "./swap.ts"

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

/** A parsed document with an import map and a payload, enough for `sameBuild`. */
function page(
  map: string | undefined,
  payload: unknown,
  scripts: Array<string | null> = [],
  pageScripts: { head?: number; body?: number } = {},
): Document {
  const pageScript = () => ({
    id: "",
    localName: "script",
    getAttribute: (name: string) => (name === "type" ? "module" : name === "data-hamur-script" ? "" : null),
    hasAttribute: (name: string) => name === "data-hamur-script",
  })
  const head = Array.from({ length: pageScripts.head ?? 0 }, pageScript)
  const body = Array.from({ length: pageScripts.body ?? 0 }, pageScript)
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
  expect(sameBuild(here, page(map, { route: {}, islands: true }))).toBe(true)
  expect(sameBuild(here, page('{"imports":{}}', { islands: true }))).toBe(false)
  expect(sameBuild(here, page(map, { route: {}, data: {} }))).toBe(false)
  expect(sameBuild(here, page(undefined, undefined))).toBe(true)
  expect(sameBuild(here, page(map, undefined))).toBe(false)
  expect(sameBuild(here, page(undefined, undefined, ["application/ld+json", "speculationrules"]))).toBe(true)
  expect(sameBuild(here, page(undefined, undefined, [null]))).toBe(false)
  expect(sameBuild(here, page(undefined, undefined, ["module"]))).toBe(false)
})

test("a page whose only scripts are page scripts in its head swaps in; one in its markup makes it load", () => {
  const here = page('{"imports":{}}', { islands: true })
  expect(sameBuild(here, page(undefined, undefined, [], { head: 2 }))).toBe(true)
  expect(sameBuild(here, page(undefined, undefined, [null], { head: 1 }))).toBe(false)
  expect(sameBuild(here, page(undefined, undefined, [], { body: 1 }))).toBe(false)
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
  expect(hashEntry({ [SWAP_STATE]: { index: 1, x: 0, y: 40 } }, 4)).toEqual({ index: 1, write: false })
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
