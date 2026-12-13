import { afterEach, beforeEach, expect, test } from "bun:test"
import type { ClientContext } from "hamur/adapter"
import { preloadUpdateHandler, update, updateHandlerChunks } from "./client.ts"

class FakeDocument extends EventTarget {
  listening = 0
  override addEventListener(...args: Parameters<EventTarget["addEventListener"]>): void {
    if (args[0] === "qerror") this.listening++
    super.addEventListener(...args)
  }
  override removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>): void {
    if (args[0] === "qerror") this.listening--
    super.removeEventListener(...args)
  }
}

const original = Object.getOwnPropertyDescriptor(globalThis, "document")
let doc: FakeDocument

beforeEach(() => {
  doc = new FakeDocument()
  Object.defineProperty(globalThis, "document", { value: doc, configurable: true, writable: true })
})

afterEach(() => {
  if (original) Object.defineProperty(globalThis, "document", original)
  else delete (globalThis as { document?: unknown }).document
})

const ctx = { root: { contains: () => true, querySelectorAll: () => [] } } as unknown as ClientContext
const element = (attribute: string) => ({ hasAttribute: (name: string) => name === attribute }) as unknown as Element
const updateHandler = element("q-d:hamur--update")
const qerror = (detail: unknown) => doc.dispatchEvent(new CustomEvent("qerror", { detail }))
const handle = (run: (detail: { done(error?: unknown): void }) => void) =>
  doc.addEventListener("hamur-update", (event) => run((event as CustomEvent).detail))

test("update resolves when the handler calls done", async () => {
  handle(({ done }) => done())
  await update(ctx)
  expect(doc.listening).toBe(0)
})

test("update rejects with the error the handler passes to done", async () => {
  const failure = new Error("store write failed")
  handle(({ done }) => done(failure))
  await expect(update(ctx)).rejects.toBe(failure)
  expect(doc.listening).toBe(0)
})

test("update rejects with the loader's error when qwikloader cannot import the handler's chunk", async () => {
  const chunkError = new TypeError("Failed to fetch dynamically imported module: /_hamur/s_update.js")
  const pending = update(ctx)
  qerror({ importError: "async", error: chunkError, element: updateHandler, symbol: "s_update" })
  await expect(pending).rejects.toBe(chunkError)
  expect(doc.listening).toBe(0)
})

test("a qerror of another handler, or of a handler that threw, does not end the update", async () => {
  let done: ((error?: unknown) => void) | undefined
  handle((detail) => (done = detail.done))
  const pending = update(ctx)
  qerror({ importError: "async", error: new Error("other chunk"), element: element("q-d:hamur--navigation") })
  qerror({ error: new Error("handler threw"), element: updateHandler })
  expect(doc.listening).toBe(1)
  done!()
  await pending
  expect(doc.listening).toBe(0)
})

test("a qerror of a handler in another app's root does not end this app's update", async () => {
  const mine = element("q-d:hamur--update")
  const other = element("q-d:hamur--update")
  const own = {
    root: { contains: (candidate: unknown) => candidate === mine, querySelectorAll: () => [] },
  } as unknown as ClientContext
  const chunkError = new TypeError("Failed to fetch dynamically imported module: /_hamur/s_update.js")
  const pending = update(own)
  qerror({ importError: "async", error: new Error("other app"), element: other })
  expect(doc.listening).toBe(1)
  qerror({ importError: "async", error: chunkError, element: mine })
  await expect(pending).rejects.toBe(chunkError)
})

test("the update handler's chunks are each chunk of its QRLs, resolved against its container's q:base", () => {
  const container = { getAttribute: (name: string) => (name === "q:base" ? "/_hamur/" : null) }
  const handler = {
    closest: (selector: string) =>
      selector === "[q\\:container]:not([q\\:container=html]):not([q\\:container=text])" ? container : null,
    getAttribute: (name: string) =>
      name === "q-d:hamur--update" ? "a.js#s_run#118#update.js|#1|b.js#s_other#2#update.js,c.js" : null,
  }
  const selectors: string[] = []
  const root = {
    querySelectorAll: (selector: string) => (selectors.push(selector), [handler]),
  } as unknown as ParentNode
  expect(updateHandlerChunks(root, "https://example.test/guides/intro/")).toEqual([
    "https://example.test/_hamur/a.js",
    "https://example.test/_hamur/update.js",
    "https://example.test/_hamur/b.js",
    "https://example.test/_hamur/c.js",
  ])
  expect(selectors).toEqual(["[q-d\\:hamur--update]"])
})

test("a root with no update handler has no chunks to preload", () => {
  const root = { querySelectorAll: () => [] } as unknown as ParentNode
  expect(updateHandlerChunks(root, "https://example.test/")).toEqual([])
})

test("the update handler's links carry the crossorigin of the document's modulepreload links, the import map's integrity and the nonce", () => {
  const container = { getAttribute: (name: string) => (name === "q:base" ? "/_hamur/" : null) }
  const handler = {
    closest: () => container,
    getAttribute: (name: string) => (name === "q-d:hamur--update" ? "a.js#s_run#118#update.js" : null),
  }
  const root = { querySelectorAll: () => [handler] } as unknown as ParentNode
  const added: Array<Record<string, string>> = []
  const element = () => {
    const attrs: Record<string, string> = {}
    return {
      attrs,
      set rel(value: string) {
        attrs.rel = value
      },
      set href(value: string) {
        attrs.href = value
      },
      set integrity(value: string) {
        attrs.integrity = value
      },
      set nonce(value: string) {
        attrs.nonce = value
      },
      setAttribute: (name: string, value: string) => void (attrs[name] = value),
    }
  }
  const map = { textContent: JSON.stringify({ imports: {}, integrity: { "/_hamur/update.js": "sha384-dQ==" } }) }
  const linkedA = {
    href: "https://example.test/_hamur/a.js",
    hasAttribute: (name: string) => name === "crossorigin",
    getAttribute: (name: string) => (name === "crossorigin" ? "use-credentials" : null),
  }
  const doc = {
    baseURI: "https://example.test/guides/intro/",
    querySelectorAll: (selector: string) =>
      selector === 'link[rel="modulepreload"]' ? [linkedA] : selector === 'script[type="importmap"]' ? [map] : [],
    querySelector: (selector: string) => (selector === 'meta[property="csp-nonce"]' ? { nonce: "n0" } : null),
    createElement: element,
    head: { append: (link: ReturnType<typeof element>) => void added.push(link.attrs) },
  } as unknown as Document
  preloadUpdateHandler(root, doc)
  expect(added).toEqual([
    {
      rel: "modulepreload",
      href: "https://example.test/_hamur/update.js",
      crossorigin: "use-credentials",
      integrity: "sha384-dQ==",
      nonce: "n0",
    },
  ])
})
