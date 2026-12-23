import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import type { Adapter, MdxPageSource } from "../adapter/types.ts"
import type { MarkdownOptions } from "../markdown/options.ts"
import { checkMdxPages, mdxMetaSource } from "../scan/markdown-pages.ts"
import { serverPageOf } from "../scan/page-meta.ts"
import { scanPages } from "../scan/pages.ts"
import type { RouteRecord } from "../scan/types.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import type { HamurContext } from "./context.ts"
import { mdxModule, mdxStep } from "./mdx.ts"
import { runChain, withChain, type ChainStep } from "./transform-chain.ts"
import { callSiteStep } from "./call-sites.ts"
import { assetUrlStep } from "./asset-url.ts"
import { dynamicImportStep } from "./dynamic-import.ts"
import { globStep } from "./glob.ts"
import { pageComponentFile, refreshServerOnlyPages } from "./server-only-pages.ts"
import { createRouteTable, loadModules, renderTree, type PageModule } from "../app/routes.ts"
import { markdownPageOf } from "../app/markdown-page.ts"
import { workerStep } from "./workers.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { kitState } from "../kit/context.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const FIXTURE = join(import.meta.dir, "../../../../tests/fixtures/mdx-core")
const PACKAGES = ["@mdx-js/mdx", "react", "react-dom"]

const dirs: string[] = []
const fakes: FakeApp[] = []
afterEach(async () => {
  await Promise.all([
    ...dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
    ...fakes.splice(0).map((fake) => fake.cleanup()),
  ])
})

interface App {
  root: string
  hamur: HamurContext
  pages: MdxPageSource[]
  file(path: string): string
}

/** A temp app whose adapter compiles MDX for React; `routes` names its page files, `installed: false` leaves `@mdx-js/mdx` out. */
async function app(
  files: Record<string, string>,
  {
    routes = [],
    markdown = {},
    mdx = true,
    installed = true,
  }: { routes?: string[]; markdown?: MarkdownOptions; mdx?: boolean; installed?: boolean } = {},
): Promise<App> {
  const root = await mkdtemp(join(tmpdir(), "hamur-mdx-"))
  dirs.push(root)
  await mkdir(join(root, "node_modules/@mdx-js"), { recursive: true })
  for (const name of installed ? PACKAGES : PACKAGES.slice(1))
    await symlink(dirname(Bun.resolveSync(name, FIXTURE)), join(root, "node_modules", name))
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), content)
  }
  const pages: MdxPageSource[] = []
  const adapter: Partial<Adapter> = {
    name: "test",
    extensions: [".tsx"],
    ...(mdx
      ? {
          mdx: {
            jsxImportSource: "react",
            componentType: "() => null",
            page: (source) => (
              pages.push(source),
              `export default function Page(props) { return MDXContent(props) }\nexport const pageSource = ${JSON.stringify(source)};\n`
            ),
          },
        }
      : {}),
  }
  const hamur = {
    options: { rootDir: root, srcDir: join(root, "app"), framework: mdx ? "test" : "svelte", markdown },
    adapter,
    routes: routes.map((path): Partial<RouteRecord> => ({ file: join(root, path), path: "/", children: [] })),
  } as unknown as HamurContext
  return { root, hamur, pages, file: (path) => join(root, path) }
}

/** Bundles `entry` with the chain holding `hamur:mdx` for the bun target and runs it; it prints JSON. */
async function run({ root, hamur }: App, entry: string): Promise<Record<string, unknown>> {
  const result = await Bun.build({
    entrypoints: [join(root, entry)],
    outdir: join(root, "out"),
    target: "bun",
    plugins: withChain([mdxStep(hamur, "server")], [], { target: "server", dev: false, rootDir: root }),
  })
  if (!result.success) throw new AggregateError(result.logs, "build failed")
  return JSON.parse(await Bun.$`${process.execPath} ${join(root, "out", entry.replace(/\.[^.]+$/, ".js"))}`.text())
}

/** An entry that renders the default export of `from` to HTML and prints it with the named exports in `names`. */
const RENDER = (from: string, names = "Page, { frontmatter, markdownPage, meta, pageSource }") =>
  [
    `import ${names} from ${JSON.stringify(from)};`,
    `import { createElement } from "react";`,
    `import { renderToStaticMarkup } from "react-dom/server";`,
    `console.log(JSON.stringify({ html: renderToStaticMarkup(createElement(${names.split(",")[0]})), ${/\{(.*)\}/.exec(names)?.[1] ?? ""} }));`,
  ].join("\n")

const GUIDE = [
  "---",
  "title: Guide",
  "description: How to start",
  "layout: docs",
  "meta:",
  "  section: guides",
  "---",
  "",
  'import { Box } from "../components/Box.js"',
  "",
  "# Getting started",
  "",
  "<Box>Hello **MDX**</Box>",
  "",
  "## Install it",
  "",
  "Then todo.",
  "",
].join("\n")

const BOX = `import { createElement } from "react";\nexport const Box = (props) => createElement("section", { className: "box" }, props.children);\n`

