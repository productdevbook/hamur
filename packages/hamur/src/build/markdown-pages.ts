import { basename, dirname, extname, join, relative, resolve } from "node:path"
import { importHook, withImportHooks } from "./import-hooks.ts"
import { shownPath } from "../config/errors.ts"
import { buildLogger } from "../log/index.ts"
import { parseMarkdownWith, type MarkdownDocument } from "../markdown/parse.ts"
import { LANGUAGES, tokenizerLanguage } from "../markdown/highlight/languages.ts"
import { hookPre, type HighlightBlock, type HighlightHookResult } from "../markdown/highlight/blocks.ts"
import { hasHook, hookResults } from "../hooks/index.ts"
import { childrenOf, type MdNode } from "../markdown/ast.ts"
import { kitState } from "../kit/context.ts"
import { modulePackages } from "../kit/module.ts"
import { renderMarkdownAst } from "../markdown/render.ts"
import { markdownAssetCode } from "../adapter/markdown.ts"
import { componentName, markdownName, type ComponentEntry } from "../scan/components.ts"
import { transpiledScripts } from "../scan/page-meta.ts"
import { ScanError } from "../scan/pages.ts"
import { MARKDOWN_TAGS } from "../markdown/nodes.ts"
import { isMarkdownPage, markdownPageFiles, markdownPageMeta, metaExport } from "../scan/markdown-pages.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext } from "./context.ts"
import { resolveAsset } from "./assets.ts"
import { markdownPlugins } from "./markdown-plugins.ts"
import { QUERY_NAMESPACE } from "./query.ts"
import { fileLibraries } from "./island-plugins.ts"
import { matches, onTarget } from "./transform-chain.ts"
import { writeGenerated } from "./server-only-pages.ts"
import { importPath, namespacePath, realPath } from "./paths.ts"
import { PROSE_FILE, scanLayeredMarkdownComponents } from "./layers.ts"
import type { BuildTarget, VirtualBuild } from "./vfs.ts"
import { documentChunkKey } from "./islands.ts"
import { appGlobal, chunkPrefix, globalReference } from "../shared/app-id.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"

const RENDER = join(import.meta.dir, "../markdown/render.ts")
const pageFiles = new WeakMap<RouteRecord[], Map<string, string>>()

/**
 * Loads a Markdown page as its page module: the default export of the adapter's `markdownComponent` module over the
 * parsed document, written under `<buildDir>/markdown` so the adapter's compile plugin reads it as a file, and `meta` from frontmatter.
 * Any other `.md` file is an import, loaded as `markdownImportModule` unless a user transform's `filter.id` matches it (that transform then gets the source); `with { type: "text" }` keeps its source text.
 */
export function markdownPagePlugin(hamur: HamurContext, target: BuildTarget): Bun.BunPlugin {
  // Bun loads a file by its real path (`/private/var/…` for a root under `/var/…` on macOS), the routes hold it as the app gave it: each page file by both.
  const pages = (): Map<string, string> => {
    let files = pageFiles.get(hamur.routes)
    if (!files)
      pageFiles.set(
        hamur.routes,
        (files = new Map(
          [...markdownPageFiles(hamur.routes)].flatMap((file): Array<[string, string]> => [
            [realPath(file), file],
            [file, file],
          ]),
        )),
      )
    return files
  }
  const hooks = [
    importHook({
      name: "hamur:markdown-pages",
      filter: { id: /\.md$/ },
      resolve: ({ path, resolveDir, with: attributes }) => {
        if (attributes?.type !== "text") return undefined
        const file = resolveAsset(hamur, path, resolveDir)
        if (!file || pages().has(file)) return undefined
        return { path: namespacePath(hamur.options.rootDir, `${file}?raw`), namespace: QUERY_NAMESPACE }
      },
    }),
  ]
  return withImportHooks(loads(hamur, pages, target), hooks, target)
}

function loads(hamur: HamurContext, pages: () => Map<string, string>, side: BuildTarget): Bun.BunPlugin {
  return {
    name: "hamur-markdown-pages",
    setup(build) {
      // Bun's resolver caches a directory's entries, so a page module written into .hamur/markdown after another was resolved there is not found: every one is written before the build resolves anything.
      const written = new Map<string, Promise<string>>()
      build.onStart(async () => {
        written.clear()
        if (!hamur.adapter.markdownComponent) return
        for (const file of new Set(pages().values())) {
          const module = markdownPageModule(hamur, file)
          module.catch(() => {})
          written.set(file, module)
        }
        await Promise.allSettled(written.values())
      })
      build.onLoad({ filter: /\.md$/, namespace: "file" }, async ({ path }) => {
        const page = pages().get(path)
        if (page === undefined) {
          if (
            kitState(hamur).transforms.some(
              ({ filter, target }) => onTarget(target, side) && filter?.id && matches(filter.id, path),
            )
          )
            return undefined
          return { contents: await markdownImportModule(hamur, path), loader: "js" }
        }
        if (!hamur.adapter.markdownComponent) return undefined
        const module = written.get(page) ?? markdownPageModule(hamur, page)
        written.delete(page)
        return { contents: await module, loader: "js" }
      })
    },
  }
}

