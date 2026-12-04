import { afterEach, describe, expect, test } from "bun:test"
import { installPreload } from "./preload.ts"

const saved = Object.getOwnPropertyDescriptor(globalThis, "document")

afterEach(() => {
  if (saved) Object.defineProperty(globalThis, "document", saved)
  else delete (globalThis as Record<string, unknown>).document
  delete globalThis.__hamur_preload
  delete globalThis.__hamur_prefetch
})

interface FakeLink {
  rel: string
  href: string
  nonce?: string
  getAttribute(name: string): string | null
}

/** A document with the import map, an optional `csp-nonce` meta, and a head that records the links added to it. */
function fakeDocument(nonce?: string): { added: FakeLink[]; metaReads: () => number } {
  const added: FakeLink[] = []
  let reads = 0
  const importMap = {
    textContent: JSON.stringify({ imports: { "#hamur-chunk/a": "/_hamur/a.js", "#hamur-chunk/b": "/_hamur/b.js" } }),
  }
  const meta = { nonce, getAttribute: (name: string) => (name === "nonce" ? "" : null) }
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelector(selector: string) {
        if (selector === 'script[type="importmap"]') return importMap
        if (selector === 'meta[property="csp-nonce"]') {
          reads++
          return nonce === undefined ? null : meta
        }
        return null
      },
      querySelectorAll: () => added,
      createElement: (): FakeLink => {
        const link: FakeLink = { rel: "", href: "", getAttribute: (name) => (name === "href" ? link.href : null) }
        return link
      },
      head: { append: (link: FakeLink) => added.push(link) },
    },
  })
  return { added, metaReads: () => reads }
}

const graph = { "#hamur-chunk/page": ["#hamur-chunk/a", "#hamur-chunk/b"], "#hamur-chunk/other": ["#hamur-chunk/a"] }

test("__hamur_preload sets link.nonce from the csp-nonce meta's .nonce property, which a browser hides from getAttribute, read once", () => {
  const { added, metaReads } = fakeDocument("bWV0YS1ub25jZS0xMjM0NTY3OA==")
  installPreload(graph)
  globalThis.__hamur_preload!("#hamur-chunk/page")
  globalThis.__hamur_preload!("#hamur-chunk/other")
  expect(added.map(({ rel, href, nonce }) => ({ rel, href, nonce }))).toEqual([
    { rel: "modulepreload", href: "/_hamur/a.js", nonce: "bWV0YS1ub25jZS0xMjM0NTY3OA==" },
    { rel: "modulepreload", href: "/_hamur/b.js", nonce: "bWV0YS1ub25jZS0xMjM0NTY3OA==" },
  ])
  expect(metaReads()).toBe(1)
})

test("without the meta, __hamur_preload sets no nonce", () => {
  const { added } = fakeDocument()
  installPreload(graph)
  globalThis.__hamur_preload!("#hamur-chunk/page")
  expect(added).toHaveLength(2)
  for (const link of added) expect("nonce" in link).toBe(false)
})

test("__hamur_preload writes the import map's integrity for each URL and the build's crossorigin", () => {
  const added: Array<{ rel: string; href: string; attributes: Record<string, string> }> = []
  const map = {
    imports: { "#hamur-chunk/a": "/_hamur/a.js", "#hamur-chunk/b": "/_hamur/b.js" },
    integrity: { "/_hamur/a.js": "sha384-YQ==" },
  }
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelector: (selector: string) =>
        selector === 'script[type="importmap"]' ? { textContent: JSON.stringify(map) } : null,
      querySelectorAll: () => [],
      createElement: () => {
        const link = {
          rel: "",
          href: "",
          attributes: {} as Record<string, string>,
          setAttribute: (name: string, value: string) => void (link.attributes[name] = value),
        }
        return link
      },
      head: { append: (link: (typeof added)[number]) => added.push(link) },
    },
  })
  installPreload(graph, "anonymous")
  globalThis.__hamur_preload!("#hamur-chunk/page")
  expect(added.map(({ href, attributes }) => ({ href, attributes }))).toEqual([
    { href: "/_hamur/a.js", attributes: { integrity: "sha384-YQ==", crossorigin: "anonymous" } },
    { href: "/_hamur/b.js", attributes: { crossorigin: "anonymous" } },
  ])
})

