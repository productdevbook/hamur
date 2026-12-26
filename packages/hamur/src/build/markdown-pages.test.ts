import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rename, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import type { MarkdownSource } from "../adapter/types.ts"
import { markdownPageCode } from "../adapter/markdown.ts"
import { readImportSources } from "../config/imports.ts"
import { configValue } from "../config/tree.ts"
import { configSource } from "../config/use.ts"
import { assetPlugin } from "./assets.ts"
import type { HamurContext, HamurHooks } from "./context.ts"
import { createHooks, type Hooks } from "../hooks/index.ts"
import { addBuildLogSink } from "../log/index.ts"
import { globalCssImports } from "./module-parts.ts"
import { addHighlightLanguage } from "../kit/markdown.ts"
import { kitState, withHamur } from "../kit/context.ts"
import {
  checkHighlightLanguages,
  COMPONENT_CHUNKS,
  componentChunksModule,
  DOCUMENT_LIST,
  documentListFor,
  markdownComponentFiles,
  markdownComponentsModule,
  markdownImportModule,
  markdownPageModule,
  markdownPagePlugin,
  markdownProseModule,
} from "./markdown-pages.ts"
import { queryPlugin } from "./query.ts"
import { createVfs } from "./vfs.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function page(
  source: string,
  markdown: { html?: boolean } = {},
  files: Record<string, string> = {},
  hooks?: Hooks<HamurHooks>,
): Promise<{ module: string; seen: MarkdownSource[]; root: string; hamur: HamurContext }> {
  const root = await mkdtemp(join(tmpdir(), "hamur-md-page-"))
  dirs.push(root)
  await mkdir(join(root, "app/pages"), { recursive: true })
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(root, path, ".."), { recursive: true })
    await writeFile(join(root, path), content)
  }
  const file = join(root, "app/pages/about.md")
  await writeFile(file, source)
  const seen: MarkdownSource[] = []
  const hamur = {
    options: { rootDir: root, srcDir: join(root, "app"), layers: [], buildDir: join(root, ".hamur"), markdown },
    ...(hooks ? { hooks } : {}),
    adapter: {
      name: "test",
      extensions: [".tsx"],
      markdownComponent: {
        module: (input: MarkdownSource) => (
          seen.push(input),
          { contents: `export default ${JSON.stringify(input.document.title)};\n`, extension: ".js" }
        ),
      },
    },
  } as unknown as HamurContext
  return { module: await markdownPageModule(hamur, file), seen, root, hamur }
}

test("the page module re-exports the adapter's component and exports meta from frontmatter layout and meta", async () => {
  const { module, seen, root } = await page(
    "---\ntitle: About us\nlayout: wide\nmeta:\n  section: guide\n  keepalive: true\n---\n\n# About\n\nText.\n",
  )
  const from = /^export \{ default \} from ("[^"]+");$/m.exec(module)?.[1]
  expect(from).toBeDefined()
  const generated = JSON.parse(from!) as string
  expect(generated.startsWith("../../.hamur/markdown/about-")).toBe(true)
  expect(await readFile(join(root, "app/pages", generated), "utf8")).toBe('export default "About us";\n')
  expect(module).toContain('export const meta = { section: "guide", keepalive: true, layout: "wide" };\n')
  expect(module).toContain(
    `export const markdownPage = ${JSON.stringify({
      frontmatter: { title: "About us", layout: "wide", meta: { section: "guide", keepalive: true } },
      headings: [{ depth: 1, id: "about", text: "About" }],
      toc: [],
    })};\n`,
  )
  expect(seen).toHaveLength(1)
  expect(seen[0]!.file).toBe(join(root, "app/pages/about.md"))
  expect(seen[0]!.components).toEqual({})
  expect(seen[0]!.document.ast).toEqual(["root", {}, ["h1", { id: "about" }, "About"], ["p", {}, "Text."]])
})

test("a page without layout or meta exports an empty meta, and its head falls back to the first h1", async () => {
  const { module, seen } = await page("# Hello\n\nBody.\n")
  expect(module).toContain("export const meta = {};\n")
  expect(markdownPageCode(seen[0]!)).toEqual({
    imports: "",
    value: '["root",{},["h1",{"id":"hello"},"Hello"],["p",{},"Body."]]',
    props: "{ value }",
    head: '{"title":"Hello"}',
  })
})

test("frontmatter title and description become the head; the AST is safe inside a script block", async () => {
  const { seen } = await page("---\ntitle: T\ndescription: D\n---\n\n`</script>`\n")
  const { value, head } = markdownPageCode(seen[0]!)
  expect(head).toBe('{"title":"T","meta":[{"name":"description","content":"D"}]}')
  expect(value).not.toContain("</script>")
  expect(JSON.parse(value)).toEqual(["root", {}, ["p", {}, ["code", {}, "</script>"]]])
})

