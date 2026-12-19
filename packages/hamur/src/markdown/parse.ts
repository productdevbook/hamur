import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E1320 } from "../shared/diagnostics/build/HAMUR_E1320.ts"
import { HAMUR_E1300 } from "../shared/diagnostics/build/HAMUR_E1300.ts"
import { childrenOf, textOf, type MdElement, type MdHeading, type MdNode, type MdRoot } from "./ast.ts"
import { splitFrontmatter } from "./frontmatter.ts"
import {
  addExternalLinks,
  addHeadingLinks,
  collectHeadings,
  documentFields,
  searchDepthOf,
  setHeadingIds,
} from "./document.ts"
import type { ParseMarkdownOptions } from "./options.ts"
import { createMarkdownFile, runMarkdownPlugins, type MarkdownPlugins } from "./plugins.ts"
import type { TocLink } from "./toc.ts"
import { prepass, type PrepassBlock, type PrepassPart } from "./prepass.ts"
import { highlightBlocks, type HighlightContext } from "./highlight/blocks.ts"
import { MARKDOWN_TAGS, MARKER_TAGS } from "./nodes.ts"
import { INLINE_CLOSE, walk } from "./walk.ts"

export interface MarkdownDocument {
  ast: MdRoot
  frontmatter: Record<string, unknown>
  /** Frontmatter `title`, else the first `h1`'s text (`markdown.contentHeading`). */
  title: string | undefined
  /** Frontmatter `description`, else the first root paragraph's text. */
  description: string | undefined
  /** The root children before `<!--more-->`, else the first root paragraph. */
  excerpt: MdRoot | undefined
  headings: MdHeading[]
  toc: TocLink[]
  /** The text outside code blocks, one space between blocks. */
  text: string
  /** Minutes to read `text`, at least 1 (`markdown.wordsPerMinute`). */
  readingTime: number
  /** The component names the document uses, sorted. */
  components: string[]
  /** Relative image URLs as written. */
  assets: string[]
}

interface BunMarkdown {
  markdown?: typeof Bun.markdown
  YAML?: typeof Bun.YAML
}

const TAG_OF = new Map<unknown, string>()
const MARKERS: Bun.markdown.ComponentOverrides = {}
for (const tag of MARKER_TAGS) {
  const marker = (): null => null
  TAG_OF.set(marker, tag)
  MARKERS[tag] = marker
}