function remarkDone() {
  return (tree: { type: string; value?: string; children?: unknown[] }) => {
    const visit = (node: { type: string; value?: string; children?: unknown[] }): void => {
      if (node.type === "text" && node.value) node.value = node.value.replace("todo", "DONE")
      for (const child of node.children ?? []) visit(child as typeof node)
    }
    visit(tree)
  }
}

test("an MDX page with frontmatter, a JSX component, an import and a remark plugin compiles and renders through the adapter's page", async () => {
  const given = await app(
    { "app/pages/guide.mdx": GUIDE, "app/components/Box.js": BOX, "entry.ts": RENDER("./app/pages/guide.mdx") },
    { routes: ["app/pages/guide.mdx"], markdown: { remarkPlugins: [remarkDone] } },
  )
  const out = await run(given, "entry.ts")
  expect(out.html).toStartWith('<h1 id="getting-started">Getting started</h1>')
  expect(out.html).toContain('<section class="box">')
  expect(out.html).toContain("Hello <strong>MDX</strong>")
  expect(out.html).toEndWith('<h2 id="install-it">Install it</h2>\n<p>Then DONE.</p>')
  const frontmatter = { title: "Guide", description: "How to start", layout: "docs", meta: { section: "guides" } }
  expect(out.frontmatter).toEqual(frontmatter)
  expect(out.meta).toEqual({ section: "guides", layout: "docs" })
  expect(out.markdownPage).toEqual({
    frontmatter,
    headings: [
      { depth: 1, id: "getting-started", text: "Getting started" },
      { depth: 2, id: "install-it", text: "Install it" },
    ],
    toc: [{ id: "install-it", text: "Install it", depth: 2, children: [] }],
  })
  expect(out.pageSource).toEqual({
    file: given.file("app/pages/guide.mdx"),
    title: "Guide",
    description: "How to start",
  })
})

test("an MDX page's frontmatter title and description build beside meta.head tags and links, and a repeated title or description fails", async () => {
  const head = (extra: string) => `---\ntitle: T\ndescription: D\nmeta:\n  head:\n${extra}---\n\n# A\n`
  const tags =
    "    meta:\n      - property: og:type\n        content: website\n    link:\n      - rel: canonical\n        href: https://example.com/a\n"
  const given = await app(
    { "app/pages/a.mdx": head(tags), "entry.ts": RENDER("./app/pages/a.mdx") },
    { routes: ["app/pages/a.mdx"] },
  )
  const out = await run(given, "entry.ts")
  expect(out.pageSource).toEqual({ file: given.file("app/pages/a.mdx"), title: "T", description: "D" })
  expect(JSON.stringify(out.meta)).toContain("og:type")
  expect(() => mdxMetaSource(head("    title: X\n"), "app/pages/a.mdx")).toThrow(
    "app/pages/a.mdx: " +
      diagnostic("HAMUR_E1115", "set the title in frontmatter title or in meta.head.title, not both"),
  )
  expect(() =>
    mdxMetaSource(head("    meta:\n      - name: description\n        content: X\n"), "app/pages/a.mdx"),
  ).toThrow(
    "app/pages/a.mdx: " +
      diagnostic("HAMUR_E1115", "set the description in frontmatter description or in meta.head.meta, not both"),
  )
})

test("the page module drops MDX's default export for the adapter's and writes meta as a page file would", async () => {
  const given = await app({ "app/pages/guide.mdx": GUIDE }, { routes: ["app/pages/guide.mdx"] })
  const code = await mdxModule(given.hamur, given.file("app/pages/guide.mdx"), GUIDE, false)
  expect(code).not.toContain("export default function MDXContent(")
  expect(code).toContain("\nfunction MDXContent(")
  expect(code).toContain('\nexport const meta = { section: "guides", layout: "docs" };\n')
  expect(code).toContain("react/jsx-runtime")
  expect(code.trimEnd().endsWith(`export const pageSource = ${JSON.stringify(given.pages[0])};`)).toBe(true)
})

test("a page whose prose shows MDX's own export line keeps its text; only the real default export is dropped", async () => {
  const source = [
    "# Output",
    "",
    "MDX writes `export default function MDXContent(props)` at the end:",
    "",
    "```js",
    "export default function MDXContent(props = {}) {}",
    "```",
    "",
  ].join("\n")
  const given = await app(
    { "app/pages/output.mdx": source, "entry.ts": RENDER("./app/pages/output.mdx", "Page, { pageSource }") },
    { routes: ["app/pages/output.mdx"] },
  )
  const out = await run(given, "entry.ts")
  expect(out.html).toContain("<code>export default function MDXContent(props)</code>")
  expect(out.html).toContain("export default function MDXContent(props = {}) {}")
  expect(out.pageSource).toEqual({ file: given.file("app/pages/output.mdx"), title: "Output" })
})