test("meta.head.title with a frontmatter title fails, naming the file", async () => {
  await expect(page("---\ntitle: T\nmeta:\n  head:\n    title: X\n---\n\n# A\n")).rejects.toThrow(
    "app/pages/about.md: HAMUR_E1115 set the title in frontmatter title or in meta.head.title, not both",
  )
})

test("a meta.head.meta description entry with a frontmatter description fails, naming the file", async () => {
  const source =
    "---\ndescription: D\nmeta:\n  head:\n    meta:\n      - name: description\n        content: X\n---\n\n# A\n"
  await expect(page(source)).rejects.toThrow(
    "app/pages/about.md: HAMUR_E1115 set the description in frontmatter description or in meta.head.meta, not both",
  )
})

test("frontmatter title and description beside meta.head tags and links build, each pushed once", async () => {
  const { module, seen } = await page(
    "---\ntitle: T\ndescription: D\nmeta:\n  head:\n    meta:\n      - property: og:type\n        content: website\n    link:\n      - rel: canonical\n        href: https://example.com/about\n---\n\n# A\n",
  )
  expect(module).toContain('"property":"og:type"')
  expect(module).toContain('"rel":"canonical"')
  expect(markdownPageCode(seen[0]!).head).toBe('{"title":"T","meta":[{"name":"description","content":"D"}]}')
})

test("frontmatter meta.head with a title keeps the first h1 out of the pushed head", async () => {
  const { module, seen } = await page("---\nmeta:\n  head:\n    title: From meta\n---\n\n# Heading\n")
  expect(module).toContain('export const meta = { head: {"title":"From meta"} };\n')
  expect(markdownPageCode(seen[0]!).head).toBeUndefined()
})

test("config markdown.html keeps html nodes and passes the core's trustedHTML, imported by file, as raw", async () => {
  const kept = await page("<div>x</div>\n", { html: true })
  expect(kept.seen[0]!.html).toBe(true)
  const code = markdownPageCode(kept.seen[0]!)
  expect(code.props).toBe("{ value, raw: trustedHTML }")
  expect(code.imports).toBe(
    `import { trustedHTML } from ${JSON.stringify(posix(join(import.meta.dir, "../app/trusted.ts")))};\n`,
  )
  expect(kept.seen[0]!.document.ast).toEqual(["root", {}, ["html", {}, "<div>x</div>\n"]])
  expect((await page("# A\n")).seen[0]!.html).toBe(false)
})

test("a page's component nodes resolve to app/components/content/<PascalName>, imported by name into MarkdownTree's components; a missing one warns", async () => {
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  const { seen, root, hamur } = await page(
    '::alert{type="info"}\nHi :my-badge[New] and :gone[x]\n::\n',
    {},
    {
      "app/components/content/Alert.tsx": "export default () => null;\n",
      "app/components/content/MyBadge.tsx": "export default () => null;\n",
      "app/components/Other.tsx": "export default () => null;\n",
    },
  ).finally(remove)
  expect(seen[0]!.components).toEqual({
    alert: join(root, "app/components/content/Alert.tsx"),
    "my-badge": join(root, "app/components/content/MyBadge.tsx"),
  })
  expect(lines.filter((line) => line.includes("no component"))).toEqual([
    "app/pages/about.md: " + diagnostic("HAMUR_W1223", 'no component for "gone" (app/components/content/Gone.<ext>)'),
  ])
  const code = markdownPageCode(seen[0]!)
  expect(code.imports).toBe(
    `import MarkdownComponent0 from ${JSON.stringify(join(root, "app/components/content/Alert.tsx"))};\nimport MarkdownComponent1 from ${JSON.stringify(join(root, "app/components/content/MyBadge.tsx"))};\n`,
  )
  expect(code.props).toBe('{ value, components: { "alert": MarkdownComponent0, "my-badge": MarkdownComponent1 } }')
  const alert = join(root, "app/components/content/Alert.tsx")
  const badge = join(root, "app/components/content/MyBadge.tsx")
  expect(await markdownComponentFiles(hamur)).toEqual([
    { name: "alert", file: alert },
    { name: "my-badge", file: badge },
  ])
  const scripts = { ...hamur, options: { ...hamur.options, app: { scripts: true } } } as HamurContext
  expect(await markdownComponentsModule(scripts, "client")).toBe(
    `export default {\n  "alert": () => import(${JSON.stringify(alert)}),\n  "my-badge": () => import(${JSON.stringify(badge)}),\n};\n`,
  )
  expect(await markdownComponentsModule(scripts, "server")).toBe(
    `export default {\n  "alert": Object.assign(() => import(${JSON.stringify(alert)}), { file: "app/components/content/Alert.tsx" }),\n  "my-badge": Object.assign(() => import(${JSON.stringify(badge)}), { file: "app/components/content/MyBadge.tsx" }),\n};\n`,
  )
  const still = { ...hamur, options: { ...hamur.options, app: { scripts: false } } } as HamurContext
  expect(await markdownComponentsModule(still, "client")).toBe("export default {};\n")
})

