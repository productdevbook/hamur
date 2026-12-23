import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { earlyImport } from "./early-import.ts"

const saved = Object.getOwnPropertyDescriptor(globalThis, "document")
const realFetch = globalThis.fetch
const NAME = "__early_test_import"

afterEach(() => {
  if (saved) Object.defineProperty(globalThis, "document", saved)
  else delete (globalThis as Record<string, unknown>).document
  globalThis.fetch = realFetch
  delete (globalThis as Record<string, unknown>)[NAME]
})

/** A document with the import map `imports` and the payload script `payload`, as text; `fetched` records each `fetch` of the graph. */
function page(imports: Record<string, string>, payload: () => string): string[] {
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelectorAll: (selector: string) =>
        selector === 'script[type="importmap"]' ? [{ textContent: JSON.stringify({ imports }) }] : [],
      getElementById: (id: string) => (id === "__early_payload" ? { textContent: payload() } : null),
    },
  })
  const fetched: string[] = []
  globalThis.fetch = (async (url: string) => (
    fetched.push(String(url)),
    Response.json({ keys: ["late"], files: ["late"] })
  )) as unknown as typeof fetch
  return fetched
}

async function withChunks(body: (dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-early-import-"))
  try {
    for (const name of ["page", "next", "late"])
      await writeFile(join(dir, `${name}.js`), `export default ${JSON.stringify(name)};\n`)
    await body(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

const importer = () =>
  (globalThis as unknown as Record<string, (specifier: string, from?: string) => Promise<{ default: string }>>)[NAME]!

test("a specifier the payload's chunk table names is imported by its URL without reading the chunk graph; any other reads it once", () =>
  withChunks(async (dir) => {
    const url = (name: string) => pathToFileURL(join(dir, `${name}.js`)).href
    const fetched = page({}, () => JSON.stringify({ route: {}, chunks: { "#e-chunk/page": url("page") } }))
    const graph = pathToFileURL(join(dir, "graph.json")).href
    earlyImport(NAME, graph, "#e-chunk/", "__early_payload")
    expect((await importer()("#e-chunk/page")).default).toBe("page")
    expect(fetched).toEqual([])
    expect((await importer()("#e-chunk/late")).default).toBe("late")
    expect((await importer()("#e-chunk/late")).default).toBe("late")
    expect(fetched).toEqual([graph])
  }))

test("the table is read again when the payload script changes, and a payload without one or that does not parse falls back to the graph", () =>
  withChunks(async (dir) => {
    const url = (name: string) => pathToFileURL(join(dir, `${name}.js`)).href
    let payload = JSON.stringify({ chunks: { "#e-chunk/page": url("page") } })
    const fetched = page({}, () => payload)
    const graph = pathToFileURL(join(dir, "graph.json")).href
    earlyImport(NAME, graph, "#e-chunk/", "__early_payload")
    expect((await importer()("#e-chunk/page")).default).toBe("page")
    payload = JSON.stringify({ chunks: { "#e-chunk/page": url("next") } })
    expect((await importer()("#e-chunk/page")).default).toBe("next")
    expect(fetched).toEqual([])
    payload = "{"
    expect(await importer()("#e-chunk/page").catch((error: Error) => error.message)).toBe(
      "[hamur] The chunk #e-chunk/page is not in this build's chunk graph",
    )
    expect(fetched).toEqual([graph])
  }))

test("a part that failed is read again at each import() that needs it, the entry's twice in all", () =>
  withChunks(async (dir) => {
    page({}, () => "{}")
    const folder = pathToFileURL(join(dir, "chunks/0123456789abcdef/")).href
    const fetched: string[] = []
    globalThis.fetch = (async (url: string) => (
      fetched.push(url.slice(folder.length)),
      new Response("", { status: 503 })
    )) as unknown as typeof fetch
    earlyImport(NAME, `${folder}entry.json`, "#e-chunk/", "__early_payload")
    for (const from of ["page", undefined])
      for (let call = 0; call < 3; call++)
        expect(await importer()("#e-chunk/late", from).catch((error: Error) => error.message)).toEndWith("load: 503")
    expect(fetched).toEqual(["page.json", "page.json", "page.json", "entry.json", "entry.json"])
  }))

test("of a graph in parts it reads the part of the chunk the import() is in, else the entry's, and takes the chunk from two folders up", () =>
  withChunks(async (dir) => {
    const fetched = page({}, () => "{}")
    const folder = pathToFileURL(join(dir, "chunks/0123456789abcdef/")).href
    earlyImport(NAME, `${folder}entry.json`, "#e-chunk/", "__early_payload")
    expect((await importer()("#e-chunk/late", "page")).default).toBe("late")
    expect((await importer()("#e-chunk/late")).default).toBe("late")
    expect(fetched).toEqual([`${folder}page.json`, `${folder}entry.json`])
  }))