test("an .mdx import is MDXContent with frontmatter and markdownPage, and no meta", async () => {
  const intro = "---\ntitle: Intro\n---\n\n# Hello\n\n## Part {1 + 1}\n"
  const given = await app({
    "app/content/intro.mdx": intro,
    "entry.ts": RENDER("./app/content/intro.mdx", "Intro, { frontmatter, markdownPage }"),
  })
  const out = await run(given, "entry.ts")
  expect(out.html).toBe('<h1 id="hello">Hello</h1>\n<h2 id="part">Part 2</h2>')
  expect(out.frontmatter).toEqual({ title: "Intro" })
  expect((out.markdownPage as { headings: unknown }).headings).toEqual([
    { depth: 1, id: "hello", text: "Hello" },
    { depth: 2, id: "part", text: "Part" },
  ])
  const code = await mdxModule(given.hamur, given.file("app/content/intro.mdx"), intro, false)
  expect(code).toContain("export default function MDXContent(")
  expect(code).not.toContain("export const meta")
  expect(given.pages).toEqual([])
})

test("with app/mdx-components.tsx every MDX module imports its useMDXComponents; the step's version is that file and whether the module is a page", async () => {
  const provider =
    'import { createElement } from "react";\nexport function useMDXComponents() {\n  return { h2: (props) => createElement("h2", { ...props, "data-provided": "" }) };\n}\n'
  const page = "# One\n\n## Two\n"
  const without = await app({ "app/pages/a.mdx": page }, { routes: ["app/pages/a.mdx"] })
  expect(await mdxModule(without.hamur, without.file("app/pages/a.mdx"), page, false)).not.toContain("useMDXComponents")
  expect(mdxStep(without.hamur, "client").version!(without.file("app/pages/a.mdx"), "")).toBe("page:")
  expect(mdxStep(without.hamur, "client").version!(without.file("app/b.mdx"), "")).toBe("import:")
  const given = await app(
    { "app/pages/a.mdx": page, "app/mdx-components.tsx": provider, "entry.ts": RENDER("./app/pages/a.mdx", "Page") },
    { routes: ["app/pages/a.mdx"] },
  )
  const code = await mdxModule(given.hamur, given.file("app/pages/a.mdx"), page, false)
  expect(code).toContain("useMDXComponents as _provideComponents")
  expect(code).toContain(JSON.stringify(given.file("app/mdx-components.tsx")))
  expect(mdxStep(given.hamur, "client").version!(given.file("app/pages/a.mdx"), "")).toBe(
    `page:${given.file("app/mdx-components.tsx")}`,
  )
  expect((await run(given, "entry.ts")).html).toBe('<h1 id="one">One</h1>\n<h2 id="two" data-provided="">Two</h2>')
})

test("heading ids follow the Markdown rules, headingLinks adds the link and toc nests by depth", async () => {
  const source =
    "# Top\n\n## Same\n\n## Same\n\n### Deep\n\n<div>\n\n## In a JSX element\n\n</div>\n\n<h2>Written as JSX</h2>\n"
  const headings = async (markdown: MarkdownOptions) => {
    const given = await app({ "x.mdx": source, "entry.ts": RENDER("./x.mdx", "X, { markdownPage }") }, { markdown })
    return run(given, "entry.ts") as Promise<{
      html: string
      markdownPage: { headings: unknown[]; toc: unknown[] }
    }>
  }
  const plain = await headings({})
  expect(plain.markdownPage.headings).toEqual([
    { depth: 1, id: "top", text: "Top" },
    { depth: 2, id: "same", text: "Same" },
    { depth: 2, id: "same-1", text: "Same" },
    { depth: 3, id: "deep", text: "Deep" },
    { depth: 2, id: "in-a-jsx-element", text: "In a JSX element" },
  ])
  expect(plain.markdownPage.toc).toEqual([
    { id: "same", text: "Same", depth: 2, children: [] },
    { id: "same-1", text: "Same", depth: 2, children: [{ id: "deep", text: "Deep", depth: 3, children: [] }] },
    { id: "in-a-jsx-element", text: "In a JSX element", depth: 2, children: [] },
  ])
  expect(plain.html).toContain("<h2>Written as JSX</h2>")
  const shallow = await headings({ toc: { searchDepth: 0, depth: [1, 1] } })
  expect(shallow.markdownPage.headings.map((heading) => (heading as { id: string }).id)).toEqual([
    "top",
    "same",
    "same-1",
    "deep",
  ])
  expect(shallow.markdownPage.toc).toEqual([{ id: "top", text: "Top", depth: 1, children: [] }])
  const prepend = await headings({ headingLinks: "prepend" })
  expect(prepend.html).toContain(
    '<h2 id="same"><a class="heading-anchor" href="#same" aria-hidden="true">#</a>Same</h2>',
  )
  expect(prepend.html).toContain('<h1 id="top">Top</h1>')
  expect(prepend.markdownPage.headings[1]).toEqual({ depth: 2, id: "same", text: "Same" })
  const wrap = await headings({ headingLinks: "wrap", headingLinkDepth: [1] })
  expect(wrap.html).toContain('<h1 id="top"><a href="#top">Top</a></h1>')
  expect(wrap.html).toContain('<h2 id="same">Same</h2>')
})