test("a schema file never shares a name with a component, and two components with one name are still an error", async () => {
  const empty = "export default () => null;\n"
  const { hamur, root } = await page(
    "# Hi\n",
    {},
    { "app/components/content/Alert.props.tsx": empty, "app/components/content/AlertProps.tsx": empty },
  )
  const file = join(root, "app/components/content/AlertProps.tsx")
  expect(await markdownComponentFiles(hamur)).toEqual([{ name: "alert-props", file }])
  await writeFile(join(root, "app/components/content/alert-props.tsx"), empty)
  await expect(markdownComponentFiles(hamur)).rejects.toThrow("AlertProps")
})

/** The client build of `page.ts` beside `#hamur/component-chunks`, over an app with two styled components. */
async function componentBuild(files: Record<string, string>, plugin: Bun.BunPlugin) {
  const { root, hamur } = await page(
    "# Hi\n",
    {},
    {
      "app/components/content/Alert.tsx": 'import "./alert.css";\nexport default "ALERT_MARK";\n',
      "app/components/content/alert.css": ".alert { color: red }\n",
      "app/components/content/Badge.tsx": 'import "./badge.css";\nexport default "BADGE_MARK";\n',
      "app/components/content/badge.css": ".badge { color: red }\n",
      "page.css": ".page { color: red }\n",
      ...files,
    },
  )
  const app = { ...hamur, options: { ...hamur.options, app: { scripts: true } } } as HamurContext
  const vfs = createVfs({ buildDir: join(root, ".hamur"), rootDir: root })
  vfs.set(DOCUMENT_LIST, (target, _module, build) => markdownComponentsModule(app, target, build))
  vfs.set(COMPONENT_CHUNKS, (_target, _module, build) => componentChunksModule(app, build))
  const result = await Bun.build({
    entrypoints: [COMPONENT_CHUNKS, join(root, "page.ts")],
    root,
    outdir: join(root, "out"),
    target: "browser",
    splitting: true,
    metafile: true,
    plugins: [plugin, vfs.plugin("client")],
    throw: false,
  })
  expect(result.logs.filter((log) => log.level === "error").map(String)).toEqual([])
  expect(result.success).toBe(true)
  const outputs = Object.entries(result.metafile!.outputs).flatMap(([path, output]) =>
    output.entryPoint !== undefined && path.endsWith(".js")
      ? [{ path, output, name: basename(output.entryPoint) }]
      : [],
  )
  const own = outputs.find(({ name }) => name === "page.ts")!
  const read = (path: string) => readFile(join(root, "out", path), "utf8")
  return {
    entries: outputs.map(({ name }) => name).toSorted(),
    code: await read(own.path),
    css: own.output.cssBundle === undefined ? "" : await read(own.output.cssBundle),
  }
}

/** Loads `late.ts`, the module between the page and the list, once `before` is done. */
const lateLoad = (before: (args: Bun.OnLoadArgs) => Promise<void>): Bun.BunPlugin => ({
  name: "late",
  setup(build) {
    build.onLoad({ filter: /late\.ts$/ }, async (args) => {
      await before(args)
      return { contents: await readFile(args.path, "utf8"), loader: "ts" }
    })
  },
})
const LISTED = {
  "page.ts": 'import list from "./late.ts";\nimport "./page.css";\nconsole.log(list);\n',
  "late.ts": `export { default } from "${DOCUMENT_LIST}";\n`,
}

test("the entry of the component chunks waits until every other module is parsed, so it sees a list that loads late", async () => {
  const { entries, code, css } = await componentBuild(
    LISTED,
    lateLoad(() => Bun.sleep(200)),
  )
  expect(entries).toEqual(["Alert.tsx", "Badge.tsx", "component-chunks", "page.ts"])
  expect(code).toContain('__hamur_import("#hamur-chunk/component/alert")')
  expect(code).toContain('__hamur_import("#hamur-chunk/component/badge")')
  expect(css).toContain(".page")
  expect(css).not.toContain(".alert")
  expect(css).not.toContain(".badge")
})

