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
import { isMdElement, MARKDOWN_TAGS } from "./nodes.ts"
import {
  EXTERNAL_LINKS_DEFAULTS,
  HEADING_LINK_DEPTH,
  TOC_DEFAULTS,
  WORDS_PER_MINUTE,
  type ParseMarkdownOptions,
} from "./options.ts"
import type { MarkdownDocument } from "./parse.ts"
import { createSlugger } from "./slug.ts"
import { toc } from "./toc.ts"

const MORE = "<!--more-->"
const WORD = /[\p{L}\p{N}]+/gu
const ANCHOR = "heading-anchor"
/** The prop that marks a link of `headingLinks`, its value the mode: no source gives a link a prop, and no renderer writes one of this name. */
const HEADING_LINK = "$headingLink"

/** What `parseMarkdown` reads from the AST of a document. */
export type DocumentFields = Pick<
  MarkdownDocument,
  "title" | "description" | "excerpt" | "headings" | "toc" | "text" | "readingTime"
>

/** The fields of `ast`, whose `<!--more-->` is taken out of it; `headings` are its own, with their ids. */
export function documentFields(
  ast: MdRoot,
  headings: MdHeading[],
  frontmatter: Readonly<Record<string, unknown>>,
  options: ParseMarkdownOptions,
): DocumentFields {
  const more = ast.findIndex((node, index) => index > 1 && isMore(node))
  const isParagraph = (node: MdNode) => isMdElement(node) && node[0] === "p"
  const firstParagraph = childrenOf(ast).find(isParagraph)
  const excerpt: MdRoot | undefined =
    more !== -1
      ? ["root", {}, ...(ast.slice(2, more) as MdNode[])]
      : firstParagraph === undefined
        ? undefined
        : ["root", {}, firstParagraph]
  if (more !== -1) ast.splice(more, 1)

  const firstH1 = options.contentHeading === false ? undefined : headings.find((heading) => heading.depth === 1)?.text
  const firstP = childrenOf(ast).find(isParagraph)
  const text = markdownText(ast)
  return {
    title: typeof frontmatter.title === "string" ? frontmatter.title : firstH1,
    description:
      typeof frontmatter.description === "string" ? frontmatter.description : firstP && textOf(firstP).trim(),
    excerpt,
    headings,
    toc: options.toc === false ? [] : toc(headings, { depth: options.toc?.depth ?? TOC_DEFAULTS.depth }),
    text,
    readingTime: Math.max(1, Math.ceil((text.match(WORD)?.length ?? 0) / (options.wordsPerMinute ?? WORDS_PER_MINUTE))),
  }
}

/**
 * A document kept as its AST, such as a row's body, as `parseMarkdown` gives its source: a copy of `stored` with the heading ids,
 * `externalLinks` and `headingLinks` of `options`, and its fields. Code is not highlighted and no plugin runs, which only a build does.
 */
export function storedDocument(stored: MdRoot, options: ParseMarkdownOptions = {}): DocumentFields & { ast: MdRoot } {
  const ast = withoutHeadingLinks(stored)
  const headings = setHeadingIds(ast, searchDepthOf(options))
  if (options.externalLinks) addExternalLinks(ast, options.externalLinks, options.siteUrl)
  const fields = documentFields(ast, headings, {}, options)
  if (options.headingLinks) addHeadingLinks(ast, options.headingLinks, options.headingLinkDepth)
  return { ast, ...fields }
}

export const searchDepthOf = ({ toc }: ParseMarkdownOptions): number =>
  (toc === false ? undefined : toc?.searchDepth) ?? TOC_DEFAULTS.searchDepth

/** An `a` whose `href` is absolute `http(s)` with another origin than `siteUrl` (any, without it) gets `target` and `rel`. */
export function addExternalLinks(
  ast: MdRoot,
  options: { target?: string; rel?: string[] },
  siteUrl: string | undefined,
): void {
  const target = options.target ?? EXTERNAL_LINKS_DEFAULTS.target
  const rel = (options.rel ?? EXTERNAL_LINKS_DEFAULTS.rel).join(" ")
  const origin = siteUrl === undefined ? undefined : new URL(siteUrl).origin
  const visit = (node: MdNode): void => {
    if (!isMdElement(node)) return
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

/** Runs after the text is read, so the `#` of a prepended anchor is not document text. */
export function addHeadingLinks(ast: MdRoot, mode: "prepend" | "wrap", depths: number[] = HEADING_LINK_DEPTH): void {
  const visit = (node: MdNode): void => {
    if (!isMdElement(node)) return
    const depth = headingDepth(node)
    if (depth === undefined) return void childrenOf(node).forEach(visit)
    if (!depths.includes(depth)) return
    const href = `#${node[1].id}`
    if (mode === "prepend")
      node.splice(2, 0, ["a", { class: ANCHOR, href, "aria-hidden": "true", [HEADING_LINK]: mode }, "#"])
    else node.splice(2, node.length - 2, ["a", { href, [HEADING_LINK]: mode }, ...childrenOf(node)])
  }
  visit(ast)
}

/** A copy of `ast` without the links `addHeadingLinks` put in its headings; a link of the author stays, also one to its own heading. */
export function withoutHeadingLinks(ast: MdRoot): MdRoot {
  const copy = structuredClone(ast)
  const visit = (node: MdNode): void => {
    if (!isMdElement(node)) return
    if (headingDepth(node) === undefined) return void childrenOf(node).forEach(visit)
    const link = node[2]
    if (link === undefined || !isMdElement(link) || link[0] !== "a" || link[1].href !== `#${node[1].id}`) return
    if (link[1][HEADING_LINK] === "prepend") node.splice(2, 1)
    else if (link[1][HEADING_LINK] === "wrap") node.splice(2, 1, ...childrenOf(link))
  }
  visit(copy)
  return copy
}

export function setHeadingIds(ast: MdRoot, searchDepth: number): MdHeading[] {
  const unique = createSlugger()
  return collectHeadings(ast, searchDepth, (heading, text) => (heading[1] = { ...heading[1], id: unique(text) }))
}

/** Every heading gets its id; `headings` lists those at most `searchDepth` component levels deep. */
export function collectHeadings(
  ast: MdRoot,
  searchDepth: number,
  setId?: (heading: MdElement, text: string) => void,
): MdHeading[] {
  const headings: MdHeading[] = []
  const visit = (node: MdNode, level: number): void => {
    if (!isMdElement(node)) return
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