test("a plugin entry [plugin, a, b] reaches MDX as written and the plugin gets both parameters", async () => {
  const wrap =
    (open: string, close: string) => (tree: { children?: Array<{ children?: Array<{ value?: string }> }> }) => {
      for (const paragraph of tree.children ?? [])
        for (const text of paragraph.children ?? []) text.value = open + text.value + close
    }
  const given = await app(
    { "x.mdx": "Some text.\n", "entry.ts": RENDER("./x.mdx", "X, { markdownPage }") },
    { markdown: { remarkPlugins: [[wrap, "<", ">"]] } },
  )
  expect(((await run(given, "entry.ts")) as { html: string }).html).toBe("<p>&lt;Some text.&gt;</p>")
})

test("headings and toc are read after the app's rehype plugins, and headingLinks are added after them, as for a .md page", async () => {
  const seen: string[] = []
  function rehypePrefix() {
    return (tree: { type: string; tagName?: string; properties?: Record<string, unknown>; children?: unknown[] }) => {
      const visit = (node: typeof tree): void => {
        if (node.type === "element" && /^h[1-6]$/.test(node.tagName ?? "")) {
          seen.push(
            `${node.properties?.id}:${(node.children ?? []).map((child) => (child as typeof tree).type).join()}`,
          )
          node.properties = { ...node.properties, id: `doc-${node.properties?.id}` }
        }
        for (const child of node.children ?? []) visit(child as typeof tree)
      }
      visit(tree)
    }
  }
  const given = await app(
    { "x.mdx": "# Top\n\n## Part\n", "entry.ts": RENDER("./x.mdx", "X, { markdownPage }") },
    { markdown: { rehypePlugins: [rehypePrefix], headingLinks: "prepend" } },
  )
  const out = (await run(given, "entry.ts")) as { html: string; markdownPage: { headings: unknown[]; toc: unknown[] } }
  expect(seen).toEqual(["top:text", "part:text"])
  expect(out.markdownPage.headings).toEqual([
    { depth: 1, id: "doc-top", text: "Top" },
    { depth: 2, id: "doc-part", text: "Part" },
  ])
  expect(out.markdownPage.toc).toEqual([{ id: "doc-part", text: "Part", depth: 2, children: [] }])
  expect(out.html).toContain(
    '<h2 id="doc-part"><a class="heading-anchor" href="#doc-part" aria-hidden="true">#</a>Part</h2>',
  )
})

test("without @mdx-js/mdx in the app the build fails with the line to install it", async () => {
  const given = await app({ "app/pages/guides/intro.mdx": "# Intro\n" }, { installed: false })
  await expect(mdxModule(given.hamur, given.file("app/pages/guides/intro.mdx"), "# Intro\n", false)).rejects.toThrow(
    new Error(
      "HAMUR_E1431 app/pages/guides/intro.mdx is MDX; it needs @mdx-js/mdx in the app. Install it with: bun add -d @mdx-js/mdx@^3.1.1; see https://server.hamur.dev/errors/HAMUR_E1431",
    ),
  )
})

test("an .mdx file with an adapter that has no mdx fails, as a page at scan time and as an import when it loads", async () => {
  const given = await app({ "app/pages/guide.mdx": "# Guide\n", "app/x.mdx": "# X\n" }, { mdx: false })
  const message = (file: string) =>
    `${file}: ${diagnostic("HAMUR_E1265", "MDX needs an adapter that renders JSX; @hamur/adapter-svelte does not")}`
  const routes = [{ file: given.file("app/pages/guide.mdx"), children: [] }] as unknown as RouteRecord[]
  expect(() => checkMdxPages(routes, given.hamur.adapter, given.root, "@hamur/adapter-svelte")).toThrow(
    new Error(message("app/pages/guide.mdx")),
  )
  expect(() =>
    checkMdxPages(
      [{ file: given.file("app/pages/a.tsx"), children: [] }] as unknown as RouteRecord[],
      given.hamur.adapter,
      given.root,
    ),
  ).not.toThrow()
  await expect(mdxModule(given.hamur, given.file("app/x.mdx"), "# X\n", false)).rejects.toThrow(
    new Error(message("app/x.mdx")),
  )
})

test("an MDX page that exports meta fails at scan time; one inside a code block is text", () => {
  expect(() => mdxMetaSource("# A\n\nexport const meta = { layout: 'wide' }\n", "app/pages/about.mdx")).toThrow(
    new Error(
      `app/pages/about.mdx: ${diagnostic("HAMUR_E1266", "an MDX page takes its meta from frontmatter, not export const meta")}`,
    ),
  )
  expect(mdxMetaSource("---\nlayout: wide\n---\n\n```ts\nexport const meta = {}\n```\n", "app/pages/about.mdx")).toBe(
    'export const meta = { layout: "wide" };\n',
  )
})

