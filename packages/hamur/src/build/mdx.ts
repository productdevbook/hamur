import { existsSync } from "node:fs"
import { join } from "node:path"
import { dropDevOnly } from "../adapter/dev-only.ts"
import { shownPath } from "../config/errors.ts"
import { adapterLabelOf, adapterPackageOf, kitState } from "../kit/context.ts"
import type { MdHeading } from "../markdown/ast.ts"
import { splitFrontmatter } from "../markdown/frontmatter.ts"
import { HEADING_LINK_DEPTH, TOC_DEFAULTS, type MarkdownAttacher, type MarkdownOptions } from "../markdown/options.ts"
import { createSlugger } from "../markdown/slug.ts"
import { toc, type TocLink } from "../markdown/toc.ts"
import { isMdxPage, markdownPageMeta, metaExport } from "../scan/markdown-pages.ts"
import type { RouteRecord } from "../scan/types.ts"
import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import type { HamurContext } from "./context.ts"
import { mdxPageText } from "./entries-step.ts"
import { fromRealPath, realPath } from "./paths.ts"
import { matches, type ChainStep, type StepContext, type TransformOptions } from "./transform-chain.ts"
import type { BuildTarget } from "./vfs.ts"

const MDX = /\.mdx$/
const MDX_PEER = "@mdx-js/mdx"
const MDX_RANGE = "^3.1.1"
const CONTENT = "MDXContent"

/** The node fields of hast and MDX's JSX nodes the headings plugin reads. */
interface HastNode {
  type: string
  tagName?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
  value?: string
}

/** The estree fields the page plugin reads. */
interface EsNode {
  type: string
  declaration?: EsNode | null
  id?: { name?: string } | null
}

interface MdxCompiler {
  compile(
    file: { value: string; path: string },
    options: Record<string, unknown>,
  ): Promise<{ value: string | Uint8Array }>
}

const HEADING = /^h([1-6])$/
const JSX_ELEMENT = new Set(["mdxJsxFlowElement", "mdxJsxTextElement"])

const textOf = (node: HastNode): string =>
  node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(textOf).join("")

const isHeading = (node: HastNode): number | undefined => {
  const depth = node.type === "element" ? HEADING.exec(node.tagName ?? "")?.[1] : undefined
  return depth === undefined ? undefined : Number(depth)
}

/** Each `h1` – `h6` of `tree` with its text, and how many JSX elements deep it is. */
function eachHeading(tree: HastNode, each: (node: HastNode, depth: number, text: string, level: number) => void): void {
  const visit = (node: HastNode, level: number): void => {
    const depth = isHeading(node)
    if (depth !== undefined) return each(node, depth, textOf(node).trim(), level)
    const inner = JSX_ELEMENT.has(node.type) ? level + 1 : level
    for (const child of node.children ?? []) visit(child, inner)
  }
  visit(tree, 0)
}

/**
 * `hamur:mdx-headings`, two rehype plugins around `markdown.rehypePlugins`, in the Markdown page's order: the first gives each
 * `h1` – `h6` without an `id` the Markdown page's heading id; the last lists in `headings` those at most `markdown.toc.searchDepth`
 * JSX elements deep, with the ids the app's plugins left, and then adds `markdown.headingLinks`.
 */
export function mdxHeadings(markdown: MarkdownOptions, headings: MdHeading[]): [MarkdownAttacher, MarkdownAttacher] {
  const searchDepth = (markdown.toc === false ? undefined : markdown.toc?.searchDepth) ?? TOC_DEFAULTS.searchDepth
  const linkDepths = markdown.headingLinkDepth ?? HEADING_LINK_DEPTH
  function hamurMdxHeadingIds() {
    return (tree: HastNode): undefined => {
      const unique = createSlugger()
      eachHeading(tree, (node, _depth, text) => {
        const properties = (node.properties ??= {})
        if (typeof properties.id !== "string") properties.id = unique(text)
      })
    }
  }
  function hamurMdxHeadings() {
    return (tree: HastNode): undefined => {
      eachHeading(tree, (node, depth, text, level) => {
        const id = typeof node.properties?.id === "string" ? node.properties.id : ""
        if (level <= searchDepth) headings.push({ depth, id, text })
        if (!markdown.headingLinks || !linkDepths.includes(depth)) return
        const href = `#${id}`
        node.children =
          markdown.headingLinks === "prepend"
            ? [
                {
                  type: "element",
                  tagName: "a",
                  properties: { className: ["heading-anchor"], href, ariaHidden: "true" },
                  children: [{ type: "text", value: "#" }],
                },
                ...(node.children ?? []),
              ]
            : [{ type: "element", tagName: "a", properties: { href }, children: node.children ?? [] }]
      })
    }
  }
  return [hamurMdxHeadingIds, hamurMdxHeadings]
}