const LABEL = `${INLINE_CLOSE} `
/** A paragraph of U+FDD1 alone between a text and the definitions carried with it, so nothing on the definitions' side is kept. */
const MARK = `\n\n${INLINE_CLOSE}\n\n`
const REFERENCES = new Map<string, string>()
const ABSOLUTE = /^(?:[a-z][a-z\d+.-]*:|\/|#)/i
/** Nested lists and quotes have no limit in `Bun.markdown`; the AST is read by recursion, which a deeper tree overflows. */
const MAX_NESTING = 1000

/** Parses Markdown into the Markdown AST and the fields derived from it; runs where `Bun.markdown` exists. */
export function parseMarkdown(source: string, options: ParseMarkdownOptions = {}): Promise<MarkdownDocument> {
  return parseMarkdownWith(source, options, undefined)
}

/** `parseMarkdown` with the remark and rehype plugins the build loaded from the `markdown` key and its `markdown:highlight` hook. */
export async function parseMarkdownWith(
  source: string,
  options: ParseMarkdownOptions,
  plugins: MarkdownPlugins | undefined,
  highlightHook?: HighlightContext["hook"],
  highlightLanguages?: HighlightContext["languages"],
): Promise<MarkdownDocument> {
  const bun = (globalThis as { Bun?: BunMarkdown }).Bun
  if (!bun?.markdown || !bun.YAML) throw new DiagnosticError(HAMUR_E1320, {})
  const yaml = bun.YAML
  const markdown = bun.markdown
  const parseYaml = (text: string): unknown => yaml.parse(text)
  const { frontmatter, body } = splitFrontmatter(source, parseYaml, options.file)
  const scanned = prepass(body, {
    file: options.file,
    html: options.html === true,
    frontmatter,
    parseYaml,
    ...(plugins ? { warn: plugins.warn } : {}),
  })
  const bunOptions: Bun.markdown.ReactOptions = {
    tables: true,
    strikethrough: true,
    tasklists: true,
    autolinks: options.autolinks ?? true,
    hardSoftBreaks: options.hardSoftBreaks ?? false,
    underline: options.underline ?? false,
    latexMath: options.latexMath ?? false,
    wikiLinks: options.wikiLinks ?? false,
    ...(options.html ? {} : { noHtmlBlocks: true }),
  }
  const reference = (text: string): string => {
    let decoded = REFERENCES.get(text)
    if (decoded === undefined) {
      decoded = walk(markdown.react(text, {}, {}), { tagOf: () => undefined, fences: [], reference: (same) => same })
        .map(textOf)
        .join("")
      REFERENCES.set(text, decoded)
    }
    return decoded
  }
  const inline = new Map<number, MdNode[]>()
  const lines = new WeakMap<MdElement, number>()
  const context = {
    tagOf: (type: unknown) => TAG_OF.get(type),
    fences: scanned.fences,
    reference,
    inline: (index: number) => inlineNodes(index),
    lines,
  }
  const segment = (text: string): MdNode[] => {
    const tree = markdown.react(text, MARKERS, bunOptions)
    checkNesting(tree, options.file)
    return walk(tree, context)
  }
  const definitions = scanned.definitions
  const carry = definitions !== "" && scanned.parts.some((part) => typeof part !== "string")
  const inlineNodes = (index: number): MdNode[] => {
    let nodes = inline.get(index)
    if (!nodes) {
      const form = scanned.inline[index]!
      if ("text" in form) {
        nodes = [form.text]
      } else {
        const children =
          form.label === undefined
            ? []
            : label(segment(`${LABEL}${form.label}${definitions ? `${MARK}${definitions}` : ""}`))
        const element: MdElement = [form.tag, form.props, ...children]
        nodes = [element]
      }
      inline.set(index, nodes)
    }
    return nodes
  }
  const parts = (list: PrepassPart[]): MdNode[] =>
    list.flatMap((part) =>
      typeof part !== "string"
        ? [component(part)]
        : carry
          ? afterMark(segment(`${definitions}${MARK}${part}`))
          : segment(part),
    )
  const component = (block: PrepassBlock): MdElement => [
    block.name,
    block.props,
    ...parts(block.children),
    ...block.slots.map((slot): MdElement => ["template", { slot: slot.name }, ...parts(slot.children)]),
  ]
  let ast: MdRoot = ["root", {}, ...parts(scanned.parts)]

  const file = createMarkdownFile(options.file, source, plugins?.warn ?? (() => {}))
  if (plugins?.remark.length) ast = await runMarkdownPlugins("remark", plugins.remark, ast, file)
  const searchDepth = searchDepthOf(options)
  let headings = setHeadingIds(ast, searchDepth)
  if (options.externalLinks) addExternalLinks(ast, options.externalLinks, options.siteUrl)
  if (plugins?.rehype.length) {
    ast = await runMarkdownPlugins("rehype", plugins.rehype, ast, file)
    headings = collectHeadings(ast, searchDepth)
  }
  await highlightBlocks(ast, {
    file: options.file,
    setting: options.highlight,
    lines,
    ...(highlightHook ? { hook: highlightHook } : {}),
    ...(highlightLanguages ? { languages: highlightLanguages } : {}),
    ...(plugins ? { warn: plugins.warn } : {}),
  })
  const document: MarkdownDocument = {
    ast,
    frontmatter,
    ...documentFields(ast, headings, frontmatter, options),
    components: componentNames(ast),
    assets: imageAssets(ast),
  }
  if (options.headingLinks) addHeadingLinks(ast, options.headingLinks, options.headingLinkDepth)
  return document
}

function checkNesting(tree: unknown, file: string | undefined): void {
  const stack: Array<[node: unknown, depth: number]> = [[tree, 0]]
  while (stack.length > 0) {
    const [node, depth] = stack.pop()!
    if (Array.isArray(node)) {
      for (const child of node) stack.push([child, depth])
      continue
    }
    if (typeof node !== "object" || node === null || !("props" in node)) continue
    if (depth > MAX_NESTING)
      throw new DiagnosticError(HAMUR_E1300, { depth: MAX_NESTING }, file ? { at: file } : undefined)
    stack.push([(node as { props?: { children?: unknown } }).props?.children, depth + 1])
  }
}

function isMark(node: MdNode): boolean {
  return typeof node !== "string" && node[0] === "p" && node.length === 3 && node[2] === INLINE_CLOSE
}

function afterMark(nodes: MdNode[]): MdNode[] {
  return nodes.slice(nodes.findIndex(isMark) + 1)
}

function componentNames(ast: MdRoot): string[] {
  const names = new Set<string>()
  const visit = (node: MdNode): void => {
    if (typeof node === "string") return
    if (!MARKDOWN_TAGS.has(node[0])) names.add(node[0])
    for (const child of childrenOf(node)) visit(child)
  }
  visit(ast)
  return [...names].sort()
}

/** An inline label is parsed on its own behind a sentinel, so it stays a paragraph's inline content whatever it starts with. */
function label(nodes: MdNode[]): MdNode[] {
  const mark = nodes.findIndex(isMark)
  const out = (mark === -1 ? nodes : nodes.slice(0, mark)).flatMap((node) =>
    typeof node !== "string" && node[0] === "p" ? childrenOf(node) : [node],
  )
  const first = out[0]
  if (typeof first === "string" && first.startsWith(LABEL)) {
    const rest = first.slice(LABEL.length).trimStart()
    if (rest === "") out.shift()
    else out[0] = rest
  }
  return out
}

function imageAssets(ast: MdRoot): string[] {
  const assets = new Set<string>()
  const visit = (node: MdNode): void => {
    if (typeof node === "string") return
    if (node[0] === "img" && typeof node[1].src === "string" && node[1].src !== "" && !ABSOLUTE.test(node[1].src))
      assets.add(node[1].src)
    for (const child of childrenOf(node)) visit(child)
  }
  visit(ast)
  return [...assets]
}