/** `import post, { frontmatter, headings, html, ast } from "./post.md"` as a module over the parsed document. */
export async function markdownImportModule(hamur: HamurContext, file: string): Promise<string> {
  const { markdown } = hamur.options
  const { document, assets, hookHtml } = await parseWithAssets(hamur, file)
  const { ast, frontmatter, headings, excerpt, ...rest } = document
  const json = (value: unknown) => JSON.stringify(value)
  const fill = markdownAssetCode(assets, Object.keys(assets).length > 0 ? imageModuleOf(hamur) : undefined)
  const raw = markdown.html === true || hookHtml
  const html = fill ? `renderMarkdownAst(ast, { html: ${raw} })` : json(renderMarkdownAst(ast, { html: raw }))
  return [
    ...(fill ? [fill.imports, `import { renderMarkdownAst } from ${json(importPath(file, RENDER))};`] : []),
    `export const ast = ${fill ? fill.fill(json(ast)) : json(ast)};`,
    `export const frontmatter = ${json(frontmatter)};`,
    `export const headings = ${json(headings)};`,
    `export const html = ${html};`,
    `const excerpt = ${excerpt ? `["root", {}, ...ast.slice(${ast.indexOf(excerpt[2]!)}, ${ast.indexOf(excerpt[2]!) + excerpt.length - 2})]` : "undefined"};`,
    `export default { ...${json(rest)}, ast, frontmatter, headings, excerpt, html };`,
    "",
  ].join("\n")
}

/** The build's `markdown:highlight` hooks as one function, the first result that is not `undefined` winning; `html()` tells whether one returned HTML or a `pre` with a `style`, which the page then writes. */
export function markdownHighlightHook(hamur: HamurContext): {
  hook: ((block: HighlightBlock) => Promise<HighlightHookResult>) | undefined
  html(): boolean
} {
  let html = false
  const hook = hasHook(hamur.hooks, "markdown:highlight")
    ? async (block: HighlightBlock): Promise<HighlightHookResult> => {
        const result = (await hookResults(hamur.hooks, "markdown:highlight", block)).find(
          (value) => value !== undefined,
        )
        if (typeof result === "string" || typeof hookPre(result)?.[1].style === "string") html = true
        return result
      }
    : undefined
  return { hook, html: () => html }
}

/** `markdown.highlight.langs` and `excludeLangs` name built-in languages or ones a module added, so they are checked once modules have run. */
export function checkHighlightLanguages(hamur: HamurContext): void {
  const setting = hamur.options.markdown.highlight
  if (!setting) return
  const extra = kitState(hamur).highlightLanguages
  for (const key of ["langs", "excludeLangs"] as const) {
    ;(setting[key] ?? []).forEach((entry, index) => {
      if (!tokenizerLanguage(entry, extra))
        throw new DiagnosticError(
          "HAMUR_E1432",
          diagnostic("HAMUR_E1432", {
            key,
            index,
            entry: JSON.stringify(entry),
            have: [...LANGUAGES, ...extra].map((language) => language.name).join(", "),
          }),
        )
    })
  }
}

/** `hookHtml`: a `markdown:highlight` hook returned HTML, which the app's own build code wrote, so it is rendered under `markdown.html: false` too. */
async function parseWithAssets(
  hamur: HamurContext,
  file: string,
): Promise<{ document: MarkdownDocument; assets: Record<string, string>; hookHtml: boolean }> {
  const { rootDir, markdown, site } = hamur.options
  const shown = shownPath(rootDir, file)
  const source = await Bun.file(file).text()
  const plugins = markdownPlugins(hamur) ?? {
    remark: [],
    rehype: [],
    warn: (message: string) => buildLogger("markdown").warn(message),
  }
  const highlight = markdownHighlightHook(hamur)
  const document = await parseMarkdownWith(
    "app",
    source,
    { ...markdown, file: shown, ...(site?.url === undefined ? {} : { siteUrl: site.url }) },
    plugins,
    highlight.hook,
    kitState(hamur).highlightLanguages,
  )
  const assets: Record<string, string> = {}
  for (const src of document.assets) {
    const target = /^[~@]/.test(src) ? resolveAsset(hamur, src, dirname(file)) : resolve(dirname(file), src)
    if (!target || !(await Bun.file(target).exists())) {
      const line = source.split("\n").findIndex((text) => text.includes(`](${src}`) || text.includes(`](<${src}`))
      throw new DiagnosticError("HAMUR_E1433", diagnostic("HAMUR_E1433", { src }), {
        at: `${shown}${line === -1 ? "" : `:${line + 1}`}`,
      })
    }
    assets[src] = target
  }
  return { document, assets, hookHtml: highlight.html() }
}