describe("__hamur_prefetch", () => {
  type Added = { rel: string; href: string; attributes: Record<string, string> }
  const fakePage = (integrity: Record<string, string> = {}, links: Array<{ href: string }> = []) => {
    const added: Added[] = []
    const map = {
      imports: {
        "#hamur-chunk/page": "/_hamur/page.js",
        "#hamur-chunk/lazy": "/_hamur/lazy.js",
        "#hamur-chunk/dep": "/_hamur/dep.js",
        "#hamur-chunk/deep": "/_hamur/deep.js",
        "#hamur-chunk/shared": "/_hamur/shared.js",
      },
      integrity,
    }
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        querySelector: (selector: string) =>
          selector === 'script[type="importmap"]' ? { textContent: JSON.stringify(map) } : null,
        querySelectorAll: () => [
          ...links.map(({ href }) => ({ getAttribute: () => href })),
          ...added.map((link) => ({ getAttribute: () => link.href })),
        ],
        createElement: () => {
          const link: Added & { setAttribute(name: string, value: string): void } = {
            rel: "",
            href: "",
            attributes: {},
            setAttribute: (name, value) => void (link.attributes[name] = value),
          }
          return link
        },
        head: { append: (link: Added) => added.push(link) },
      },
    })
    return added
  }
  const graph = { "#hamur-chunk/lazy": ["#hamur-chunk/dep"], "#hamur-chunk/page": ["#hamur-chunk/shared"] }
  const dynamic = { "#hamur-chunk/page": ["#hamur-chunk/lazy"], "#hamur-chunk/lazy": ["#hamur-chunk/deep"] }

  test("prefetches the static closure of the dynamic imports of a requested chunk, with crossorigin and no integrity, once per URL", () => {
    const added = fakePage({ "/_hamur/lazy.js": "sha384-YQ==" })
    installPreload(graph, "anonymous", dynamic)
    globalThis.__hamur_preload!("#hamur-chunk/page")
    globalThis.__hamur_prefetch!()
    globalThis.__hamur_prefetch!()
    globalThis.__hamur_preload!("#hamur-chunk/page")
    globalThis.__hamur_prefetch!()
    const prefetched = added.filter((link) => link.rel === "prefetch")
    expect(prefetched.map(({ href, attributes }) => ({ href, attributes }))).toEqual([
      { href: "/_hamur/lazy.js", attributes: { crossorigin: "anonymous" } },
      { href: "/_hamur/dep.js", attributes: { crossorigin: "anonymous" } },
    ])
  })

  test("a chunk requested later is scanned by the next call, and the dynamic imports of a chunk only in its static closure are not", () => {
    const added = fakePage()
    installPreload(graph, false, dynamic)
    globalThis.__hamur_preload!("#hamur-chunk/page")
    globalThis.__hamur_prefetch!()
    globalThis.__hamur_preload!("#hamur-chunk/lazy")
    globalThis.__hamur_prefetch!()
    expect(added.filter((link) => link.rel === "prefetch").map((link) => link.href)).toEqual([
      "/_hamur/lazy.js",
      "/_hamur/dep.js",
      "/_hamur/deep.js",
    ])
    installPreload(graph, false, { ...dynamic, "#hamur-chunk/shared": ["#hamur-chunk/page"] })
    globalThis.__hamur_preload!("#hamur-chunk/page")
    globalThis.__hamur_prefetch!()
    expect(added.filter((link) => link.rel === "prefetch")).toHaveLength(3)
    for (const link of added.filter((entry) => entry.rel === "prefetch"))
      expect("crossorigin" in link.attributes).toBe(false)
  })

  test("a chunk with a link already in the document gets none, and nothing is requested without a dynamic import", () => {
    const added = fakePage({}, [{ href: "/_hamur/lazy.js" }])
    installPreload(graph, false, dynamic)
    globalThis.__hamur_preload!("#hamur-chunk/page")
    globalThis.__hamur_prefetch!()
    expect(added.filter((link) => link.rel === "prefetch").map((link) => link.href)).toEqual(["/_hamur/dep.js"])
    installPreload(graph, false, {})
    globalThis.__hamur_preload!("#hamur-chunk/page")
    globalThis.__hamur_prefetch!()
    expect(added.filter((link) => link.rel === "prefetch")).toHaveLength(1)
  })
})
