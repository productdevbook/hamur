import { existsSync } from "node:fs"
import { join } from "node:path"
import { shownPath } from "../config/errors.ts"
import { adapterLabelOf, kitState } from "../kit/context.ts"
import type { MdHeading } from "../markdown/ast.ts"
import { splitFrontmatter } from "../markdown/frontmatter.ts"
import { HEADING_LINK_DEPTH, TOC_DEFAULTS, type MarkdownOptions } from "../markdown/options.ts"
import { createSlugger } from "../markdown/slug.ts"
import { toc } from "../markdown/toc.ts"
import { isMdxPage, markdownPageMeta, metaExport } from "../scan/markdown-pages.ts"
import type { RouteRecord } from "../scan/types.ts"
import { DiagnosticError } from "../shared/diagnostics.ts"
import type { HamurContext } from "./context.ts"
import { realPath } from "./paths.ts"
import { matches, type ChainStep } from "./transform-chain.ts"

const MDX = /\.mdx$/
const MDX_PEER = "@mdx-js/mdx"
const MDX_RANGE = "^3.1.1"
const CONTENT = "export default function MDXContent("

/** The node fields of hast and MDX's JSX nodes the headings plugin reads. */
interface HastNode {
  type: string
  tagName?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
  value?: string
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

/**
 * `hamur:mdx-headings`: each `h1` – `h6` without an `id` gets the Markdown page's heading id, `headings` lists those at most
 * `markdown.toc.searchDepth` JSX elements deep, and `markdown.headingLinks` adds its link after the text is read.
 */
export function mdxHeadings(markdown: MarkdownOptions, headings: MdHeading[]) {
  const searchDepth = (markdown.toc === false ? undefined : markdown.toc?.searchDepth) ?? TOC_DEFAULTS.searchDepth
  const linkDepths = markdown.headingLinkDepth ?? HEADING_LINK_DEPTH
  return function hamurMdxHeadings() {
    return (tree: HastNode): undefined => {
      const unique = createSlugger()
      const visit = (node: HastNode, level: number): void => {
        const depth = node.type === "element" ? HEADING.exec(node.tagName ?? "")?.[1] : undefined
        if (depth !== undefined) {
          const text = textOf(node).trim()
          const properties = (node.properties ??= {})
          if (typeof properties.id !== "string") properties.id = unique(text)
          const id = properties.id as string
          if (level <= searchDepth) headings.push({ depth: Number(depth), id, text })
          if (markdown.headingLinks && linkDepths.includes(Number(depth))) {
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
          }
          return
        }
        const inner = JSX_ELEMENT.has(node.type) ? level + 1 : level
        for (const child of node.children ?? []) visit(child, inner)
      }
      visit(tree, 0)
    }
  }
}

const compilers = new Map<string, Promise<MdxCompiler>>()

/** `@mdx-js/mdx` as the app installed it, imported the first time an `.mdx` file is loaded. */
function mdxCompiler(rootDir: string, shown: string): Promise<MdxCompiler> {
  let path: string
  try {
    path = Bun.resolveSync(MDX_PEER, rootDir)
  } catch {
    throw new Error(
      `${shown} is MDX; it needs ${MDX_PEER} in the app. Install it with: bun add -d ${MDX_PEER}@${MDX_RANGE}`,
    )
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

/** The module of one `.mdx` file: MDX's output with `frontmatter` and `markdownPage`, and for a page `meta` and the adapter's page wrapper. */
export async function mdxModule(hamur: HamurContext, file: string, source: string, dev: boolean): Promise<string> {
  const { rootDir, markdown } = hamur.options
  const shown = shownPath(rootDir, file)
  const mdx = hamur.adapter.mdx
  if (!mdx)
    throw new DiagnosticError(
      "HAMUR_E1265",
      `MDX needs an adapter that renders JSX; ${adapterLabelOf(hamur)} does not`,
      {
        at: shown,
      },
    )
  const page = isPage(hamur, file)
  const { frontmatter, body } = splitFrontmatter(source, (text) => Bun.YAML.parse(text), shown)
  const meta = page ? markdownPageMeta(frontmatter, shown) : undefined
  const { compile } = await mdxCompiler(rootDir, shown)
  const headings: MdHeading[] = []
  const provider = mdxProvider(hamur)
  const library = mdx.jsxImportSource
  let code: string
  try {
    code = String(
      (
        await compile(
          { value: body, path: file },
          {
            format: "mdx",
            ...(mdx.jsx ? { jsx: true } : {}),
            ...(library === undefined ? {} : { jsxImportSource: library }),
            development: dev,
            ...(provider === undefined ? {} : { providerImportSource: provider }),
            remarkPlugins: markdown.remarkPlugins ?? [],
            rehypePlugins: [mdxHeadings(markdown, headings), ...(markdown.rehypePlugins ?? [])],
            elementAttributeNameCase: library === "react" || library === "preact" ? "react" : "html",
          },
        )
      ).value,
    )
  } catch (error) {
    throw mdxError(error, shown)
  }
  const json = (value: unknown) => JSON.stringify(value)
  const contents = markdown.toc === false ? [] : toc(headings, { depth: markdown.toc?.depth ?? TOC_DEFAULTS.depth })
  const exports = [
    `export const frontmatter = ${json(frontmatter)};`,
    `export const markdownPage = { frontmatter, headings: ${json(headings)}, toc: ${json(contents)} };`,
  ]
  if (!page) return `${code}\n${exports.join("\n")}\n`
  if (!code.includes(CONTENT)) throw new Error(`${shown}: MDX's output has no "${CONTENT.slice(0, -1)}"`)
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
  return [
    code.replace(CONTENT, "function MDXContent("),
    ...exports,
    metaExport(meta!).trimEnd(),
    mdx.page({
      file,
      ...(title === undefined ? {} : { title }),
      ...(description === undefined ? {} : { description }),
    }),
    "",
  ].join("\n")
}

const outputs = new WeakMap<HamurContext, Map<string, { key: string; out: Promise<string> }>>()

/** The loader step `hamur:mdx`, after `hamur:functions` and before the adapters' steps: compiles each `.mdx` file that no plugin loaded and no `addTransform` filter names, once for both build sides. */
export function mdxStep(hamur: HamurContext): ChainStep {
  let cache = outputs.get(hamur)
  if (!cache) outputs.set(hamur, (cache = new Map()))
  const memo = cache
  return {
    name: "hamur:mdx",
    files: MDX,
    sees: (path, namespace, loaded) =>
      namespace === "file" &&
      !loaded &&
      MDX.test(path) &&
      !kitState(hamur).transforms.some(({ filter }) => filter?.id && matches(filter.id, path)),
    version: () => mdxProvider(hamur) ?? "",
    async transform(code, { path, dev }) {
      const key = `${Bun.hash(code).toString(36)}:${dev}:${isPage(hamur, path)}:${mdxProvider(hamur) ?? ""}`
      let entry = memo.get(path)
      if (entry?.key !== key) {
        entry = { key, out: mdxModule(hamur, path, code, dev) }
        const added = entry
        added.out.catch(() => memo.get(path) === added && memo.delete(path))
        memo.set(path, added)
      }
      return { code: await entry.out, loader: hamur.adapter.mdx?.jsx ? "jsx" : "js" }
    },
  }
}