test("a build that does not load the list gets no component chunk", async () => {
  const { entries } = await componentBuild(
    { ...LISTED, "late.ts": "export default {};\n" },
    lateLoad(() => Bun.sleep(200)),
  )
  expect(entries).toEqual(["component-chunks", "page.ts"])
})

test("a list that another waiting module imports still reaches every component", async () => {
  const { entries } = await componentBuild(
    LISTED,
    lateLoad((args) => args.defer()),
  )
  expect(entries).toEqual(["Alert.tsx", "Badge.tsx", "component-chunks", "page.ts"])
})

test("the adapter of an island library gets the empty list, every other importer the app's", async () => {
  const { root, hamur } = await page("# Hi\n")
  const list = "#hamur/markdown-components"
  const packages = { vue: "adapter-vue", react: "adapter-react" }
  for (const name of Object.values(packages))
    await Bun.write(join(root, "node_modules/@hamur", name, "package.json"), JSON.stringify({ name: `@hamur/${name}` }))
  const importer = (name: string) => join(root, "node_modules/@hamur", name, "src/markdown.ts")
  const hosting = {
    ...hamur,
    options: { ...hamur.options, framework: "react" },
    islandLibraries: [{ name: "vue" }],
  } as unknown as HamurContext
  expect(documentListFor(hosting, list, importer(packages.vue))).toBe("#hamur/no-markdown-components")
  expect(documentListFor(hosting, list, importer(packages.react))).toBe(list)
  expect(documentListFor(hosting, list, join(root, "app/pages/index.tsx"))).toBe(list)
  expect(documentListFor(hosting, list, "#hamur/routes")).toBe(list)
  expect(documentListFor(hosting, "#hamur/markdown-prose", importer(packages.vue))).toBe("#hamur/markdown-prose")
})

test("a <Name>.props file in app/components/content is no component", async () => {
  const { root, hamur } = await page(
    "# Hi\n",
    {},
    {
      "app/components/content/Alert.tsx": "export default () => null;\n",
      "app/components/content/Alert.props.ts": "export const props = {};\n",
    },
  )
  expect(await markdownComponentFiles(hamur)).toEqual([
    { name: "alert", file: join(root, "app/components/content/Alert.tsx") },
  ])
})

test("a Prose<Tag> file is a page component and in #hamur/markdown-prose, not a Markdown component loaded by name; a name that is no Markdown element fails", async () => {
  const { seen, root, hamur } = await page(
    "# Hi\n",
    {},
    {
      "app/components/content/ProseA.tsx": "export default () => null;\n",
      "app/components/content/Alert.tsx": "export default () => null;\n",
    },
  )
  const file = join(root, "app/components/content/ProseA.tsx")
  expect(seen[0]!.components).toEqual({ ProseA: file })
  expect(markdownPageCode(seen[0]!).props).toBe('{ value, components: { "ProseA": MarkdownComponent0 } }')
  expect(await markdownProseModule(hamur)).toBe(
    `import Prose0 from ${JSON.stringify(file)};\nexport const prose = {\n  get "ProseA"() { return Prose0 },\n};\n`,
  )
  expect(await markdownComponentFiles(hamur)).toEqual([
    { name: "alert", file: join(root, "app/components/content/Alert.tsx") },
  ])
  const wrong = await page(
    "# Hi\n",
    {},
    { "app/components/content/ProseFoo.tsx": "export default () => null;\n" },
  ).catch((error: Error) => error)
  expect((wrong as Error).message).toBe(
    `app/components/content/ProseFoo.tsx: ${diagnostic("HAMUR_E1134", '"foo" is not a Markdown element; a Markdown component is named in kebab case in Markdown and in PascalCase here (Foo.tsx)')}`,
  )
})

async function imported(files: Record<string, string>, markdown: { html?: boolean } = {}) {
  const root = await mkdtemp(join(tmpdir(), "hamur-md-import-"))
  dirs.push(root)
  for (const [name, text] of Object.entries(files)) {
    await mkdir(join(root, name, ".."), { recursive: true })
    await writeFile(join(root, name), text)
  }
  const hamur = {
    options: {
      rootDir: root,
      srcDir: join(root, "app"),
      layers: [],
      buildDir: join(root, ".hamur"),
      markdown,
    },
    routes: [],
    adapter: { name: "test", extensions: [".tsx"] },
  } as unknown as HamurContext
  return { hamur, root }
}

const POST =
  "---\ntitle: Hello\ntags: [a, b]\n---\n\n# Hello post\n\nIntro.\n\n<!--more-->\n\n## Second\n\nBody.\n\n<aside>raw</aside>\n"