/** The module a Markdown image's URL goes through: `@hamur/image`'s entry for the adapter's library when the module is installed. */
function imageSource(hamur: HamurContext): { imageModule?: string } {
  const imageModule = imageModuleOf(hamur)
  return imageModule === undefined ? {} : { imageModule }
}

function imageModuleOf(hamur: HamurContext): string | undefined {
  return modulePackages(hamur.options.modules).includes("@hamur/image")
    ? `@hamur/image/${hamur.options.framework}`
    : undefined
}

/** A relative link to a `.md` file that is a Markdown page of the route table becomes that page's path; any other link stays as written. */
function routeLinks(hamur: HamurContext, file: string, ast: MdNode): void {
  let paths: Map<string, string> | undefined
  const collect = (routes: RouteRecord[], into: Map<string, string>): Map<string, string> => {
    for (const route of routes) {
      if (isMarkdownPage(route.file)) into.set(route.file, route.path)
      collect(route.children, into)
    }
    return into
  }
  const visit = (node: MdNode): void => {
    if (typeof node === "string") return
    const href = node[1].href
    const match =
      node[0] === "a" && typeof href === "string"
        ? /^((?![a-z][a-z\d+.-]*:)[^/#?][^#?]*\.md)([#?].*)?$/i.exec(href)
        : null
    if (match) {
      paths ??= collect(hamur.routes, new Map())
      const path = paths.get(resolve(dirname(file), match[1]!))
      if (path !== undefined) node[1] = { ...node[1], href: `${path}${match[2] ?? ""}` }
    }
    for (const child of childrenOf(node)) visit(child)
  }
  visit(ast)
}

/** The `app/components/content/Prose<Tag>.<ext>` files by `Prose<Tag>`; a name that is not a Markdown element is an error. */
async function proseFiles(hamur: HamurContext): Promise<{ prose: ComponentEntry[]; rest: ComponentEntry[] }> {
  const prose: ComponentEntry[] = []
  const rest: ComponentEntry[] = []
  for (const entry of await scanLayeredMarkdownComponents(hamur.options, hamur.adapter.extensions)) {
    const match = PROSE_FILE.exec(entry.name)
    if (!match) {
      rest.push(entry)
      continue
    }
    const tag = match[1]!.toLowerCase()
    if (!MARKDOWN_TAGS.has(tag) || tag === "root" || tag === "span" || tag === "template") {
      throw new ScanError(
        "HAMUR_E1134",
        diagnostic("HAMUR_E1134", { tag, match: String(match[1]), extension: extname(entry.file) }),
        { at: shownPath(hamur.options.rootDir, entry.file) },
      )
    }
    prose.push(entry)
  }
  return { prose, rest }
}

const importScanner = new Bun.Transpiler({ loader: "js" })

/** Whether a `Prose<Tag>` file of the app or a layer statically imports the library's content entry, which renders through these files. */
export async function proseImportsContent(hamur: HamurContext): Promise<boolean> {
  const entry = `@hamur/content/${hamur.adapter.name}`
  const { prose } = await proseFiles(hamur)
  const found = await Promise.all(
    prose.map(async ({ file }) =>
      transpiledScripts(file, await Bun.file(file).text()).some((code) =>
        importScanner.scan(code).imports.some(({ path, kind }) => path === entry && kind === "import-statement"),
      ),
    ),
  )
  return found.includes(true)
}

export const isProseFile = (file: string): boolean => PROSE_FILE.test(basename(file, extname(file)))

const q = (value: string) => JSON.stringify(value)

/** The components a document names without an import: each `app/components/content/<PascalName>.<ext>` of the app and its layers but the `Prose<Tag>` files, by its Markdown name (`MyCard` → `my-card`). */
export async function markdownComponentFiles(hamur: HamurContext): Promise<Array<{ name: string; file: string }>> {
  const { rest } = await proseFiles(hamur)
  return rest.map(({ name, file }) => ({ name: markdownName(name), file }))
}

/** The list of document components, and the empty one the adapter of an island library gets in its place. */
export const DOCUMENT_LIST = "#hamur/markdown-components"
export const NO_DOCUMENT_LIST = "#hamur/no-markdown-components"
/** The entry of the production client build that makes the components' chunks, so that no page imports one and gets its CSS. */
export const COMPONENT_CHUNKS = "#hamur/component-chunks"

/** The files are components of the app's library, which the renderer of an island library cannot render. */
export function documentListFor(hamur: HamurContext, id: string, importer: string): string {
  if (id !== DOCUMENT_LIST || importer.startsWith("#hamur/") || !hamur.islandLibraries?.length) return id
  const { framework, of } = fileLibraries(hamur)
  return (of(importer) ?? framework) === framework ? id : NO_DOCUMENT_LIST
}

const listModule = (entries: string[]) =>
  `export default {${entries.map((entry) => `\n  ${entry},`).join("")}${entries.length ? "\n" : ""}};\n`

/**
 * `#hamur/markdown-components`, a loader per component of `markdownComponentFiles`, for documents rendered at run time; but in a
 * production browser each holds its `file` as errors show it. In a build with the entry `COMPONENT_CHUNKS` each loads its chunk by key.
 */
export async function markdownComponentsModule(
  hamur: HamurContext,
  target: BuildTarget,
  build?: VirtualBuild,
): Promise<string> {
  // Without scripts no document renders in the browser, and a component may import server code.
  if (target === "client" && !hamur.options.app.scripts) return "export default {};\n"
  const { appId, dev, rootDir } = hamur.options
  const keyed = target === "client" && build?.entry(COMPONENT_CHUNKS) === true && !build.missed(DOCUMENT_LIST)
  const load = (entry: { name: string; file: string }) => {
    if (keyed)
      return `() => ${globalReference(appGlobal("_import", appId))}(${q(`${chunkPrefix(appId)}${documentChunkKey(hamur, entry)}`)})`
    const loader = `() => import(${q(entry.file)})`
    return target === "client" && !dev
      ? loader
      : `Object.assign(${loader}, { file: ${q(shownPath(rootDir, entry.file))} })`
  }
  return listModule((await markdownComponentFiles(hamur)).map((entry) => `${q(entry.name)}: ${load(entry)}`))
}

/** `#hamur/component-chunks`: the `import()` of every component when the build loads their list, else nothing, so an app without a run-time renderer gets no component chunk. */
export async function componentChunksModule(hamur: HamurContext, build?: VirtualBuild): Promise<string> {
  if (!(await build?.loads(DOCUMENT_LIST))) return "export default null;\n"
  return listModule(
    (await markdownComponentFiles(hamur)).map(({ name, file }) => `${q(name)}: () => import(${q(file)})`),
  )
}

/** `#hamur/markdown-prose`, the `Prose<Tag>` files imported by `Prose<Tag>` and read through getters, since such a file may import the content entry that imports this module. */
export async function markdownProseModule(hamur: HamurContext): Promise<string> {
  const { prose } = await proseFiles(hamur)
  const imports = prose.map(({ file }, index) => `import Prose${index} from ${q(file)};\n`).join("")
  return `${imports}export const prose = {${prose.map(({ name }, index) => `\n  get ${q(name)}() { return Prose${index} },`).join("")}${prose.length ? "\n" : ""}};\n`
}

/** The file of each component the document names, from `app/components/content/`; a name no file provides is a build warning. */
async function pageComponents(
  hamur: HamurContext,
  document: MarkdownDocument,
  shown: string,
): Promise<Record<string, string>> {
  const { prose, rest } = await proseFiles(hamur)
  const components: Record<string, string> = Object.fromEntries(prose.map(({ name, file }) => [name, file]))
  if (document.components.length === 0) return components
  const files = new Map(rest.map((entry) => [entry.name, entry.file]))
  for (const name of document.components) {
    const pascal = componentName(name)
    const found = files.get(pascal)
    if (found) components[name] = found
    else
      buildLogger("markdown").warn(
        `${shown}: ${diagnostic(
          "HAMUR_W1223",
          diagnostic("HAMUR_W1223", {
            name,
            file: shownPath(hamur.options.rootDir, join(hamur.options.srcDir, "components", "content", pascal)),
          }),
        )}`,
      )
  }
  return components
}

export async function markdownPageModule(hamur: HamurContext, file: string): Promise<string> {
  const { rootDir, buildDir, markdown } = hamur.options
  const shown = shownPath(rootDir, file)
  const { document, assets, hookHtml } = await parseWithAssets(hamur, file)
  routeLinks(hamur, file, document.ast)
  const meta = markdownPageMeta(document.frontmatter, shown)
  const components = await pageComponents(hamur, document, shown)
  const { contents, extension } = hamur.adapter.markdownComponent!.module({
    document,
    file,
    components,
    html: markdown.html === true || hookHtml,
    ...(Object.keys(assets).length > 0 ? { assets, ...imageSource(hamur) } : {}),
  })
  const path = writeGenerated(
    join(
      buildDir,
      "markdown",
      `${basename(file, ".md")}-${Bun.hash(relative(rootDir, file)).toString(36)}${extension}`,
    ),
    contents,
  )
  const { frontmatter, headings, toc } = document
  return `export { default } from ${JSON.stringify(importPath(file, path))};\n${metaExport(meta)}export const markdownPage = ${JSON.stringify({ frontmatter, headings, toc })};\n`
}