/** A recma plugin for a page: MDX's `export default function MDXContent` as a plain declaration, the adapter's page being the default export. */
function mdxPageContent(found: { content: boolean }): MarkdownAttacher {
  return function hamurMdxPage() {
    return (tree: { body: EsNode[] }): undefined => {
      const index = tree.body.findIndex(
        (node) =>
          node.type === "ExportDefaultDeclaration" &&
          node.declaration?.type === "FunctionDeclaration" &&
          node.declaration.id?.name === CONTENT,
      )
      if (index === -1) return
      tree.body[index] = tree.body[index]!.declaration!
      found.content = true
    }
  }
}

const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/

/** `body` with the lines of each fenced code block blanked while `change` runs, so a sample in a fence stays as written; `change` keeps every line. */
function outsideCodeBlocks(body: string, change: (text: string) => string): string {
  const lines = body.split("\n")
  const fenced = new Set<number>()
  let open: { marker: string; start: number } | undefined
  const close = (end: number) => {
    for (let line = open!.start; line <= end; line++) fenced.add(line)
    open = undefined
  }
  for (const [index, line] of lines.entries()) {
    const marker = FENCE.exec(line.replace(/\r$/, ""))
    if (!open) {
      if (marker) open = { marker: marker[1]!, start: index }
    } else if (
      marker &&
      marker[1]![0] === open.marker[0] &&
      marker[1]!.length >= open.marker.length &&
      marker[2]!.trim() === ""
    )
      close(index)
  }
  if (open) close(lines.length - 1)
  if (!fenced.size) return change(body)
  const changed = change(lines.map((line, index) => (fenced.has(index) ? "" : line)).join("\n")).split("\n")
  return changed.map((line, index) => (fenced.has(index) ? lines[index]! : line)).join("\n")
}

/** Production: the children of each `<DevOnly>` imported from the adapter's package are emptied before MDX compiles, as in a `.tsx` file, so no adapter repeats it. */
export const mdxDropDevOnly = (adapter: string, body: string): string =>
  outsideCodeBlocks(body, (text) => dropDevOnly(text, adapter, "markup"))

const compilers = new Map<string, Promise<MdxCompiler>>()

/** `@mdx-js/mdx` as the app installed it, imported the first time an `.mdx` file is loaded. */
function mdxCompiler(rootDir: string, shown: string): Promise<MdxCompiler> {
  let path: string
  try {
    path = Bun.resolveSync(MDX_PEER, rootDir)
  } catch {
    throw new DiagnosticError("HAMUR_E1431", diagnostic("HAMUR_E1431", { shown, peer: MDX_PEER, range: MDX_RANGE }))
  }
  let compiler = compilers.get(path)
  if (!compiler) compilers.set(path, (compiler = import(path) as Promise<MdxCompiler>))
  return compiler
}

/** `app/mdx-components.<ext>` for an extension of the adapter, MDX's components provider; `undefined` when the app has none. */
export function mdxProvider(hamur: HamurContext): string | undefined {
  return hamur.adapter.extensions
    .map((extension) => join(hamur.options.srcDir, `mdx-components${extension}`))
    .find((file) => existsSync(file))
}

/** MDX's `VFileMessage` on one line: `<file>(<line>,<column>): error: <reason>`. */
function mdxError(error: unknown, shown: string): Error {
  const { reason, line, column } = (error ?? {}) as { reason?: unknown; line?: unknown; column?: unknown }
  if (typeof reason !== "string") return error instanceof Error ? error : new Error(String(error))
  const place = typeof line === "number" ? `(${line},${typeof column === "number" ? column : 1})` : ""
  return new Error(`${shown}${place}: error: ${reason}`, { cause: error })
}