async function evaluate(hamur: HamurContext, file: string) {
  const path = join(hamur.options.rootDir, "module.mjs")
  await writeFile(path, await markdownImportModule(hamur, file))
  return (await import(path)) as {
    default: Record<string, unknown>
    ast: unknown[]
    frontmatter: Record<string, unknown>
    headings: { id: string }[]
    html: string
  }
}

test("the import module exports the AST, frontmatter, headings and rendered html, and a default document with the same values", async () => {
  const { hamur, root } = await imported({ "post.md": POST })
  const module = await evaluate(hamur, join(root, "post.md"))
  expect(module.frontmatter).toEqual({ title: "Hello", tags: ["a", "b"] })
  expect(module.headings.map((heading) => heading.id)).toEqual(["hello-post", "second"])
  expect(module.html).toContain('<h1 id="hello-post">Hello post</h1>')
  expect(module.html).toContain('<h2 id="second">Second</h2>')
  expect(module.default.html).toBe(module.html)
  expect(module.default.ast).toBe(module.ast)
  expect(module.default.title).toBe("Hello")
  expect(module.default.headings).toBe(module.headings)
  expect(module.default.excerpt).toEqual(["root", {}, ["h1", { id: "hello-post" }, "Hello post"], ["p", {}, "Intro."]])
})

test("raw HTML in the source is kept in html only with markdown.html", async () => {
  const off = await imported({ "post.md": POST })
  expect((await evaluate(off.hamur, join(off.root, "post.md"))).html).not.toContain("<aside>raw</aside>")
  const on = await imported({ "post.md": POST }, { html: true })
  expect((await evaluate(on.hamur, join(on.root, "post.md"))).html).toContain("<aside>raw</aside>")
})

test("a frontmatter error names the file", async () => {
  const { hamur, root } = await imported({ "post.md": "---\n- a\n---\n\nx\n" })
  await expect(markdownImportModule(hamur, join(root, "post.md"))).rejects.toThrow(
    "post.md:1: HAMUR_E1317 frontmatter must be a mapping (got array)",
  )
})

test("a Markdown transform takes the import only on its own target", async () => {
  const { hamur, root } = await imported({
    "post.md": POST,
    "entry.ts": 'export { headings } from "./post.md"',
  })
  const transform = () => 'export const headings = ["custom-heading"]'
  kitState(hamur).transforms.push({ name: "custom", filter: { id: /\.md$/ }, target: "client", transform })
  for (const target of ["server", "client"] as const) {
    const result = await Bun.build({
      entrypoints: [join(root, "entry.ts")],
      target: target === "client" ? "browser" : "bun",
      plugins: [
        markdownPagePlugin(hamur, target),
        {
          name: "custom",
          setup(build) {
            build.onLoad({ filter: /\.md$/ }, () => ({ contents: transform(), loader: "js" }))
          },
        },
      ],
    })
    const code = await result.outputs.find((output) => output.kind === "entry-point")!.text()
    expect(code).toContain(target === "client" ? "custom-heading" : "hello-post")
  }
})

test("Bun.build loads an .md import through the plugin, ?raw gives the source and type text keeps it", async () => {
  const { hamur, root } = await imported({
    "post.md": POST,
    "entry.ts": [
      `import post, { headings, html } from "./post.md";`,
      `import source from "./post.md?raw";`,
      `import text from "./text.ts";`,
      `console.log(JSON.stringify([post.title, headings.length, html, source, text]));`,
    ].join("\n"),
    "text.ts": `import text from "./post.md" with { type: "text" };\nexport default text;\n`,
  })
  const result = await Bun.build({
    entrypoints: [join(root, "entry.ts")],
    outdir: join(root, "out"),
    target: "bun",
    plugins: [queryPlugin(hamur, async (file) => file, "server"), markdownPagePlugin(hamur, "server")],
  })
  expect(result.success).toBe(true)
  const output = await Bun.$`${process.execPath} ${join(root, "out/entry.js")}`.text()
  const [title, count, html, source, text] = JSON.parse(output) as [string, number, string, string, string]
  expect([title, count]).toEqual(["Hello", 2])
  expect(html).toContain('<h1 id="hello-post">')
  expect(source).toBe(POST)
  expect(text).toBe(POST)
})

const text = (value: string) => [...value].map((char) => char.charCodeAt(0))
const PNG = new Uint8Array([
  0x89,
  ...text("PNG"),
  0x0d,
  0x0a,
  0x1a,
  0x0a,
  0,
  0,
  0,
  13,
  ...text("IHDR"),
  0,
  0,
  0,
  30,
  0,
  0,
  0,
  20,
  8,
  6,
  0,
  0,
  0,
])

