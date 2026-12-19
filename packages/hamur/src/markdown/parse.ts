import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E1320 } from "../shared/diagnostics/build/HAMUR_E1320.ts"
import { HAMUR_E1300 } from "../shared/diagnostics/build/HAMUR_E1300.ts"
import {
  childrenOf,
  headingDepth,
  markdownText,
  textOf,
  type MdElement,
  type MdHeading,
  type MdNode,
  type MdRoot,
} from "./ast.ts"
import { splitFrontmatter } from "./frontmatter.ts"
import {
  EXTERNAL_LINKS_DEFAULTS,
  HEADING_LINK_DEPTH,
  TOC_DEFAULTS,
  WORDS_PER_MINUTE,
  type ParseMarkdownOptions,
} from "./options.ts"
import { createMarkdownFile, runMarkdownPlugins, type MarkdownPlugins } from "./plugins.ts"
import { createSlugger } from "./slug.ts"
import { toc, type TocLink } from "./toc.ts"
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

const MORE = "<!--more-->"
const LABEL = `${INLINE_CLOSE} `
/** A paragraph of U+FDD1 alone between a text and the definitions carried with it, so nothing on the definitions' side is kept. */
const MARK = `\n\n${INLINE_CLOSE}\n\n`
const WORD = /[\p{L}\p{N}]+/gu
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
  const searchDepth = (options.toc === false ? undefined : options.toc?.searchDepth) ?? TOC_DEFAULTS.searchDepth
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
  const more = ast.findIndex((node, index) => index > 1 && isMore(node))
  const firstParagraph = ast.find((node, index) => index > 1 && typeof node !== "string" && node[0] === "p") as
    MdNode | undefined
  const excerpt: MdRoot | undefined =
    more !== -1
      ? ["root", {}, ...(ast.slice(2, more) as MdNode[])]
      : firstParagraph === undefined
        ? undefined
        : ["root", {}, firstParagraph]
  if (more !== -1) ast.splice(more, 1)

  const firstH1 = options.contentHeading === false ? undefined : headings.find((heading) => heading.depth === 1)?.text
  const firstP = childrenOf(ast).find((node) => typeof node !== "string" && node[0] === "p")
  const text = markdownText(ast)
  const document: MarkdownDocument = {
    ast,
    frontmatter,
    title: typeof frontmatter.title === "string" ? frontmatter.title : firstH1,
    description:
      typeof frontmatter.description === "string" ? frontmatter.description : firstP && textOf(firstP).trim(),
    excerpt,
    headings,
    toc: options.toc === false ? [] : toc(headings, { depth: options.toc?.depth ?? TOC_DEFAULTS.depth }),
    text,
    readingTime: Math.max(1, Math.ceil((text.match(WORD)?.length ?? 0) / (options.wordsPerMinute ?? WORDS_PER_MINUTE))),
    components: componentNames(ast),
    assets: imageAssets(ast),
  }
  if (options.headingLinks) addHeadingLinks(ast, options.headingLinks, options.headingLinkDepth ?? HEADING_LINK_DEPTH)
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

/** An `a` whose `href` is absolute `http(s)` with another origin than `siteUrl` (any, without it) gets `target` and `rel`. */
function addExternalLinks(
  ast: MdRoot,
  options: { target?: string; rel?: string[] },
  siteUrl: string | undefined,
): void {
  const target = options.target ?? EXTERNAL_LINKS_DEFAULTS.target
  const rel = (options.rel ?? EXTERNAL_LINKS_DEFAULTS.rel).join(" ")
  const origin = siteUrl === undefined ? undefined : new URL(siteUrl).origin
  const visit = (node: MdNode): void => {
    if (typeof node === "string") return
    if (
      node[0] === "a" &&
      typeof node[1].href === "string" &&
      /^https?:\/\//i.test(node[1].href) &&
      URL.canParse(node[1].href) &&
      new URL(node[1].href).origin !== origin
    ) {
      node[1] = { ...node[1], ...(target === "" ? {} : { target }), ...(rel === "" ? {} : { rel }) }
    }
    for (const child of childrenOf(node)) visit(child)
  }
  visit(ast)
}

/** Runs after `text` is read, so the `#` of a prepended anchor is not document text. */
function addHeadingLinks(ast: MdRoot, mode: "prepend" | "wrap", depths: number[]): void {
  const visit = (node: MdNode): void => {
    if (typeof node === "string") return
    const depth = headingDepth(node)
    if (depth === undefined) return void childrenOf(node).forEach(visit)
    if (!depths.includes(depth)) return
    const href = `#${node[1].id}`
    if (mode === "prepend") node.splice(2, 0, ["a", { class: "heading-anchor", href, "aria-hidden": "true" }, "#"])
    else node.splice(2, node.length - 2, ["a", { href }, ...childrenOf(node)])
  }
  visit(ast)
}

function setHeadingIds(ast: MdRoot, searchDepth: number): MdHeading[] {
  const unique = createSlugger()
  return collectHeadings(ast, searchDepth, (heading, text) => (heading[1] = { ...heading[1], id: unique(text) }))
}

/** Every heading gets its id; `headings` lists those at most `searchDepth` component levels deep. */
function collectHeadings(
  ast: MdRoot,
  searchDepth: number,
  setId?: (heading: MdElement, text: string) => void,
): MdHeading[] {
  const headings: MdHeading[] = []
  const visit = (node: MdNode, level: number): void => {
    if (typeof node === "string") return
    const depth = headingDepth(node)
    if (depth !== undefined) {
      const text = textOf(node).trim()
      setId?.(node, text)
      if (level <= searchDepth) headings.push({ depth, id: typeof node[1].id === "string" ? node[1].id : "", text })
      return
    }
    const inner = MARKDOWN_TAGS.has(node[0]) ? level : level + 1
    for (const child of childrenOf(node)) visit(child, inner)
  }
  visit(ast, 0)
  return headings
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

/** `<!--more-->` is an `html` node, or with `markdown.html: false` a paragraph of exactly that text. */
function isMore(node: MdNode | MdRoot[1]): boolean {
  if (!Array.isArray(node)) return false
  const element = node as MdElement
  return (
    (element[0] === "html" || element[0] === "p") &&
    element.length === 3 &&
    typeof element[2] === "string" &&
    element[2].trim() === MORE
  )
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
