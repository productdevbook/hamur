import { afterEach, beforeEach, expect, spyOn, test, type Mock } from "bun:test"
import type { MdRoot } from "../markdown/ast.ts"
import { appGlobal } from "../shared/app-id.ts"
import type { AppContext } from "./app.ts"
import { documentComponents, documentFiles, loadDocument, type DocumentFiles } from "./document-components.ts"
import {
  documentBridge,
  documentReady,
  documentsSettled,
  renderedDocumentComponents,
  startDocument,
  type ChunkStyles,
} from "./document-names.ts"

const doc = (...names: string[]): MdRoot => ["root", {}, ...names.map((name): MdRoot[2] => [name, {}, "text"])]

/** A list whose files count their loads; a name in `fail` rejects while it is there. */
function list(names: string[], fail = new Set<string>(), error = () => new Error("offline")) {
  const loads: string[] = []
  const files: DocumentFiles = Object.fromEntries(
    names.map((name) => [
      name,
      async () => {
        loads.push(name)
        if (fail.has(name)) throw error()
        return { default: `file:${name}` }
      },
    ]),
  )
  return { files: documentFiles(files), loads, fail }
}

const browser = () => Object.assign(globalThis, { document: {} })

let warn: Mock<typeof console.warn>
let error: Mock<typeof console.error>
beforeEach(() => {
  warn = spyOn(console, "warn").mockImplementation(() => {})
  error = spyOn(console, "error").mockImplementation(() => {})
})
afterEach(() => {
  warn.mockRestore()
  error.mockRestore()
  Reflect.deleteProperty(globalThis, "document")
  Reflect.deleteProperty(globalThis, appGlobal("_documents"))
})

test("a component given by name wins and its file never loads; one given as undefined does not count", async () => {
  const { files, loads } = list(["alert", "badge"])
  const given = { alert: "given", badge: undefined } as Record<string, string | undefined> as Record<string, string>
  const first = documentComponents<string>(undefined, doc("alert", "badge"), files, given)
  expect(first.components).toEqual({ alert: "given" })
  await first.loading
  expect(loads).toEqual(["badge"])
  expect(documentComponents<string>(undefined, doc("alert", "badge"), files, given)).toEqual({
    components: { alert: "given", badge: "file:badge" },
  })
})

test("false looks up no file and says nothing", () => {
  const { files, loads } = list(["alert"])
  expect(documentComponents(undefined, doc("alert", "gone"), files, false)).toEqual({ components: {} })
  expect(loads).toEqual([])
  expect(warn).not.toHaveBeenCalled()
})

test("names are read from slots too, and only an own key of the list or of the components given is a component", async () => {
  const { files, loads } = list(["alert", "badge"])
  const nested: MdRoot = [
    "root",
    {},
    ["alert", {}, ["template", { slot: "title" }, ["badge", {}]]],
    ["constructor", {}],
  ]
  const { components, loading } = documentComponents(undefined, nested, files, {})
  expect(components).toEqual({})
  await loading
  expect(loads.toSorted()).toEqual(["alert", "badge"])
  expect(warn.mock.calls).toEqual([
    [
      '[markdown] no component for "constructor": add app/components/content/Constructor.<ext>, or pass it in components',
    ],
  ])
})

test("an unknown name is said once, and again once the list changed", () => {
  const { files } = list([])
  documentComponents(undefined, doc("note-box"), files, undefined)
  documentComponents(undefined, doc("note-box"), files, undefined)
  const message =
    '[markdown] no component for "note-box": add app/components/content/NoteBox.<ext>, or pass it in components'
  expect(warn.mock.calls).toEqual([[message]])
  documentComponents(undefined, doc("note-box"), list([]).files, undefined)
  expect(warn.mock.calls).toEqual([[message], [message]])
})

test("the same document gets the same promise until its files loaded, and each file loads once", async () => {
  const { files, loads } = list(["alert", "badge"])
  const first = documentComponents(undefined, doc("alert", "badge"), files, undefined)
  const again = documentComponents(undefined, doc("alert", "badge"), files, undefined)
  expect(again.loading).toBe(first.loading!)
  await Promise.all([first.loading, loadDocument(doc("badge"))])
  expect(loads.toSorted()).toEqual(["alert", "badge"])
  expect(documentComponents(undefined, doc("alert"), files, undefined).loading).toBeUndefined()
})

test("a document keeps its promise while some of its files are there", async () => {
  const alert = Promise.withResolvers<{ default: string }>()
  const card = Promise.withResolvers<{ default: string }>()
  const files = documentFiles({ alert: () => alert.promise, card: () => card.promise })
  const render = () => documentComponents<string>(undefined, doc("alert", "card"), files, undefined)
  const first = render()
  alert.resolve({ default: "alert" })
  await Bun.sleep(0)
  const between = render()
  expect(between.components).toEqual({ alert: "alert" })
  expect(between.loading).toBe(first.loading!)
  card.resolve({ default: "card" })
  await first.loading
  expect(render()).toEqual({ components: { alert: "alert", card: "card" } })
})