async function withImages(files: Record<string, string>, extra: { routes?: unknown[] } = {}) {
  const root = await mkdtemp(join(tmpdir(), "hamur-md-image-"))
  dirs.push(root)
  for (const [name, content] of Object.entries(files)) {
    await mkdir(join(root, name, ".."), { recursive: true })
    await writeFile(join(root, name), content)
  }
  await writeFile(join(root, "x.png"), PNG)
  const config = files["hamur.config.ts"] === undefined ? undefined : join(root, "hamur.config.ts")
  const modules =
    config === undefined
      ? []
      : (
          await configValue(configSource((await import(config)).default)!, {
            mode: "production",
            command: "build",
            dev: false,
            test: true,
          })
        ).use
  if (config !== undefined) await readImportSources(config)
  const hamur = {
    options: {
      rootDir: root,
      srcDir: join(root, "app"),
      layers: [],
      buildDir: join(root, ".hamur"),
      markdown: {},
      build: { assetsInclude: [] },
      modules,
      framework: "test",
      site: {},
    },
    routes: extra.routes ?? [],
    adapter: {
      name: "test",
      extensions: [".tsx"],
      markdownComponent: {
        module: (source: MarkdownSource) => ({
          contents: `${markdownPageCode(source).imports}export default ${markdownPageCode(source).value};\n`,
          extension: ".js",
        }),
      },
    },
  } as unknown as HamurContext
  return { hamur, root }
}

async function run(hamur: HamurContext, entry: string): Promise<unknown> {
  const root = hamur.options.rootDir
  const result = await Bun.build({
    entrypoints: [join(root, entry)],
    outdir: join(root, "out"),
    target: "bun",
    plugins: [
      queryPlugin(hamur, async (file) => file, "server"),
      assetPlugin(hamur, "test-assets", async (file) => `/assets/${basename(file)}`),
      markdownPagePlugin(hamur, "server"),
    ],
  })
  expect(result.success).toBe(true)
  return JSON.parse(await Bun.$`${process.execPath} ${join(root, "out", entry.replace(/\.[^.]+$/, ".js"))}`.text())
}

const IMAGE_POST = "# Post\n\nText\n\n![a](./x.png)\n"
const IMG = '<img src="/assets/x.png" alt="a" width="30" height="20" loading="lazy" decoding="async" />'

test("an .md import writes a relative image's asset URL, size, loading and decoding into ast and html", async () => {
  const { hamur } = await withImages({
    "post.md": IMAGE_POST,
    "entry.ts": `import post, { html } from "./post.md";\nconsole.log(JSON.stringify([html, post.html, post.ast]));`,
  })
  const [html, defaultHtml, ast] = (await run(hamur, "entry.ts")) as [string, string, unknown[]]
  expect(html).toContain(IMG)
  expect(defaultHtml).toBe(html)
  expect(JSON.stringify(ast)).toContain(
    '["img",{"src":"/assets/x.png","alt":"a","width":30,"height":20,"loading":"lazy","decoding":"async"}]',
  )
})

test("a Markdown page's component gets the same image props through the generated module", async () => {
  const { hamur, root } = await withImages({ "app/pages/post.md": IMAGE_POST })
  await rename(join(root, "x.png"), join(root, "app/pages/x.png"))
  const module = await markdownPageModule(hamur, join(root, "app/pages/post.md"))
  await writeFile(join(root, "app/pages/post.page.mjs"), module)
  await writeFile(
    join(root, "entry.ts"),
    `import ast from "./app/pages/post.page.mjs";\nconsole.log(JSON.stringify(ast));`,
  )
  expect(JSON.stringify(await run(hamur, "entry.ts"))).toContain(
    '["img",{"src":"/assets/x.png","alt":"a","width":30,"height":20,"loading":"lazy","decoding":"async"}]',
  )
})

test("with @hamur/image installed the URL comes from its getSizes", async () => {
  const { hamur } = await withImages({
    "post.md": IMAGE_POST,
    "entry.ts": `import { html } from "./post.md";\nconsole.log(JSON.stringify(html));`,
    "node_modules/@hamur/image/package.json": JSON.stringify({
      name: "@hamur/image",
      type: "module",
      exports: { ".": "./index.js", "./test": "./test.js" },
    }),
    "node_modules/@hamur/image/index.js": `import { defineModule } from ${JSON.stringify(join(import.meta.dir, "../kit/index.ts"))};\nexport default defineModule({ meta: { name: "image" } });\n`,
    "node_modules/@hamur/image/test.js": `export const getSizes = (meta) => ({ src: "/img" + meta.src, width: meta.width, height: meta.height });\n`,
    "hamur.config.ts": `import image from "@hamur/image";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ use: [image()] }));\n`,
  })
  expect(await run(hamur, "entry.ts")).toContain(
    '<img src="/img/assets/x.png" alt="a" width="30" height="20" loading="lazy" decoding="async" />',
  )
})