test("only an export named meta fails, and a fence line with an info string does not close a code block", () => {
  const meta = 'export const meta = { layout: "wide" };\n'
  expect(mdxMetaSource("---\nlayout: wide\n---\n\nexport const meta$ = 1\n", "app/pages/a.mdx")).toBe(meta)
  expect(mdxMetaSource("---\nlayout: wide\n---\n\n```\n```js\nexport const meta = {}\n```\n", "app/pages/a.mdx")).toBe(
    meta,
  )
})

test("an MDX page that exports load or head fails the scan as a page file does; one in a code block is text", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-mdx-scan-"))
  dirs.push(root)
  const pagesDir = join(root, "app/pages")
  await mkdir(pagesDir, { recursive: true })
  await writeFile(join(pagesDir, "guide.mdx"), "# Guide\n\n```js\nexport function load() {}\n```\n")
  expect(await scanPages({ pagesDir, extensions: [".tsx"], rootDir: root, markdown: true })).toHaveLength(1)
  await writeFile(join(pagesDir, "guide.mdx"), "export async function load() {\n  return {}\n}\n\n# Guide\n")
  await expect(scanPages({ pagesDir, extensions: [".tsx"], rootDir: root, markdown: true })).rejects.toThrow(
    "app/pages/guide.mdx exports load, which never runs and reaches the browser: load goes in app/pages/guide.load.ts",
  )
})

test(".mdx files are pages after the adapter's extensions and .md, and two page files for one path fail", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-mdx-scan-"))
  dirs.push(root)
  const pagesDir = join(root, "app/pages")
  await mkdir(pagesDir, { recursive: true })
  await writeFile(join(pagesDir, "guide.mdx"), "# Guide\n")
  await writeFile(join(pagesDir, "index.tsx"), "export default 1\n")
  const routes = await scanPages({ pagesDir, extensions: [".tsx"], rootDir: root, markdown: true })
  expect(routes.map((route) => [route.path, route.file]).sort()).toEqual([
    ["/", join(pagesDir, "index.tsx")],
    ["/guide", join(pagesDir, "guide.mdx")],
  ])
  expect(await scanPages({ pagesDir, extensions: [".tsx"], rootDir: root })).toHaveLength(1)
  await writeFile(join(pagesDir, "guide.md"), "# Guide\n")
  await expect(scanPages({ pagesDir, extensions: [".tsx"], rootDir: root, markdown: true })).rejects.toThrow(
    "Duplicate route /guide",
  )
})

test("frontmatter errors and MDX's own errors name the .mdx file, at the file's own line", async () => {
  const given = await app({})
  const file = given.file("app/pages/x.mdx")
  await expect(mdxModule(given.hamur, file, "---\n- a\n---\n", false)).rejects.toThrow(
    new Error(`app/pages/x.mdx:1: ${diagnostic("HAMUR_E1317", "frontmatter must be a mapping (got array)")}`),
  )
  const broken = "---\ntitle: X\n---\n\n# X\n\nText {1 +}\n"
  const error = await mdxModule(given.hamur, file, broken, false).catch((caught: Error) => caught)
  expect((error as Error).message).toMatch(
    /^app\/pages\/x\.mdx\(7,\d+\): error: Could not parse expression with acorn$/,
  )
})

const FAKE_ADAPTER = (mdx: string) =>
  `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: []${mdx} };`

test("an app with an .mdx page scans it as a route, and typegen declares .mdx imports when the adapter has mdx", async () => {
  const fake = await createApp({
    "server/index.ts": "",
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/guide.mdx": "# Guide\n",
  })
  fakes.push(fake)
  await fake.write(
    "node_modules/@hamur/adapter-fake/adapter.js",
    FAKE_ADAPTER(
      `, mdx: { jsxImportSource: "react", componentType: "(props: { from: string }) => null", page: () => "export default MDXContent;" }`,
    ),
  )
  const hamur = await createContext({ rootDir: fake.root })
  const guide = hamur.routes.find((route) => route.path === "/guide")
  expect(guide?.file).toBe(join(fake.root, "app/pages/guide.mdx"))
  const types = await Bun.file(join(fake.root, ".hamur/types/markdown.d.ts")).text()
  expect(types).toContain('declare module "*.mdx" {')
  expect(types).toContain("const MDXContent: (props: { from: string }) => null;\n  export default MDXContent;")
  expect(types).toContain(
    "export const markdownPage: { frontmatter: Record<string, unknown>; headings: MdHeading[]; toc: TocLink[] };",
  )
})

