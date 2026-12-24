import { afterEach, expect, test } from "bun:test"
import { setChunkTable, type WaitingChunks } from "./chunk-table.ts"
import { preloadWaiting } from "./waiting-chunks.ts"

const saved = Object.getOwnPropertyDescriptor(globalThis, "document")

afterEach(() => {
  if (saved) Object.defineProperty(globalThis, "document", saved)
  else delete (globalThis as Record<string, unknown>).document
  setChunkTable(undefined)
})

type Link = Record<string, string | undefined>

/** A document whose import map names `react`, `dom` and `store`, with a link of the document's own for each of `linked`. */
function page(linked: string[] = [], nonce?: string): Link[] {
  const added: Link[] = []
  const link = (href?: string) => {
    const attributes: Link = href === undefined ? {} : { rel: "modulepreload", href }
    return Object.assign(attributes, {
      getAttribute: (name: string) => attributes[name] ?? null,
      setAttribute: (name: string, value: string) => void (attributes[name] = value),
    })
  }
  const links = linked.map(link)
  const map = {
    imports: Object.fromEntries(["react", "dom", "store"].map((key) => [`#hamur-chunk/${key}`, `/_hamur/${key}.js`])),
    integrity: { "/_hamur/dom.js": "sha384-dom" },
  }
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelector: () => (nonce ? { nonce } : null),
      querySelectorAll: (selector: string) =>
        selector.startsWith("script") ? [{ textContent: JSON.stringify(map) }] : [...links, ...added],
      createElement: () => link(),
      head: { append: (element: Link) => void added.push(element) },
    },
  })
  return added
}

const waiting: WaitingChunks = {
  keys: ["dom", "react", "store"],
  of: { "island-libraries/react": [0, 1], "islands/react/Cart": [1, 2] },
  loads: { "islands/react/Cart": ["islands/react/Cart"] },
}

test("each waiting chunk's imports are linked at once, a file two of them import once", () => {
  const added = page()
  setChunkTable(undefined, waiting)
  expect(added).toHaveLength(0)
  expect(preloadWaiting("#hamur-chunk/islands/react/Cart")).toEqual(["islands/react/Cart"])
  expect(preloadWaiting("#hamur-chunk/island-libraries/react")).toEqual([])
  expect(added.map(({ rel, href }) => [rel, href])).toEqual([
    ["modulepreload", "/_hamur/react.js"],
    ["modulepreload", "/_hamur/store.js"],
    ["modulepreload", "/_hamur/dom.js"],
  ])
  preloadWaiting("#hamur-chunk/islands/react/Cart")
  expect(added).toHaveLength(3)
})

test("a file the import map does not name is linked by the URL the page gives", () => {
  const added = page()
  setChunkTable(undefined, { keys: ["dom", "/_hamur/small.js"], of: { "islands/react/Cart": [0, 1] } })
  preloadWaiting("#hamur-chunk/islands/react/Cart")
  expect(added.map(({ href }) => href)).toEqual(["/_hamur/dom.js", "/_hamur/small.js"])
})

test("a link has the nonce, the integrity and the crossorigin of the document's own", () => {
  const added = page([], "abc")
  setChunkTable(undefined, { ...waiting, crossOrigin: "anonymous" })
  preloadWaiting("#hamur-chunk/island-libraries/react")
  expect(added.map(({ nonce, integrity, crossorigin }) => ({ nonce, integrity, crossorigin }))).toEqual([
    { nonce: "abc", integrity: "sha384-dom", crossorigin: "anonymous" },
    { nonce: "abc", integrity: undefined, crossorigin: "anonymous" },
  ])
})

test("a file the document links, a chunk the page does not wait for and a page without the list add nothing", () => {
  const added = page(["/_hamur/react.js", "/_hamur/dom.js"])
  setChunkTable(undefined, waiting)
  preloadWaiting("#hamur-chunk/island-libraries/react")
  expect(preloadWaiting("#hamur-chunk/islands/react/Other")).toEqual([])
  expect(preloadWaiting("#hamur-chunk/constructor")).toEqual([])
  setChunkTable({})
  expect(preloadWaiting("#hamur-chunk/islands/react/Cart")).toEqual([])
  expect(added).toHaveLength(0)
})
