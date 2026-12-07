import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import type { Adapter, MdxPageSource } from "../adapter/types.ts"
import type { MarkdownOptions } from "../markdown/options.ts"
import { checkMdxPages, mdxMetaSource } from "../scan/markdown-pages.ts"
import { scanPages } from "../scan/pages.ts"
import type { RouteRecord } from "../scan/types.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import type { HamurContext } from "./context.ts"
import { mdxModule, mdxStep } from "./mdx.ts"
import { withChain } from "./transform-chain.ts"
import { createContext } from "./context.ts"
import { kitState } from "../kit/context.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"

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
    plugins: withChain([mdxStep(hamur)], [], { target: "server", dev: false, rootDir: root }),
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

test("the page module drops MDX's default export for the adapter's and writes meta as a page file would", async () => {
  const given = await app({ "app/pages/guide.mdx": GUIDE }, { routes: ["app/pages/guide.mdx"] })
  const code = await mdxModule(given.hamur, given.file("app/pages/guide.mdx"), GUIDE, false)
  expect(code).not.toContain("export default function MDXContent(")
  expect(code).toContain("\nfunction MDXContent(")
  expect(code).toContain('\nexport const meta = { section: "guides", layout: "docs" };\n')
  expect(code).toContain("react/jsx-runtime")
  expect(code.trimEnd().endsWith(`export const pageSource = ${JSON.stringify(given.pages[0])};`)).toBe(true)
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

test("with app/mdx-components.tsx every MDX module imports its useMDXComponents, and the step's version is that file", async () => {
  const provider =
    'import { createElement } from "react";\nexport function useMDXComponents() {\n  return { h2: (props) => createElement("h2", { ...props, "data-provided": "" }) };\n}\n'
  const page = "# One\n\n## Two\n"
  const without = await app({ "app/pages/a.mdx": page }, { routes: ["app/pages/a.mdx"] })
  expect(await mdxModule(without.hamur, without.file("app/pages/a.mdx"), page, false)).not.toContain("useMDXComponents")
  expect(mdxStep(without.hamur).version!("", "")).toBe("")
  const given = await app(
    { "app/pages/a.mdx": page, "app/mdx-components.tsx": provider, "entry.ts": RENDER("./app/pages/a.mdx", "Page") },
    { routes: ["app/pages/a.mdx"] },
  )
  const code = await mdxModule(given.hamur, given.file("app/pages/a.mdx"), page, false)
  expect(code).toContain("useMDXComponents as _provideComponents")
  expect(code).toContain(JSON.stringify(given.file("app/mdx-components.tsx")))
  expect(mdxStep(given.hamur).version!("", "")).toBe(given.file("app/mdx-components.tsx"))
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

test("without @mdx-js/mdx in the app the build fails with the line to install it", async () => {
  const given = await app({ "app/pages/guides/intro.mdx": "# Intro\n" }, { installed: false })
  await expect(mdxModule(given.hamur, given.file("app/pages/guides/intro.mdx"), "# Intro\n", false)).rejects.toThrow(
    new Error(
      "app/pages/guides/intro.mdx is MDX; it needs @mdx-js/mdx in the app. Install it with: bun add -d @mdx-js/mdx@^3.1.1",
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
    new Error("app/pages/x.mdx:1: frontmatter must be a mapping (got array)"),
  )
  const broken = "---\ntitle: X\n---\n\n# X\n\nText {1 +}\n"
  const error = await mdxModule(given.hamur, file, broken, false).catch((caught: Error) => caught)
  expect((error as Error).message).toMatch(
    /^app\/pages\/x\.mdx\(7,\d+\): error: Could not parse expression with acorn$/,
  )
})

const FAKE_ADAPTER = (mdx: string) =>
  `export default { name: "fake", contract: 1, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: []${mdx} };`

test("an app with an .mdx page scans it as a route, and typegen declares .mdx imports when the adapter has mdx", async () => {
  const fake = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/layouts/docs.ts": `export default (props) => props.children;`,
    "app/pages/guide.mdx": "---\nlayout: docs\n---\n\n# Guide\n",
  })
  fakes.push(fake)
  await fake.write(
    "node_modules/@hamur/adapter-fake/adapter.js",
    FAKE_ADAPTER(`, mdx: { jsxImportSource: "react", page: () => "export default MDXContent;" }`),
  )
  const hamur = await createContext({ rootDir: fake.root })
  const guide = hamur.routes.find((route) => route.path === "/guide")
  expect(guide?.file).toBe(join(fake.root, "app/pages/guide.mdx"))
  const types = await Bun.file(join(fake.root, ".hamur/types/markdown.d.ts")).text()
  expect(types).toContain('declare module "*.mdx" {')
  expect(types).toContain(
    "export const markdownPage: { frontmatter: Record<string, unknown>; headings: MdHeading[]; toc: TocLink[] };",
  )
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

test("hamur:mdx leaves an .mdx file to a plugin that loaded it and to a transform whose filter names it", async () => {
  const given = await app({ "app/a.mdx": "# A\n" })
  const file = given.file("app/a.mdx")
  const step = mdxStep(given.hamur)
  expect(step.sees(file, "file", false)).toBe(true)
  expect(step.sees(file, "file", true)).toBe(false)
  expect(step.sees(given.file("app/a.md"), "file", false)).toBe(false)
  kitState(given.hamur).transforms.push({ name: "vite:mdx", filter: { id: /\.mdx$/ }, transform: () => undefined })
  expect(step.sees(file, "file", false)).toBe(false)
})