const mdxPages = new WeakMap<RouteRecord[], Set<string>>()

function isPage(hamur: HamurContext, file: string): boolean {
  let files = mdxPages.get(hamur.routes)
  if (!files) {
    files = new Set()
    const visit = (routes: RouteRecord[]): void => {
      for (const route of routes) {
        if (isMdxPage(route.file)) files!.add(route.file).add(realPath(route.file))
        visit(route.children)
        for (const slot of Object.values(route.slots ?? {})) {
          visit(slot.routes)
          visit(slot.intercepts)
        }
      }
    }
    visit(hamur.routes)
    mdxPages.set(hamur.routes, files)
  }
  return files.has(file)
}

/** What `useMarkdownPage()` reads of a Markdown or MDX page. */
export interface MdxMarkdownPage {
  frontmatter: Record<string, unknown>
  headings: MdHeading[]
  toc: TocLink[]
}

interface Compiled {
  module: string
  markdownPage: MdxMarkdownPage
}

/** The module of one `.mdx` file: MDX's output with `frontmatter` and `markdownPage`, and for a page `meta` and the adapter's page wrapper. */
export async function mdxModule(hamur: HamurContext, file: string, source: string, dev: boolean): Promise<string> {
  return (await compileMdx(hamur, file, source, dev)).module
}

async function compileMdx(hamur: HamurContext, file: string, source: string, dev: boolean): Promise<Compiled> {
  const { rootDir, markdown } = hamur.options
  const shown = shownPath(rootDir, file)
  const mdx = hamur.adapter.mdx
  if (!mdx)
    throw new DiagnosticError("HAMUR_E1265", diagnostic("HAMUR_E1265", { label: adapterLabelOf(hamur) }), {
      at: shown,
    })
  const page = isPage(hamur, file)
  const { frontmatter, body } = splitFrontmatter(
    "app",
    page ? mdxPageText(source, file, shown) : source,
    (text) => Bun.YAML.parse(text),
    shown,
  )
  const meta = page ? markdownPageMeta(frontmatter, shown) : undefined
  const { compile } = await mdxCompiler(rootDir, shown)
  const headings: MdHeading[] = []
  const [headingIds, headingList] = mdxHeadings(markdown, headings)
  const found = { content: false }
  const adapterPackage = adapterPackageOf(hamur)
  const text = dev || adapterPackage === undefined ? body : mdxDropDevOnly(adapterPackage, body)
  const provider = mdxProvider(hamur)
  const library = mdx.jsxImportSource
  let code: string
  try {
    code = String(
      (
        await compile(
          { value: text, path: file },
          {
            format: "mdx",
            ...(mdx.jsx ? { jsx: true } : {}),
            ...(library === undefined ? {} : { jsxImportSource: library }),
            development: dev,
            ...(provider === undefined ? {} : { providerImportSource: provider }),
            remarkPlugins: markdown.remarkPlugins ?? [],
            rehypePlugins: [headingIds, ...(markdown.rehypePlugins ?? []), headingList],
            ...(page ? { recmaPlugins: [mdxPageContent(found)] } : {}),
            elementAttributeNameCase: library === "react" || library === "preact" ? "react" : "html",
            stylePropertyNameCase: mdx.jsx ? "css" : "dom",
          },
        )
      ).value,
    )
  } catch (error) {
    throw mdxError(error, shown)
  }
  const json = (value: unknown) => JSON.stringify(value)
  const contents = markdown.toc === false ? [] : toc(headings, { depth: markdown.toc?.depth ?? TOC_DEFAULTS.depth })
  const markdownPage: MdxMarkdownPage = { frontmatter, headings, toc: contents }
  const exports = [
    `export const frontmatter = ${json(frontmatter)};`,
    `export const markdownPage = { frontmatter, headings: ${json(headings)}, toc: ${json(contents)} };`,
  ]
  if (!page) return { module: `${code}\n${exports.join("\n")}\n`, markdownPage }
  if (!found.content) throw new Error(`${shown}: MDX's output has no "export default function ${CONTENT}"`)
  const head = (frontmatter.meta as { head?: { title?: unknown } } | undefined)?.head
  const title =
    head?.title !== undefined
      ? undefined
      : typeof frontmatter.title === "string"
        ? frontmatter.title
        : markdown.contentHeading === false
          ? undefined
          : headings.find((heading) => heading.depth === 1)?.text
  const description = typeof frontmatter.description === "string" ? frontmatter.description : undefined
  const module = [
    code,
    ...exports,
    metaExport(meta!).trimEnd(),
    mdx.page({
      file: fromRealPath([rootDir])(file),
      ...(title === undefined ? {} : { title }),
      ...(description === undefined ? {} : { description }),
    }),
    "",
  ].join("\n")
  return { module, markdownPage }
}