test("the ParentData of an .mdx page follows its frontmatter layout", async () => {
  const fake = await createApp({
    "server/index.ts": "",
    "app/pages/index.ts": `export default () => "home";`,
    "app/layouts/default.ts": `export default (props) => props.children;`,
    "app/layouts/default.load.ts": `export const load = () => ({ theme: 1 });`,
    "app/layouts/docs.ts": `export default (props) => props.children;`,
    "app/layouts/docs.load.ts": `export const load = () => ({ nav: [] });`,
    "app/pages/guide.mdx": "---\nlayout: docs\n---\n\n# Guide\n",
  })
  fakes.push(fake)
  await fake.write(
    "node_modules/@hamur/adapter-fake/adapter.js",
    FAKE_ADAPTER(`, mdx: { jsxImportSource: "react", page: () => "export default MDXContent;" }`),
  )
  await createContext({ rootDir: fake.root })
  const guideTypes = await Bun.file(join(fake.root, ".hamur/types/pages/app/pages/+types/guide.d.ts")).text()
  expect(guideTypes.match(/ {2}type ParentData = (.*);\n/)?.[1]).toBe(`LoaderData<"layout:docs"> | undefined`)
})

test("an .mdx import of a server-only file fails the client build as a .ts import does", async () => {
  const fake = await createApp({
    "app/pages/index.ts": `import Count from "../parts/count.mdx";\nexport default () => String(Count);`,
    "app/parts/count.mdx": `import { db } from "../../server/utils/db.ts"\n\n# Count {db}\n`,
    "server/utils/db.ts": `export const db = "SERVER_MARK";`,
  })
  fakes.push(fake)
  await fake.write(
    "node_modules/@hamur/adapter-fake/adapter.js",
    FAKE_ADAPTER(`, mdx: { jsxImportSource: "react", page: () => "export default MDXContent;" }`),
  )
  await mkdir(join(fake.root, "node_modules/@mdx-js"), { recursive: true })
  for (const name of PACKAGES)
    await symlink(dirname(Bun.resolveSync(name, FIXTURE)), join(fake.root, "node_modules", name))
  const built = await buildClient(await createContext({ rootDir: fake.root })).then(
    () => "",
    (error: Error) => error.message,
  )
  expect(built).toContain("server/utils/db.ts is server-only (server/) and cannot be imported from client code")
  expect(built).toContain("app/parts/count.mdx → server/utils/db.ts")
})

test("an app with an .mdx page and an adapter without mdx fails the scan naming the page and the adapter", async () => {
  const fake = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/guide.mdx": "# Guide\n",
  })
  fakes.push(fake)
  await expect(createContext({ rootDir: fake.root })).rejects.toThrow(
    `app/pages/guide.mdx: ${diagnostic("HAMUR_E1265", "MDX needs an adapter that renders JSX; @hamur/adapter-fake does not")}`,
  )
})