test("loadDocument loads what a document names, and nothing for a name without a file", async () => {
  const { loads, files } = list(["alert", "badge"])
  await loadDocument({ ast: doc("alert", "gone") })
  expect(loads).toEqual(["alert"])
  expect(documentComponents<string>(undefined, doc("alert"), files, undefined).components).toEqual({
    alert: "file:alert",
  })
})

test("on the server a render notes the files it took and waits for the ones that load", async () => {
  const app = {} as AppContext
  const { files } = list(["alert", "badge"])
  documentComponents(app, doc("badge", "alert"), files, undefined)
  expect(renderedDocumentComponents(app)).toEqual([])
  await documentsSettled(app)
  documentComponents(app, doc("badge", "alert"), files, { badge: "given" })
  expect(renderedDocumentComponents(app)).toEqual(["alert"])
  documentComponents(app, doc("badge"), files, undefined)
  expect(renderedDocumentComponents(app)).toEqual(["alert", "badge"])
})

test("on the server a file that fails rejects the render and throws in its next pass, and the next request loads it again", async () => {
  const failing = {} as AppContext
  const { files, loads, fail } = list(["alert", "badge"], new Set(["alert"]))
  documentComponents(failing, doc("alert"), files, undefined)
  await expect(documentsSettled(failing)).rejects.toThrow("offline")
  fail.clear()
  expect(() => documentComponents(failing, doc("badge", "alert"), files, undefined)).toThrow("offline")
  expect(documentsSettled(failing)).toBeUndefined()
  const app = {} as AppContext
  documentComponents(app, doc("alert"), files, undefined)
  await documentsSettled(app)
  expect(loads).toEqual(["alert", "alert"])
  expect(documentComponents<string>(app, doc("alert"), files, undefined).components).toEqual({ alert: "file:alert" })
})

test("a file without a default export is refused, with the path the list gives it", async () => {
  const files = documentFiles({
    alert: Object.assign(async () => ({}) as { default: unknown }, { file: "app/components/content/Alert.tsx" }),
  })
  await expect(documentComponents(undefined, doc("alert"), files, undefined).loading).rejects.toThrow(
    "app/components/content/Alert.tsx has no default export; a Markdown component is the default export of its file",
  )
})

test("in the browser a file that fails leaves its name unknown in that document, and another document tries it again", async () => {
  browser()
  const { files, loads, fail } = list(["alert"], new Set(["alert"]))
  await documentComponents(undefined, doc("alert"), files, undefined).loading
  expect(error).toHaveBeenCalledTimes(1)
  expect(documentComponents(undefined, doc("alert"), files, undefined)).toEqual({ components: {} })
  fail.clear()
  await documentComponents(undefined, ["root", {}, "other", ["alert", {}]], files, undefined).loading
  expect(loads).toEqual(["alert", "alert"])
  expect(documentComponents<string>(undefined, doc("alert"), files, undefined).components).toEqual({
    alert: "file:alert",
  })
})

test("in the browser a chunk error is left to the import's own report", async () => {
  browser()
  const failure = () => new TypeError("Failed to fetch dynamically imported module: /_hamur/a.js")
  const { files } = list(["alert"], new Set(["alert"]), failure)
  await documentComponents(undefined, doc("alert"), files, undefined).loading
  expect(error).not.toHaveBeenCalled()
})

test("the start loads the names of the payload, and a part that hydrates later waits for the same files", async () => {
  browser()
  const { files, loads } = list(["alert", "badge"])
  await startDocument(["alert", "gone"])
  expect(loads).toEqual(["alert"])
  expect(documentReady()).toBeUndefined()
  expect(documentComponents<string>(undefined, doc("alert"), files, undefined)).toEqual({
    components: { alert: "file:alert" },
  })
})

test("a navigation's names get their stylesheets linked and wait for them; the names of the document's own payload link none", async () => {
  const links: Array<{ href: string; listeners: Record<string, () => void> }> = []
  const createElement = () => {
    const listeners: Record<string, () => void> = {}
    return {
      href: "",
      listeners,
      setAttribute() {},
      addEventListener: (type: string, fn: () => void) => void (listeners[type] = fn),
    }
  }
  const head = { append: (link: (typeof links)[number]) => void links.push(link) }
  Object.assign(globalThis, {
    document: { head, createElement, querySelector: () => null, querySelectorAll: () => [] },
  })
  const { files } = list(["alert", "badge"])
  const styles = {
    cssURL: async (key: string) => `/${key}.css`,
    loadGraph: async () => ({ graph: { css: {}, styles: [] }, folder: "", query: "" }),
  } as unknown as ChunkStyles
  await startDocument(["alert"], () => styles)
  expect(links).toEqual([])
  let done = false
  const navigation = documentBridge().load!(["alert", "badge"], false, true)!.then(() => void (done = true))
  await Bun.sleep(5)
  expect(links.map((link) => link.href)).toEqual(["/component/badge.css"])
  expect(done).toBe(false)
  links[0]!.listeners.load!()
  await navigation
  expect(documentComponents<string>(undefined, doc("badge"), files, undefined).components).toEqual({
    badge: "file:badge",
  })
})

