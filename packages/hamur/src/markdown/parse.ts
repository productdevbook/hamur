import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E1320 } from "../shared/diagnostics/build/HAMUR_E1320.ts"
import { HAMUR_E1322 } from "../shared/diagnostics/build/HAMUR_E1322.ts"
import { HAMUR_E1300 } from "../shared/diagnostics/build/HAMUR_E1300.ts"
import { childrenOf, textOf, type MdElement, type MdHeading, type MdNode, type MdRoot } from "./ast.ts"
import { at, atOf, splitFrontmatter } from "./frontmatter.ts"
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
import { MAX_NESTING, prepass, type PrepassBlock, type PrepassPart } from "./prepass.ts"
import { highlightBlocks, type HighlightContext } from "./highlight/blocks.ts"
import { MARKDOWN_TAGS, MARKER_TAGS } from "./nodes.ts"
import { INLINE_CLOSE, urlOf, walk } from "./walk.ts"
import { untrustedYaml, type YamlTrust } from "../shared/yaml.ts"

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
  version: string
  revision: string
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
/** The paragraph that ends each text given to Bun; no source holds U+FDD1. */
const END = INLINE_CLOSE.repeat(2)
const ABSOLUTE = /^(?:[a-z][a-z\d+.-]*:|\/|#)/i
/** The most text of link definitions that is read again for the segments and labels of components and spans that use them. */
const MAX_CARRIED = 8_000_000

/** Parses Markdown into the Markdown AST and the fields derived from it; runs where `Bun.markdown` exists. */
export function parseMarkdown(source: string, options: ParseMarkdownOptions = {}): Promise<MarkdownDocument> {
  return parseMarkdownWith(untrustedYaml(), source, options, undefined)
}

/** `parseMarkdown` with the remark and rehype plugins the build loaded from the `markdown` key and its `markdown:highlight` hook. */
export async function parseMarkdownWith(
  trust: YamlTrust,
  source: string,
  options: ParseMarkdownOptions,
  plugins: MarkdownPlugins | undefined,
  highlightHook?: HighlightContext["hook"],
  highlightLanguages?: HighlightContext["languages"],
): Promise<MarkdownDocument> {
  const bun = (globalThis as { Bun?: BunMarkdown }).Bun
  if (!bun?.markdown || !bun.YAML) {
    const missing = [!bun?.markdown && "Bun.markdown", !bun?.YAML && "Bun.YAML"].filter(Boolean).join(" and ")
    const runtime = bun ? `Bun ${bun.version} (${bun.revision})` : navigator.userAgent
    throw new DiagnosticError(HAMUR_E1320, { missing, runtime })
  }
  const yaml = bun.YAML
  const markdown = bun.markdown
  const parseYaml = (text: string): unknown => yaml.parse(text)
  const { frontmatter, body } = splitFrontmatter(trust, source, parseYaml, options.file)
  const scanned = prepass(body, {
    file: options.file,
    html: options.html === true,
    autolinks: options.autolinks ?? true,
    frontmatter,
    parseYaml,
    trust,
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
  const references = new Map<string, string>()
  const reference = (text: string): string => {
    let decoded = references.get(text)
    if (decoded === undefined) {
      decoded = walk(markdown.react(text, {}, {}), { tagOf: () => undefined, fences: [], reference: (same) => same })
        .map(textOf)
        .join("")
      references.set(text, decoded)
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
  const read = (text: string, asked: Bun.markdown.ReactOptions): MdNode[] => {
    const tree = markdown.react(text, MARKERS, asked)
    checkNesting(tree, options.file)
    return walk(tree, context)
  }
  const segment = (text: string): MdNode[] => {
    const nodes = read(`${text}\n\n${END}`, bunOptions)
    if (isParagraphOf(nodes.at(-1), END)) {
      nodes.pop()
      // A list item ends at the end's paragraph and keeps the blank lines before it in a fence or an HTML block left open.
      return endsInSource(nodes.at(-1)) ? read(text, bunOptions) : nodes
    }
    // A fence or an HTML block that the text leaves open holds the end.
    if (nodes.some((node) => textOf(node).includes(END))) return read(text, bunOptions)
    // Bun 1.5.0 drops what follows an emphasis that a bare URL keeps open (oven-sh/bun#43980), so the text goes before its links.
    return read(text, { ...bunOptions, autolinks: false })
  }
  const definitions = new Map<string, { text: string; line: number }>()
  for (const definition of scanned.definitions) {
    const [key] = labelKeys(definition.text)
    if (key !== undefined && !definitions.has(key)) definitions.set(key, definition)
  }
  const isSplit = scanned.parts.some((part) => typeof part !== "string")
  let carried = 0
  /** The definitions `text` may use, each on its line. */
  const definitionsFor = (text: string): string => {
    if (definitions.size === 0) return ""
    const own: string[] = []
    for (const key of labelKeys(text)) {
      const definition = definitions.get(key)
      if (!definition) continue
      carried += definition.text.length
      if (carried > MAX_CARRIED)
        throw new DiagnosticError(
          HAMUR_E1322,
          {
            subject: `the link definition ${definition.text.slice(0, 40)}`,
            problem: "is too long for the number of components and spans that use one; write its URL in the links",
          },
          atOf(at(options.file, definition.line)),
        )
      own.push(definition.text)
    }
    return own.join("\n")
  }
  const inlineNodes = (index: number): MdNode[] => {
    let nodes = inline.get(index)
    if (!nodes) {
      const form = scanned.inline[index]!
      if ("text" in form) {
        nodes = [form.text]
      } else if ("url" in form) {
        nodes = [["a", { href: urlOf(form.url) }, form.url]]
      } else {
        const used = form.label === undefined ? "" : definitionsFor(form.label)
        const children =
          form.label === undefined ? [] : label(segment(`${LABEL}${form.label}${used && `${MARK}${used}`}`))
        const element: MdElement = [form.tag, form.props, ...children]
        nodes = [element]
      }
      inline.set(index, nodes)
    }
    return nodes
  }
  const parts = (list: PrepassPart[]): MdNode[] =>
    list.flatMap((part) => {
      if (typeof part !== "string") return [component(part)]
      const used = isSplit ? definitionsFor(part) : ""
      return used ? afterMark(segment(`${used}${MARK}${part}`)) : segment(part)
    })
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

/** The texts in `[…]` of `text` that may name a link definition, as labels are compared: case and the space between words make no difference. */
function labelKeys(text: string): Set<string> {
  const keys = new Set<string>()
  let open = -1
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (char === "\\") index++
    else if (char === "[") open = index
    else if (char === "]" && open !== -1) {
      const key = text
        .slice(open + 1, index)
        .replace(/[\s>]+/g, " ")
        .trim()
      // Lower case first: "ẞ" and "ß" are one letter only as "SS".
      keys.add(key.toLowerCase().toUpperCase())
      open = -1
    }
  }
  return keys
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

const isParagraphOf = (node: MdNode | undefined, text: string): boolean =>
  typeof node === "object" && node[0] === "p" && node.length === 3 && node[2] === text

/** Whether the last element in `node`, at any depth, is code or HTML. */
function endsInSource(node: MdNode | undefined): boolean {
  let last = node
  while (typeof last === "object" && last[0] !== "pre" && last[0] !== "html") last = childrenOf(last).at(-1)
  return typeof last === "object"
}

const isMark = (node: MdNode): boolean => isParagraphOf(node, INLINE_CLOSE)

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
  if (typeof first === "string" && first.startsWith(INLINE_CLOSE)) {
    const rest = first.slice(INLINE_CLOSE.length).trimStart()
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