test("hamur:mdx leaves an .mdx file to a plugin that loaded it and to a transform of its side whose filter names it, not to a catch-all filter", async () => {
  const given = await app({ "app/a.mdx": "# A\n" })
  const file = given.file("app/a.mdx")
  const step = mdxStep(given.hamur, "server")
  expect(step.sees(file, "file", false)).toBe(true)
  expect(step.sees(file, "file", true)).toBe(false)
  expect(step.sees(given.file("app/a.md"), "file", false)).toBe(false)
  const transforms = kitState(given.hamur).transforms
  transforms.push({ name: "vite:any", filter: { id: /.*/ }, transform: () => undefined })
  transforms.push({ name: "vite:app", filter: { id: /^vite:|\/app\// }, transform: () => undefined })
  expect(step.sees(file, "file", false)).toBe(true)
  transforms.push({ name: "client:mdx", target: "client", filter: { id: /\.mdx$/ }, transform: () => undefined })
  expect(step.sees(file, "file", false)).toBe(true)
  expect(mdxStep(given.hamur, "client").sees(file, "file", false)).toBe(false)
  transforms.push({ name: "vite:mdx", filter: { id: /^vite:|\.mdx?$/ }, transform: () => undefined })
  expect(step.sees(file, "file", false)).toBe(false)
})

test("hamur:mdx leaves an .mdx file to a catch-all transform that returns code for it, and compiles it when none does", async () => {
  const given = await app({ "app/a.mdx": "# A\n" })
  const file = given.file("app/a.mdx")
  const step = mdxStep(given.hamur, "server")
  const ctx = { id: file, path: file, namespace: "file", loader: "js" as const, target: "server" as const, dev: false }
  const transforms = kitState(given.hamur).transforms
  transforms.push({ name: "vite:any", filter: { id: /.*/ }, transform: () => undefined })
  expect(await step.transform("# A\n", { ...ctx, rootDir: given.root })).toMatchObject({ loader: "js" })
  transforms.push({
    name: "vite:mdx",
    filter: { id: /.*/ },
    transform: (code, { id }) => (id.endsWith(".mdx") ? `export default ${JSON.stringify(code)};` : undefined),
  })
  expect(await step.transform("# A\n", { ...ctx, rootDir: given.root })).toBeUndefined()
})

test("an .mdx file's isomorphic call keeps only the client value in the client build", async () => {
  const source =
    'import { isomorphic } from "hamur/app"\n\nexport const where = isomorphic({ server: "SERVER_MARK", client: "browser" })\n\n# {where}\n'
  const given = await app({ "app/where.mdx": source })
  const file = given.file("app/where.mdx")
  const steps = [mdxStep(given.hamur, "client"), callSiteStep({ target: "client", rootDirs: [given.root] })]
  const seen = steps.filter((step) => step.sees(file, "file", false))
  expect(seen.map((step) => step.name)).toEqual(["hamur:mdx", "hamur:call-sites"])
  const ctx = { id: file, path: file, namespace: "file", loader: "js" as const, target: "client" as const, dev: false }
  const out = await runChain(seen, source, { ...ctx, rootDir: given.root, source })
  expect(out?.code).toContain('"browser"')
  expect(out?.code).not.toContain("SERVER_MARK")
})

test("a server-only MDX page gives the client build its frontmatter meta", () => {
  const source = '---\nmeta:\n  serverOnly: true\n---\n\nimport { Box } from "../components/Box.js"\n\n# Page\n'
  expect(serverPageOf("/app/pages/a.mdx", source, "app/pages/a.mdx")).toEqual({ serverOnly: true })
})

/** An app on the fake MDX adapter with `files`, its context built for dev or not, and `file`'s source put through `hamur:mdx` and the steps `make` returns. */
async function throughSteps(
  files: Record<string, string>,
  file: string,
  {
    dev = false,
    target = "client",
    make,
  }: { dev?: boolean; target?: "client" | "server"; make: (hamur: HamurContext) => ChainStep[] },
): Promise<{ code: string; names: string[]; root: string; hamur: HamurContext }> {
  const fake = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files })
  fakes.push(fake)
  await fake.write(
    "node_modules/@hamur/adapter-fake/adapter.js",
    FAKE_ADAPTER(`, mdx: { jsxImportSource: "react", page: () => "export default MDXContent;" }`),
  )
  await mkdir(join(fake.root, "node_modules/@mdx-js"), { recursive: true })
  for (const name of PACKAGES)
    await symlink(dirname(Bun.resolveSync(name, FIXTURE)), join(fake.root, "node_modules", name))
  const hamur = await createContext({ rootDir: fake.root, dev })
  const path = join(fake.root, file)
  const source = await Bun.file(path).text()
  const seen = [mdxStep(hamur, target), ...make(hamur)].filter((step) => step.sees(path, "file", false))
  const ctx = { id: path, path, namespace: "file", loader: "jsx" as const, target, dev, rootDir: fake.root, source }
  const out = await runChain(seen, source, ctx)
  return { code: out!.code, names: seen.map((step) => step.name), root: fake.root, hamur }
}

const GLOB_IMPORT = /import __hamurGlob0 from ("[^"]*");/

test("hamur:glob rewrites import.meta.glob in an .mdx file, in a build and in dev", async () => {
  const files = {
    "app/pages/docs/a.mdx": "# A\n",
    "app/pages/docs/b.mdx": 'export const pages = import.meta.glob("./*.mdx")\n\n# B\n',
  }
  const built = await throughSteps(files, "app/pages/docs/b.mdx", { make: (hamur) => [globStep(hamur)] })
  expect(built.names).toEqual(["hamur:mdx", "hamur:glob"])
  expect(GLOB_IMPORT.exec(built.code)?.[1]).toStartWith('"#hamur/glob/')
  expect(built.code).not.toContain("import.meta.glob")
  const dev = await throughSteps(files, "app/pages/docs/b.mdx", { dev: true, make: (hamur) => [globStep(hamur)] })
  expect(GLOB_IMPORT.exec(dev.code)?.[1]).toMatch(/[\\/]dev[\\/]+glob[\\/]/)
  expect(dev.code).not.toContain("import.meta.glob")
})

test("hamur:dynamic-import rewrites an import() with an expression in an .mdx file", async () => {
  const out = await throughSteps(
    {
      "app/parts/loc.mdx": "export const load = (lang) => import(`./loc/${lang}.json`)\n\n# Loc\n",
      "app/parts/loc/en.json": "{}",
    },
    "app/parts/loc.mdx",
    { make: (hamur) => [dynamicImportStep(hamur, "client")] },
  )
  expect(out.names).toEqual(["hamur:mdx", "hamur:dynamic-import"])
  expect(out.code).toContain('__hamurDynamicImport(import.meta.glob("./loc/*.json"),')
})

test("hamur:worker rewrites new Worker(new URL(...)) in an .mdx file of the client build", async () => {
  const out = await throughSteps(
    {
      "app/parts/w.mdx": 'export const worker = new Worker(new URL("./w.ts", import.meta.url))\n\n# W\n',
      "app/parts/w.ts": "postMessage(1)",
    },
    "app/parts/w.mdx",
    { make: (hamur) => [workerStep(hamur)] },
  )
  expect(out.names).toEqual(["hamur:mdx", "hamur:worker"])
  expect(out.code).toMatch(/new Worker\("__HAMUR_WORKER_[0-9a-f]{8}__", \{ type: "module" \}\)/)
})

test("hamur:asset-url rewrites new URL(..., import.meta.url) in an .mdx file", async () => {
  const out = await throughSteps(
    { "app/parts/a.mdx": 'export const icon = new URL("./a.png", import.meta.url)\n\n# A\n', "app/parts/a.png": "x" },
    "app/parts/a.mdx",
    { make: (hamur) => [assetUrlStep(hamur, "client", async () => "/_hamur/a.png")] },
  )
  expect(out.names).toEqual(["hamur:mdx", "hamur:asset-url"])
  expect(out.code).toContain('new URL("/_hamur/a.png", __hamurAssetBase())')
})

test("a server-only MDX page's browser module carries its markdownPage and none of its code, and its client render tree gives it", async () => {
  const fake = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/guide.mdx":
      '---\ntitle: Guide\nmeta:\n  serverOnly: true\n---\n\nimport { Box } from "../components/Box.js"\n\n# Guide\n\n<Box>MDX_PAGE_CODE_MARKER</Box>\n\n## Install it\n',
    "app/pages/plain.ts": `export const meta = { serverOnly: true };\nexport default () => "plain";`,
  })
  fakes.push(fake)
  await fake.write(
    "node_modules/@hamur/adapter-fake/adapter.js",
    FAKE_ADAPTER(
      `, mdx: { jsxImportSource: "react", page: () => "export default MDXContent;" }, serverComponent: { module: () => ({ contents: "export default 1;\\n", extension: ".js" }) }`,
    ),
  )
  await mkdir(join(fake.root, "node_modules/@mdx-js"), { recursive: true })
  for (const name of PACKAGES)
    await symlink(dirname(Bun.resolveSync(name, FIXTURE)), join(fake.root, "node_modules", name))
  const hamur = await createContext({ rootDir: fake.root })
  const route = hamur.routes.find((candidate) => candidate.path === "/guide")!
  const text = await Bun.file(pageComponentFile(hamur, route, "client")).text()
  expect(text).not.toContain("MDX_PAGE_CODE_MARKER")
  expect(text).not.toContain("Box")
  const headings = [
    { depth: 1, id: "guide", text: "Guide" },
    { depth: 2, id: "install-it", text: "Install it" },
  ]
  const file = pageComponentFile(hamur, route, "client")
  const loaded = (await import(file)) as PageModule
  expect(loaded.markdownPage).toEqual({
    frontmatter: { title: "Guide", meta: { serverOnly: true } },
    headings,
    toc: [{ id: "install-it", text: "Install it", depth: 2, children: [] }],
  })
  const table = createRouteTable([{ name: "guide", path: "/guide", children: [], component: async () => loaded }])
  const match = table.match("/guide")!
  expect(markdownPageOf(renderTree(match, await loadModules(match.chain)))).toEqual(loaded.markdownPage)
  const plain = hamur.routes.find((candidate) => candidate.path === "/plain")!
  expect(await Bun.file(pageComponentFile(hamur, plain, "client")).text()).not.toContain("markdownPage")
})

