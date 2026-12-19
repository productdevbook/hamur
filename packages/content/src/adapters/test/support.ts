import { expect, mock } from "bun:test"
import { createAppContext, createHead, createState, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import type { MdRoot } from "hamur/markdown"
import { buildSearchIndex } from "../../runtime/search.ts"
import { setPageSource } from "../../runtime/page-source.ts"
import searches from "../../runtime/search-loaders.ts"
import type { PageEntry } from "../../types.ts"
import { startPreviewMode } from "../../../../hamur/src/app/preview.ts"
import { MARKDOWN_AST, expectMarkdownHtml } from "../../../../../tests/utils/markdown-renderer.ts"

export { MARKDOWN_AST }

/** The build writes `#hamur/markdown-prose`, `#hamur/markdown-components` and the page source; a unit test has no app, so the app has no component files and the two collections `docs` (page) and `authors` (data). It also installs the one search collection a unit test has. */
export const noProseFiles = (): void => {
  mock.module("#hamur/markdown-prose", () => ({ prose: {} }))
  mock.module("#hamur/markdown-components", () => ({ default: {} }))
  setPageSource({
    query: () => {
      throw new Error("no query in a unit test")
    },
    types: { docs: "page", authors: "data" },
  })
  searches.docs = async () => {
    searchLoads.count++
    return { default: SEARCH_INDEX }
  }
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

/** An app context as a request makes it; `preview` is a draft request; `"query"` is `?preview=true` on the first URL without a draft, which turns preview mode on in the browser alone. */
export function appContext({ preview = false }: { preview?: boolean | "query" } = {}): RenderContext["app"] {
  const head = createHead()
  const app = createAppContext({ state: createState(), config: { public: {} } as never, head })
  if (preview === "query") startPreviewMode(app, false, new URL("http://localhost/?preview=true"))
  else if (preview) startPreviewMode(app, true)
  return app
}

export function renderContext(
  component: unknown,
  props?: Record<string, unknown>,
  options?: { preview?: boolean | "query" },
): RenderContext {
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
    app: appContext(options),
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

/** What `ENTRY` renders under draft mode: the wrapper and each block that has an element carry `data-hamur-edit`; the `pre` has it on the `pre`, not on its `code`. */
export function expectEditMarks(rendered: string): void {
  const html = clean(rendered)
  const marks = html.match(/data-hamur-edit="[^"]*"/g)
  expect(marks).toEqual([
    'data-hamur-edit="blog/blog/a#body"',
    'data-hamur-edit="blog/blog/a#body.children[0]"',
    'data-hamur-edit="blog/blog/a#body.children[1]"',
    'data-hamur-edit="blog/blog/a#body.children[2]"',
    'data-hamur-edit="blog/blog/a#body.children[3]"',
    'data-hamur-edit="blog/blog/a#body.children[5]"',
  ])
  expect(html).toMatch(
    /<div data-hamur-edit="blog\/blog\/a#body"><h1\b[^>]*data-hamur-edit="blog\/blog\/a#body\.children\[0\]"/,
  )
  expect(html).toMatch(
    /<pre\b[^>]*data-hamur-edit="blog\/blog\/a#body\.children\[3\]"[^>]*><code\b[^>]*class="language-ts"/,
  )
  expect(html).toMatch(/<img\b[^>]*data-hamur-edit="blog\/blog\/a#body\.children\[5\]"/)
}

/** Without draft mode the markup has no `data-hamur-edit` and is what the same render writes with the markup removed from the preview one. */
export function expectNoEditMarks(rendered: string, preview: string): void {
  expect(rendered).not.toContain("data-hamur-edit")
  expect(clean(preview).replace(/ data-hamur-edit="[^"]*"/g, "")).toBe(clean(rendered))
}

export function expectNothing(rendered: string): void {
  expect(clean(rendered)).not.toMatch(/<(div|section|h1|p)\b/)
}