const onTarget = (target: TransformOptions["target"], side: BuildTarget): boolean =>
  target === undefined || target === "both" || target === side

/** Whether `filter` takes the `.mdx` file `path` for its extension: one that also takes the path with another extension is a catch-all. */
const namesMdx = (filter: RegExp, path: string): boolean =>
  matches(filter, path) && !matches(filter, path.replace(MDX, ".\0"))

/**
 * Whether a transform whose filter takes every file returns code for this `.mdx` file, as an unfiltered Vite MDX plugin does: it runs
 * here on the file as written, and then again at its own place in the chain.
 */
async function compiledByTransform(hamur: HamurContext, code: string, ctx: StepContext): Promise<boolean> {
  for (const { filter, target, transform } of kitState(hamur).transforms) {
    if (!filter?.id || !matches(filter.id, ctx.path) || !onTarget(target, ctx.target)) continue
    if (filter.code && !matches(filter.code, code)) continue
    const out = await Promise.resolve(
      transform(code, { id: ctx.id, loader: ctx.loader, target: ctx.target, dev: ctx.dev }),
    ).catch(() => undefined)
    if (typeof out === "string" || typeof out?.code === "string") return true
  }
  return false
}

const outputs = new WeakMap<HamurContext, Map<string, { key: string; out: Promise<Compiled> }>>()

/** The compile of `path` for `code`, once per `HamurContext` for both build sides and for whoever asks for its `markdownPage`. */
function compiled(hamur: HamurContext, path: string, code: string, dev: boolean): Promise<Compiled> {
  const memo = outputs.get(hamur) ?? new Map<string, { key: string; out: Promise<Compiled> }>()
  outputs.set(hamur, memo)
  const key = `${Bun.hash(code).toString(36)}:${dev}:${isPage(hamur, path)}:${mdxProvider(hamur) ?? ""}`
  let entry = memo.get(path)
  if (entry?.key !== key) {
    const added = (entry = { key, out: compileMdx(hamur, path, code, dev) })
    added.out.catch(() => memo.get(path) === added && memo.delete(path))
    memo.set(path, added)
  }
  return entry.out
}

/** The `markdownPage` of the `.mdx` file `path`, from the compile `hamur:mdx` keeps for the build. */
export async function mdxMarkdownPage(hamur: HamurContext, path: string): Promise<MdxMarkdownPage> {
  const code = await Bun.file(path).text()
  return (await compiled(hamur, path, code, hamur.options.dev)).markdownPage
}

/** The loader step `hamur:mdx`, after `hamur:functions` and before the adapters' steps: compiles each `.mdx` file that no plugin loaded, no `addTransform` filter names by its extension and no catch-all transform compiles, once for both build sides. */
export function mdxStep(hamur: HamurContext, target: BuildTarget): ChainStep {
  return {
    name: "hamur:mdx",
    files: MDX,
    sees: (path, namespace, loaded) =>
      namespace === "file" &&
      !loaded &&
      MDX.test(path) &&
      !kitState(hamur).transforms.some(
        (transform) =>
          transform.filter?.id && onTarget(transform.target, target) && namesMdx(transform.filter.id, path),
      ),
    version: (id) => `${isPage(hamur, id) ? "page" : "import"}:${mdxProvider(hamur) ?? ""}`,
    async transform(code, ctx) {
      const { path, dev } = ctx
      if (await compiledByTransform(hamur, code, ctx)) return undefined
      const { module } = await compiled(hamur, path, code, dev)
      return { code: module, loader: hamur.adapter.mdx?.jsx ? "jsx" : "js" }
    },
  }
}