test("a saved server-only MDX page gets its headings and frontmatter in its browser module again, and a page that does not compile keeps the last ones", async () => {
  const guide = (label: string, second: string) =>
    `---\nlabel: ${label}\nmeta:\n  serverOnly: true\n---\n\n# Guide\n\n## Install it\n\n## ${second}\n`
  const fake = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/guide.mdx": guide("one", "Run it"),
  })
  fakes.push(fake)
  await fake.write(
    "node_modules/@hamur/adapter-fake/adapter.js",
    FAKE_ADAPTER(
      `, mdx: { jsxImportSource: "react", page: () => "export default MDXContent;" }, serverComponent: { module: () => ({ contents: "export default 1;\\n", extension: ".js" }) }`,
    ),
  )
  await mkdir(join(fake.root, "node_modules/@mdx-js"), { recursive: true })
  for (const name of PACKAGES)
    await symlink(dirname(Bun.resolveSync(name, FIXTURE)), join(fake.root, "node_modules", name))
  const hamur = await createContext({ rootDir: fake.root, dev: true })
  const route = hamur.routes.find((candidate) => candidate.path === "/guide")!
  const client = pageComponentFile(hamur, route, "client")
  expect(await Bun.file(pageComponentFile(hamur, route, "server")).text()).toContain(
    "export { meta, markdownPage } from",
  )
  expect(await Bun.file(client).text()).toContain('"label":"one"')
  expect(await Bun.file(client).text()).toContain('"text":"Run it"')

  await fake.write("app/pages/guide.mdx", guide("two", "Run it twice"))
  await refreshServerOnlyPages(hamur, [route.file])
  const written = await Bun.file(client).text()
  expect(written).toContain('"label":"two"')
  expect(written).toContain('"text":"Run it twice"')
  expect(written).not.toContain('"text":"Run it"')

  await fake.write("app/pages/guide.mdx", `${guide("three", "Run it")}\n<Unclosed\n`)
  await refreshServerOnlyPages(hamur, [route.file])
  expect(await Bun.file(client).text()).toBe(written)
})
