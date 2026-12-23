import type { MdElement, MdNode, MdRoot } from "hamur/markdown"
import { childrenOf, isTag, readTable, textOf, withChildren } from "./ast.ts"
import { appFile } from "./app-file.ts"
import type { CodeFile, LibraryFile } from "./code.ts"
import type { ApiName } from "./api-names.ts"
import { publishedId } from "./heading-id.ts"
import { crumb, neighbours, sideNav } from "./nav.ts"
import { article, block, frame, sourceUrl, tocOf, wall } from "./page.ts"
import { escapeHtml } from "./html.ts"
import { render } from "./render.ts"

/** What the pages read of an entry of the `docs` collection. The fields after `body` come from `build/page-data.ts`. */
export interface DocPage {
  path: string
  title: string | undefined
  description: string | undefined
  body: MdRoot
  source?: string
  libraries?: LibraryFile[]
  module?: ModulePage
  /** The modules to pick from. */
  modules?: Pick<ModulePage, "name" | "kind" | "options" | "libraries">[]
  /** Files of `samples/` that the page shows beside its text. */
  samples?: Record<string, string>
  /** The number of names on each page of the API reference. */
  apiCounts?: Record<string, number>
  /** The commands that build with the preset and send its output off. */
  deploy?: string
  error?: ErrorFacts
}

/** A first-party module and what its page shows of the code. */
export interface ModulePage {
  name: string
  kind: "module" | "package"
  version: string
  usage?: string
  /** The options an app starts with, as code. */
  options?: string
  /** The files a new app gets with it, by path. */
  files?: Record<string, string>
  /** The packages an app has beside it. */
  peers: string[]
  libraries: string[]
  names: ApiName[]
  configure?: CodeFile
  use?: CodeFile
}

export interface ErrorFacts {
  area: string
  from: string
  to: string
  retired?: true
  usage?: true
  /** The codes before it and after it, the nearest first. */
  before: { code: string; title: string }[]
  after: { code: string; title: string }[]
}

export interface Article {
  /** HTML of the `h1`. */
  title: string
  id: string | undefined
  /** The blocks after the `h1`. */
  nodes: MdNode[]
}

/** How a kind of page differs from a plain article. All but `nodes` and `toc` is HTML. */
export interface Variant {
  nodes?: MdNode[]
  crumb?: string
  title?: string
  lead?: string
  /** On the wall, below the lead. */
  object?: string
  /** Bands between the wall and the text. */
  bands?: string
  /** Above the text. */
  before?: string
  /** Below the text. */
  after?: string
  /** In the column beside the text. */
  more?: string
  /** The text is a band of its own, without the column and the links to other pages. */
  alone?: boolean
  /** The text has more room: a list of packages, wide tables. */
  wide?: boolean
  /** The `h3` headings are in the list of headings too. */
  deep?: boolean
  /** The links at the end; the pages beside it in the menu by default. */
  pager?: string
  /** The menu beside the page; the one of its section by default. */
  side?: string
  /** The whole wall, in place of the one with these parts. */
  wall?: string
  source?: string
}

const LIBRARY_LINE = /^(React|Vue|Preact|Svelte|Solid|Angular|Qwik|HTML|html):$/
const extension = (name: string): string => /\.(\w+)$/.exec(name)?.[1] ?? ""

/** The file that a sample stands for, else the path that the text before it names, else its own path. */
function namedFile(sample: string, code: string, before: MdNode | undefined): string {
  const own = appFile(sample, code)
  if (own) return own
  if (!before || isTag(before, "pre", "table")) return sample
  const named: string[] = []
  const collect = (node: MdNode): void => {
    if (typeof node === "string") return
    if (node[0] === "code") named.push(textOf(node))
    else childrenOf(node).forEach(collect)
  }
  collect(before)
  return named.findLast((name) => /^[\w.$@/[\]-]+$/.test(name) && extension(name) === extension(sample)) ?? sample
}

const LISTS: Record<string, string> = { ul: "sv-ul", ol: "u-steps" }

/** Blocks with what their look needs. */
export function dressed(list: MdNode[]): MdNode[] {
  return list.map((node, at) => {
    if (isTag(node, "pre")) {
      const sample = sampleOf(node)
      const filename = sample && namedFile(sample, textOf(node), list.slice(0, at).findLast(isBlock))
      return ["pre", { ...node[1], ...(filename ? { filename } : {}) }, ...childrenOf(node)] as MdElement
    }
    if (isTag(node, "table")) return table(node)
    if (!isTag(node, "ul", "ol", "li")) return node
    const look = LISTS[node[0]]
    return withChildren(node, dressed(childrenOf(node)), look ? { class: look } : {})
  })
}

/** The file named at the opening of a block. The parser ends it at the first `]`, which `[slug].tsx` has inside. */
function sampleOf({ 1: { meta, filename } }: MdElement): string | undefined {
  const named = /^\[(.+)\]$/.exec(String(meta ?? "").trim())?.[1]
  return named ?? (typeof filename === "string" ? filename : undefined)
}

const isBlock = (node: MdNode): boolean => typeof node !== "string" || node.trim() !== ""

