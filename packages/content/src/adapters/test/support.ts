import { expect, mock } from "bun:test"
import type { RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import type { MdRoot } from "hamur/markdown"
import { buildSearchIndex } from "../../runtime/search.ts"
import { setPageSource } from "../../runtime/page-source.ts"
import { setSearchLoaders } from "../../runtime/search-loaders.ts"
import type { PageEntry } from "../../types.ts"
import { MARKDOWN_AST, expectMarkdownHtml } from "../../../../../tests/utils/markdown-renderer.ts"

export { MARKDOWN_AST }

/** The build writes `#hamur/markdown-components` and the page source; a unit test has no app, so the app has no prose files and the two collections `docs` (page) and `authors` (data). It also installs the one search collection a unit test has. */
export const noProseFiles = (): void => {
  mock.module("#hamur/markdown-components", () => ({ prose: {}, default: {} }))
  setPageSource({
    query: () => {
      throw new Error("no query in a unit test")
    },
    types: { docs: "page", authors: "data" },
  })
  setSearchLoaders({
    docs: async () => {
      searchLoads.count++
      return { default: SEARCH_INDEX }
    },
  })
}

/** The one search collection a unit test has, `docs`, and how often its index was imported. */
export const searchLoads = { count: 0 }

export const SEARCH_INDEX = buildSearchIndex([
  { id: "/a#components", title: "Components", titles: [], content: "Pieces of a page.", level: 2 },
  { id: "/a#install", title: "Install", titles: [], content: "Run the installer.", level: 2 },
])

const EXCERPT: MdRoot = ["root", {}, ["p", {}, "Lead ", ["strong", {}, "in"]]]

export const ENTRY = {
  collection: "blog",
  id: "blog/a",
  path: "/blog/a",
  body: MARKDOWN_AST,
  excerpt: EXCERPT,
} as unknown as PageEntry

export const WITHOUT_EXCERPT = { ...ENTRY, excerpt: undefined } as unknown as PageEntry

export function renderContext(component: unknown, props?: Record<string, unknown>): RenderContext {
  return {
    url: new URL("http://localhost/"),
    route: {
      name: "index",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    tree: { components: [{ id: "page", component, ...(props ? { props } : {}) }] },
    payload: {},
    head: {} as unknown as RenderContext["head"],
    app: {} as unknown as RenderContext["app"],
    stream: false,
    baseURL: "/",
    href: (to: unknown) => withBase(String(to), "/"),
  } as unknown as RenderContext
}

/** Hydration comments and keys out; Solid's server render writes a class value with a trailing space. */
export const clean = (html: string): string =>
  html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/ _hk=(?:"[^"]*"|[^\s>]*)/g, "")
    .replace(/\s+>/g, ">")
    .replace(/ class="([^"]*?) "/g, ' class="$1"')

/** `value` an entry: the body of `MARKDOWN_AST` in a `div`, written as `MarkdownRenderer` writes it. */
export function expectDefault(rendered: string): void {
  expect(clean(rendered)).toMatch(/<div><h1\b[^>]*\bid="about"[^>]*>About<\/h1>/)
  expectMarkdownHtml(rendered)
}

/** A `ProseA` that writes `<a class="own">` and a `ProsePre` that writes `language` and `code` as attributes. */
export function expectOverrides(rendered: string): void {
  const html = clean(rendered)
  expect(html.match(/<a\b[^>]*\bclass="own"/g)).toHaveLength(3)
  expect(html).toMatch(/<a\b(?=[^>]*class="own")(?=[^>]*href="#")[^>]*>/)
  expect(html).not.toContain("data-hamur-prefetch")
  expect(html).toMatch(
    /<pre\b[^>]*data-lang="ts"[^>]*data-code="a (?:&lt;|<) b"[^>]*><code\b[^>]*class="language-ts"[^>]*>a &lt; b<\/code><\/pre>/,
  )
}

/** `excerpt` with `unwrap: "p"` and `tag: "section"`. */
export function expectExcerpt(rendered: string): void {
  expect(clean(rendered)).toContain("<section>Lead <strong>in</strong></section>")
}

export function expectNothing(rendered: string): void {
  expect(clean(rendered)).not.toMatch(/<(div|section|h1|p)\b/)
}