test("a missing image fails with the file, the line and the path as written", async () => {
  const { hamur, root } = await withImages({ "post.md": "# Post\n\nText\n![a](./gone.png)\n" })
  await expect(markdownImportModule(hamur, join(root, "post.md"))).rejects.toThrow(
    "post.md:4: HAMUR_E1433 image ./gone.png not found",
  )
  await expect(markdownPageModule(hamur, join(root, "post.md"))).rejects.toThrow(
    "post.md:4: HAMUR_E1433 image ./gone.png not found",
  )
})

test("a relative link to a Markdown page becomes that page's path, other links stay", async () => {
  const files = { "a.md": "[o](./other.md#x) [n](./none.md) [e](https://x.dev/o.md) [p](./b)\n", "other.md": "x\n" }
  const { hamur } = await withImages(files)
  const target = hamur.options.rootDir
  ;(hamur as unknown as { routes: unknown[] }).routes = [
    { file: join(target, "other.md"), path: "/other", children: [] },
  ]
  const seen: MarkdownSource[] = []
  ;(
    hamur.adapter as unknown as { markdownComponent: { module: (source: MarkdownSource) => unknown } }
  ).markdownComponent.module = (source) => (seen.push(source), { contents: "export default 1;\n", extension: ".js" })
  await markdownPageModule(hamur, join(target, "a.md"))
  const hrefs = (seen[0]!.document.ast[2] as unknown[])
    .filter((node) => Array.isArray(node))
    .map((node) => (node as [string, { href: string }])[1].href)
  expect(hrefs).toEqual(["/other#x", "./none.md", "https://x.dev/o.md", "./b"])
})

test("a page's fences are coloured by the tokenizer, and the html flag stays off", async () => {
  const { seen } = await page("```ts\nx\n```\n")
  expect(seen[0]!.html).toBe(false)
  expect(seen[0]!.document.ast).toEqual([
    "root",
    {},
    ["pre", { language: "ts" }, ["code", {}, ["span", { class: "line" }, "x"], "\n"]],
  ])
})

test("the markdown:highlight hook's result is in the AST, and the HTML it returns is rendered under markdown.html false", async () => {
  const hooks = createHooks<HamurHooks>()
  hooks.hook("markdown:highlight", (block) => (block.language === "ts" ? `<b>${block.code}</b>` : undefined))
  hooks.hook("markdown:highlight", (block) =>
    block.language === "css" ? ["span", { class: "mine" }, block.code] : undefined,
  )
  const { seen, hamur, root } = await page("```ts\nx\n```\n\n```css\ny\n```\n\n```cobol\nz\n```\n", {}, {}, hooks)
  expect(seen[0]!.html).toBe(true)
  expect(seen[0]!.document.ast).toEqual([
    "root",
    {},
    ["pre", { language: "ts" }, ["code", {}, ["html", { text: "x\n" }, "<b>x\n</b>"]]],
    ["pre", { language: "css" }, ["code", {}, ["span", { class: "mine" }, "y\n"]]],
    ["pre", { language: "cobol" }, ["code", {}, "z\n"]],
  ])
  const module = await markdownImportModule(hamur, join(root, "app/pages/about.md"))
  expect(module).toContain(
    `export const html = ${JSON.stringify('<pre><code class="language-ts"><b>x\n</b></code></pre><pre><code class="language-css"><span class="mine">y\n</span></code></pre><pre><code class="language-cobol">z\n</code></pre>')};`,
  )
})

test("a pre node with a style from the hook makes the page write html nodes, and one without does not", async () => {
  const styled = createHooks<HamurHooks>()
  styled.hook("markdown:highlight", (block) => [
    "pre",
    { class: "shiki", style: "background:#fff" },
    ["code", {}, block.code],
  ])
  expect((await page("```ts\nx\n```\n", {}, {}, styled)).seen[0]!.html).toBe(true)
  const plain = createHooks<HamurHooks>()
  plain.hook("markdown:highlight", (block) => ["pre", { class: "shiki" }, ["code", {}, block.code]])
  expect((await page("```ts\nx\n```\n", {}, {}, plain)).seen[0]!.html).toBe(false)
})

