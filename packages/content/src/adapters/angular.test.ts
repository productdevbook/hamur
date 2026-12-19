import { afterAll, expect, mock, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { createAppContext, createHead, createState, type AdapterBuildContext, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { startPreviewMode } from "../../../hamur/src/app/preview.ts"
import { compileStep, linkStep } from "../../../adapter-angular/src/compile.ts"
import { setPageSource } from "../runtime/page-source.ts"
import { ENTRY, MARKDOWN_AST, WITHOUT_EXCERPT } from "./test/support.ts"

const ADAPTER = resolve(import.meta.dir, "../../../adapter-angular")
const PACKAGE = resolve(import.meta.dir, "../..")

mock.module("#hamur/markdown-prose", () => ({ prose: {} }))
mock.module("#hamur/markdown-components", () => ({ default: {} }))
const PAGE = { ...ENTRY, title: "About", description: "About us", seo: {}, path: "/blog/a" }
setPageSource({
  query: () => ({ path: () => ({ first: async () => PAGE }) }) as never,
  types: { blog: "page", authors: "data" },
})

const TEMPLATES = {
  Entry: `<hamur-content [value]="entry" />`,
  Ast: `<hamur-content [value]="ast" [components]="false" />`,
  Section: `<hamur-content [value]="entry" [excerpt]="true" unwrap="p" tag="section" />`,
  NoExcerpt: `<hamur-content [value]="withoutExcerpt" [excerpt]="true" />`,
  Prose: `<hamur-content [value]="prose" [components]="components" />`,
  Extended: `<hamur-content [value]="prose" [components]="extended" />`,
  Unwrapped: `<hamur-content [value]="entry" unwrap="p" />`,
  Edit: `<h1 [attr.data-hamur-edit]="edit['data-hamur-edit']">T</h1>`,
  Page: `<h1>{{ page()?.title }}</h1>`,
}

const root = await mkdtemp(join(tmpdir(), "hamur-content-angular-"))
afterAll(() => rm(root, { recursive: true, force: true }))
await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
for (const entry of await readdir(join(ADAPTER, "node_modules")))
  if (!entry.startsWith(".")) await symlink(join(ADAPTER, "node_modules", entry), join(root, "node_modules", entry))
await symlink(PACKAGE, join(root, "node_modules/@hamur/content"))
await mkdir(join(root, "app"))
const hostClass = (name: string, template: string): string =>
  [
    "@Component({ imports: [ContentRenderer], exportAs: " +
      JSON.stringify(name) +
      ", template: " +
      JSON.stringify('<div id="case">' + template + "</div>") +
      " })",
    "export class " + name + "Host {",
    "  protected readonly entry = entry",
    "  protected readonly withoutExcerpt = withoutExcerpt",
    "  protected readonly ast = ast",
    "  protected readonly prose = prose",
    "  protected readonly components = { ProseA, ProseH1, ProsePre }",
    "  protected readonly extended = { ProseA: Extended }",
    "  protected readonly edit = " + (name === "Edit" ? 'editAttrs({ collection: "posts", id: "a" }, "title")' : "{}"),
    "  protected readonly page = " + (name === "Page" ? 'injectContentPage("blog")' : "(() => undefined)"),
    "}",
  ].join("\n")

const PROSE = [
  "root",
  {},
  ["h1", { id: "t" }, "Title"],
  ["p", {}, ["a", { href: "/blog" }, "in"], ["a", { href: "https://example.com/" }, "out"]],
  ["pre", { language: "ts", filename: "a.ts" }, ["code", {}, "x"]],
]

await writeFile(
  join(root, "app/hosts.ts"),
  [
    'import { Component } from "@angular/core"',
    'import { ProseA as Base } from "@hamur/content/angular"',
    '@Component({ selector: "a", template: "<ng-content />", host: { "data-extended": "" } })\nexport class Extended extends Base {}',
    'import { ContentRenderer, ProseA, ProseH1, ProsePre, editAttrs, injectContentPage } from "@hamur/content/angular"',
    "const entry = " + JSON.stringify(ENTRY) + " as never",
    "const withoutExcerpt = " + JSON.stringify(WITHOUT_EXCERPT) + " as never",
    "const ast = " + JSON.stringify(MARKDOWN_AST) + " as never",
    "const prose = " + JSON.stringify(PROSE) + " as never",
    ...Object.entries(TEMPLATES).map(([name, template]) => hostClass(name, template)),
  ].join("\n"),
)

const build: AdapterBuildContext = {
  target: "server",
  dev: false,
  hmr: false,
  rootDir: root,
  buildDir: join(root, ".hamur"),
}
const compile = compileStep(build)
const link = linkStep(build)
const OWN =
  /[\\/]adapter-angular[\\/]src[\\/](?!.*\.(?:test|d)\.ts$).+\.ts$|[\\/]content[\\/]src[\\/]adapters[\\/]angular[^\\/]*\.ts$|[\\/]hamur-content-angular-[^\\/]+[\\/]app[\\/].+\.ts$/
const ANGULAR = /[\\/]@angular[\\/](?!compiler)[^\\/]+[\\/]fesm2022[\\/].+\.mjs$/

Bun.plugin({
  name: "hamur-content-angular-test",
  setup(builder) {
    builder.onLoad({ filter: OWN }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await compile.transform(code, { id: path, loader: "ts", target: "server", dev: false })
      return out && typeof out === "object" ? { contents: out.code, loader: "js" } : { contents: code, loader: "ts" }
    })
    builder.onLoad({ filter: ANGULAR }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await link.transform(code, { id: path, loader: "js", target: "server", dev: false })
      return { contents: typeof out === "string" ? out : code, loader: "js" }
    })
  },
})