test("a stylesheet that did not load is taken away and linked again by the next use of the loaded component", async () => {
  type Link = { href: string; listeners: Record<string, () => void> }
  const links: Link[] = []
  const createElement = () => {
    const listeners: Record<string, () => void> = {}
    const link = {
      href: "",
      listeners,
      setAttribute() {},
      addEventListener: (type: string, fn: () => void) => void (listeners[type] = fn),
      remove: () => void links.splice(links.indexOf(link), 1),
    }
    return link
  }
  const head = { append: (link: Link) => void links.push(link) }
  Object.assign(globalThis, {
    document: { head, createElement, querySelector: () => null, querySelectorAll: () => [] },
  })
  const { files, loads } = list(["alert"])
  const styles = {
    cssURL: async (key: string) => `/${key}.css`,
    loadGraph: async () => ({ graph: { css: {}, styles: [] }, folder: "", query: "" }),
  } as unknown as ChunkStyles
  documentBridge().styles = () => styles
  const first = documentComponents<string>(undefined, doc("alert"), files, undefined)
  await Bun.sleep(5)
  links[0]!.listeners.error!()
  await first.loading
  expect(links).toEqual([])
  const again = documentComponents<string>(undefined, doc("alert"), files, undefined)
  expect(again).toEqual({ components: { alert: "file:alert" } })
  await Bun.sleep(5)
  expect(links.map((link) => link.href)).toEqual(["/component/alert.css"])
  links[0]!.listeners.load!()
  await Bun.sleep(5)
  documentComponents<string>(undefined, doc("alert"), files, undefined)
  await Bun.sleep(5)
  expect(links).toHaveLength(1)
  expect(loads).toEqual(["alert"])
})

test("a file the start cannot load rejects the start, and a part that hydrates later neither waits for it nor fails", async () => {
  browser()
  const { files, loads, fail } = list(["alert", "badge"], new Set(["alert"]))
  await expect(startDocument(["alert"])).rejects.toThrow("offline")
  expect(documentReady()).toBeUndefined()
  expect(documentComponents(undefined, doc("alert"), files, undefined)).toEqual({ components: {} })
  fail.add("badge")
  void startDocument(["alert", "badge"])?.catch(() => {})
  await documentReady()
  expect(loads).toEqual(["alert", "alert", "badge"])
})

test("a part that hydrates before any other loaded the payload's files says once that one failed", async () => {
  browser()
  await startDocument(["alert"])
  list(["alert"], new Set(["alert"]))
  await Promise.all([documentReady(), documentReady()])
  expect(error).toHaveBeenCalledTimes(1)
  expect(documentReady()).toBeUndefined()
})

test("a page that names no component drops the names of the page before it", () => {
  browser()
  startDocument(["alert"])
  startDocument([])
  const { loads } = list(["alert"])
  expect(documentReady()).toBeUndefined()
  expect(loads).toEqual([])
})

test("documentFiles with a new list forgets what the old one loaded; the same list keeps it", async () => {
  const { files } = list(["alert"])
  await loadDocument(doc("alert"))
  expect(documentFiles(files)).toBe(files)
  expect(documentComponents(undefined, doc("alert"), files, undefined).loading).toBeUndefined()
  const next = documentFiles({ alert: async () => ({ default: "new" }) })
  await loadDocument(doc("alert"))
  expect(documentComponents<string>(undefined, doc("alert"), next, undefined).components).toEqual({ alert: "new" })
})

test("a render that holds the old list finishes with it", async () => {
  const { files } = list(["alert"])
  documentFiles({ alert: async () => ({ default: "new" }) })
  await documentComponents(undefined, doc("alert"), files, undefined).loading
  expect(documentComponents<string>(undefined, doc("alert"), files, undefined)).toEqual({
    components: { alert: "file:alert" },
  })
})

test("the frozen empty list of an island library leaves the app's list in place and advises no file", async () => {
  const { loads } = list(["alert"])
  const empty = documentFiles(Object.freeze({}))
  expect(documentComponents(undefined, doc("alert"), empty, undefined)).toEqual({ components: {} })
  expect(warn.mock.calls).toEqual([['[markdown] no component for "alert": pass it in components']])
  await loadDocument(doc("alert"))
  expect(loads).toEqual(["alert"])
})