test("a configured theme is in the global CSS although no Markdown was parsed, and highlight false leaves it out", async () => {
  const { hamur, root } = await page("Plain text.\n")
  const options = hamur.options as { css: string[]; markdown: { highlight?: unknown } }
  options.css = ["/app/app.css"]
  expect(globalCssImports(hamur)).toEqual(['import "/app/app.css";'])
  options.markdown.highlight = { theme: { light: "github-light", dark: "github-dark" } }
  const file = join(root, ".hamur/markdown/highlight.css")
  expect(globalCssImports(hamur)).toEqual(['import "/app/app.css";', `import ${JSON.stringify(file)};`])
  expect(await readFile(file, "utf8")).toContain("--tok-keyword: #cf222e;")
  options.markdown.highlight = false
  expect(globalCssImports(hamur)).toEqual(['import "/app/app.css";'])
})

test("langs and excludeLangs name built-in or module languages, checked once modules have run", async () => {
  const { hamur } = await page("Plain text.\n")
  const options = hamur.options as { markdown: { highlight?: unknown } }
  options.markdown.highlight = { langs: ["ts", "mini"] }
  expect(() => checkHighlightLanguages(hamur)).toThrow(
    'HAMUR_E1432 markdown.highlight.langs[1] "mini" is not a tokenizer language (have: ts, tsx,',
  )
  await withHamur(hamur, async () => addHighlightLanguage({ name: "mini", aliases: ["mn"], tokenize: () => [[]] }))
  expect(() => checkHighlightLanguages(hamur)).not.toThrow()
  options.markdown.highlight = { excludeLangs: ["mn", "cobol"] }
  expect(() => checkHighlightLanguages(hamur)).toThrow(
    'HAMUR_E1432 markdown.highlight.excludeLangs[1] "cobol" is not a tokenizer language',
  )
})

test("a module's highlight language colours its fences", async () => {
  const { hamur, root } = await page("Plain text.\n")
  await withHamur(hamur, async () => {
    addHighlightLanguage({
      name: "mini",
      aliases: ["mn"],
      tokenize: (code) =>
        code
          .split("\n")
          .map((line) =>
            line.startsWith("set ")
              ? [{ kind: "keyword" as const, text: "set" }, { text: line.slice(3) }]
              : line === ""
                ? []
                : [{ text: line }],
          ),
    })
    expect(() => addHighlightLanguage({ name: "ts", tokenize: () => [] })).toThrow(
      'addHighlightLanguage "ts" is already registered by an existing language',
    )
    expect(() => addHighlightLanguage({ name: "other", aliases: ["mn"], tokenize: () => [] })).toThrow(
      'addHighlightLanguage "mn" is already registered by an existing language',
    )
    expect(() => addHighlightLanguage({ name: "bad", tokenize: () => [[{ text: "x" }]] })).not.toThrow()
  })
  const file = join(root, "app/pages/mini.md")
  await writeFile(file, "```MN\nset x\n```\n")
  const module = await markdownImportModule(hamur, file)
  expect(module).toContain(
    JSON.stringify([
      "pre",
      { language: "MN" },
      ["code", {}, ["span", { class: "line" }, ["span", { class: "tok-keyword" }, "set"], " x"], "\n"],
    ]),
  )
  await writeFile(file, "```bad\nx\n```\n")
  await expect(markdownImportModule(hamur, file)).rejects.toThrow('the tokens of "bad" must join')
})

test("a Markdown page under a symlinked root, which Bun loads by its real path, builds as the page module, not as an .md import", async () => {
  const real = await mkdtemp(join(tmpdir(), "hamur-md-real-"))
  const root = `${real}-link`
  dirs.push(root, real)
  await symlink(real, root)
  await mkdir(join(root, "app/pages"), { recursive: true })
  const file = join(root, "app/pages/about.md")
  await writeFile(file, "# About\n")
  await writeFile(
    join(root, "entry.ts"),
    `import page, { meta } from ${JSON.stringify(file)};\nconsole.log(JSON.stringify([typeof page, meta]));\n`,
  )
  const hamur = {
    options: {
      rootDir: root,
      srcDir: join(root, "app"),
      layers: [],
      buildDir: join(root, ".hamur"),
      markdown: {},
    },
    routes: [{ file, path: "/about", children: [] }],
    adapter: {
      name: "test",
      extensions: [".tsx"],
      markdownComponent: { module: () => ({ contents: "export default function Page() {}\n", extension: ".js" }) },
    },
  } as unknown as HamurContext
  const result = await Bun.build({
    entrypoints: [join(root, "entry.ts")],
    outdir: join(root, "out"),
    target: "bun",
    plugins: [markdownPagePlugin(hamur, "server")],
  })
  expect(result.success).toBe(true)
  expect(JSON.parse(await Bun.$`${process.execPath} ${join(root, "out/entry.js")}`.text())).toEqual(["function", {}])
})