const { render } = await import("../../../adapter-angular/src/runtime/server.ts")
const loaded = (await import(join(root, "app/hosts.ts"))) as Record<string, unknown>
const hosts = Object.fromEntries(Object.keys(TEMPLATES).map((name) => [name, loaded[`${name}Host`]])) as Record<
  keyof typeof TEMPLATES,
  unknown
>

const ROUTE = {
  name: "index",
  path: "/blog/a",
  fullPath: "/blog/a",
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [],
}

async function angular(component: unknown, { preview = false as boolean | "query" } = {}): Promise<string> {
  const head = createHead()
  const app = createAppContext({ state: createState(), config: { public: {} } as never, head })
  if (preview === "query") startPreviewMode(app, false, new URL("http://localhost/?preview=true"))
  else if (preview) startPreviewMode(app, true)
  const context = {
    url: new URL("http://localhost/blog/a"),
    route: ROUTE,
    tree: { components: [{ id: "host", component }] },
    payload: {},
    head,
    app,
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  const body = String((await render(context)).body)
  const inner = /<div id="case"[^>]*>([\s\S]*)<\/div>/.exec(body)?.[1]
  if (inner === undefined) throw new Error(`the host did not render: ${body}`)
  return inner
}

/** Angular's hydration attributes, the host element and the comments are the only differences from the other adapters' markup. */
const normal = (html: string): string =>
  html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/ (?:ngh|ng-version|ngskiphydration|_ng(?:host|content)-[\w-]+)(?:="[^"]*")?/g, "")
    .replace(/<\/?hamur-content>/g, "")

test("an entry renders its body in a div, the markup of MarkdownRenderer", async () => {
  const html = normal(await angular(hosts.Entry))
  expect(html).toMatch(/^<div><h1\b[^>]*\bid="about"[^>]*>About<\/h1>/)
  expect(html).toMatch(/<a\b[^>]*href="\/blog"[^>]*data-hamur-prefetch|<a\b[^>]*data-hamur-prefetch[^>]*href="\/blog"/)
  expect(html).toMatch(/<pre\b[^>]*><code\b[^>]*class="language-ts"[^>]*>a &lt; b<\/code><\/pre>/)
  expect(html).not.toContain("data-hamur-edit")
  expect(normal(await angular(hosts.Ast))).toBe(html)
}, 60_000)

test("excerpt, unwrap and tag", async () => {
  expect(normal(await angular(hosts.Section))).toContain("<section>Lead <strong>in</strong></section>")
  expect(normal(await angular(hosts.NoExcerpt))).not.toMatch(/<(div|section|h1|p)\b/)
})

test("the exported prose components write the plain element, ProseA writes Link's attributes for an internal href only", async () => {
  const html = normal(await angular(hosts.Prose))
  expect(html).toMatch(/<h1\b[^>]*\bid="t"[^>]*>Title<\/h1>/)
  expect(html).toMatch(
    /<a\b[^>]*href="\/blog"[^>]*data-hamur-prefetch[^>]*>in<\/a>|<a\b[^>]*data-hamur-prefetch[^>]*href="\/blog"[^>]*>in<\/a>/,
  )
  expect(html).toMatch(/<a href="https:\/\/example.com\/">out<\/a>/)
  expect(html).toMatch(/<pre\b[^>]*data-filename="a.ts"[^>]*><code\b[^>]*class="language-ts"[^>]*>x<\/code><\/pre>/)
  expect(html).not.toContain("language=")
}, 60_000)

test("a ProseA that extends the exported ProseA replaces the default", async () => {
  const extended = normal(await angular(hosts.Extended))
  expect(extended).toMatch(/<a\b(?=[^>]*data-extended)(?=[^>]*href="\/blog")(?=[^>]*data-hamur-prefetch)[^>]*>in<\/a>/)
  expect(extended).toMatch(/<a\b(?=[^>]*data-extended)(?=[^>]*href="https:\/\/example.com\/")[^>]*>out<\/a>/)
}, 60_000)

test("under draft mode the wrapper and each block carry data-hamur-edit, and nothing else changes", async () => {
  const preview = normal(await angular(hosts.Entry, { preview: true }))
  expect(preview.match(/data-hamur-edit="[^"]*"/g)).toEqual([
    'data-hamur-edit="blog/blog/a#body"',
    'data-hamur-edit="blog/blog/a#body.children[0]"',
    'data-hamur-edit="blog/blog/a#body.children[1]"',
    'data-hamur-edit="blog/blog/a#body.children[2]"',
    'data-hamur-edit="blog/blog/a#body.children[3]"',
    'data-hamur-edit="blog/blog/a#body.children[5]"',
  ])
  expect(preview).toMatch(/<pre\b[^>]*data-hamur-edit="blog\/blog\/a#body\.children\[3\]"[^>]*><code/)
  expect(preview.replace(/ data-hamur-edit="[^"]*"/g, "")).toBe(normal(await angular(hosts.Entry)))
}, 60_000)

test("?preview=true without a draft request writes no edit marks", async () => {
  const query = await angular(hosts.Entry, { preview: "query" })
  expect(query).not.toContain("data-hamur-edit")
  expect(normal(query)).toBe(normal(await angular(hosts.Entry)))
}, 60_000)

test("an unwrapped body has no block marks under draft mode", async () => {
  const html = await angular(hosts.Unwrapped, { preview: true })
  expect(html.match(/data-hamur-edit/g)).toHaveLength(1)
})

test("editAttrs is the mark under draft mode and empty otherwise", async () => {
  expect(await angular(hosts.Edit, { preview: true })).toContain('data-hamur-edit="posts/a#title"')
  expect(await angular(hosts.Edit)).not.toContain("data-hamur-edit")
  expect(await angular(hosts.Edit, { preview: "query" })).not.toContain("data-hamur-edit")
})

test("injectContentPage gives the entry whose path is the route path", async () => {
  expect(await angular(hosts.Page)).toContain("<h1>About</h1>")
}, 60_000)