/** Three examples in a row that only the library tells apart become one block with a tab for each. */
function libraries(list: MdNode[]): MdNode[] {
  const out: MdNode[] = []
  for (let at = 0; at < list.length;) {
    const files: LibraryFile[] = []
    let next = at
    for (;;) {
      const [line, code] = [list[next], list[next + 1]]
      const library = isTag(line, "p") ? LIBRARY_LINE.exec(textOf(line))?.[1] : undefined
      if (!library || !isTag(code, "pre")) break
      const name = sampleOf(code)
      files.push({
        id: library.toLowerCase(),
        library: library === "html" ? "HTML" : library,
        language: String(code[1].language ?? "text"),
        code: textOf(code).trimEnd(),
        ...(name ? { name: appFile(name, textOf(code)) ?? name.replace(/^[^/]+\//, "") } : {}),
      })
      next += 2
    }
    if (files.length >= 3) {
      out.push(tabs(files))
      at = next
    } else out.push(list[at++]!)
  }
  return out
}

const tabs = (files: LibraryFile[]): MdElement => ["library-tabs", { files: files as never }]

const isEmpty = (cell: MdNode): boolean => typeof cell !== "string" && textOf(cell).trim() === ""

/** The first cell of each row names it; a table without column names has no head. */
function table(node: MdElement): MdElement {
  const { heads } = readTable(node)
  const rows = (part: MdNode): MdNode => {
    if (isTag(part, "tbody")) return withChildren(part, childrenOf(part).map(rows))
    if (!isTag(part, "tr")) return part
    const [first, ...rest] = childrenOf(part).filter(isBlock)
    return isTag(first, "td") && !isEmpty(first)
      ? withChildren(part, [["th", { ...first[1], scope: "row" }, ...childrenOf(first)], ...rest])
      : part
  }
  return withChildren(
    node,
    childrenOf(node)
      .filter((part) => heads.some((head) => head.trim()) || !isTag(part, "thead"))
      .map(rows),
    { "aria-label": `Table: ${heads.filter((head) => head.trim()).join(", ") || "facts"}` },
  )
}

/** A page with `libraries` shows the same page of every example app in place of this sample. */
const POST_SAMPLE = "react/blog-post.tsx"

/** Takes the title off a page and gives each block what its look needs. */
export function readArticle(page: DocPage): Article {
  const list = childrenOf(page.body as unknown as MdElement).filter(isBlock)
  const at = list.findIndex((node) => isTag(node, "h1"))
  const title = list[at] as MdElement | undefined
  const rest = list
    .toSpliced(at, at < 0 ? 0 : 1)
    .map((node) =>
      page.libraries && isTag(node, "pre") && sampleOf(node) === POST_SAMPLE ? tabs(page.libraries) : node,
    )
  return {
    title: title ? render(childrenOf(title)) : escapeHtml(page.title ?? ""),
    id: title && typeof title[1].id === "string" ? publishedId(title[1].id) : undefined,
    nodes: dressed(libraries(rest)),
  }
}

const LEAD_LIMIT = 190
const SENTENCE_END = /[.!?](?=\s+[A-Z`]|\s*$)/

/** The first paragraph, which goes on the wall: all of a short one, the first sentence of a longer one. */
export function splitLead(nodes: MdNode[]): { lead: MdNode[]; rest: MdNode[] } {
  const none = { lead: [], rest: nodes }
  const [first, ...rest] = nodes
  if (!isTag(first, "p") || textOf(first).trimEnd().endsWith(":")) return none
  if (textOf(first).length <= LEAD_LIMIT) return { lead: childrenOf(first), rest }
  const parts = childrenOf(first)
  let length = 0
  for (const [at, part] of parts.entries()) {
    const end = typeof part === "string" ? SENTENCE_END.exec(part) : null
    if (end) {
      const text = part as string
      const cut = end.index + 1
      if (length + cut > LEAD_LIMIT) return none
      const after = [text.slice(cut).trimStart(), ...parts.slice(at + 1)].filter((node) => node !== "")
      return {
        lead: [...parts.slice(0, at), text.slice(0, cut)],
        rest: after.length ? [withChildren(first, after), ...rest] : rest,
      }
    }
    length += textOf(part).length
  }
  return none
}

export function articlePage(page: DocPage, content: Article, variant: Variant = {}): string {
  const { path } = page
  const { before = "", after = "", bands = "", more, deep } = variant
  const source = variant.source ?? (page.source && sourceUrl(page.source))
  const { lead, rest } = splitLead(variant.nodes ?? content.nodes)
  const own =
    variant.lead === undefined
      ? { lead: render(lead), nodes: rest }
      : { lead: variant.lead, nodes: variant.nodes ?? content.nodes }
  const html = `${before}${render(own.nodes)}${after}`
  return frame(
    `${
      variant.wall ??
      wall({
        crumb: variant.crumb ?? crumb(path, content.title),
        title: variant.title ?? content.title,
        id: content.id,
        lead: own.lead,
        object: variant.object,
      })
    }${bands}${
      variant.alone
        ? block(`<div class="u-prose">${html}</div>`, 'data-tone="soft"')
        : article(`${html}${variant.pager ?? neighbours(path)}`, { toc: tocOf(html, deep), source, more }, variant.wide)
    }`,
    variant.side ?? sideNav(path),
  )
}
