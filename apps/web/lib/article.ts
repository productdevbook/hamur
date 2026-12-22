import type { MdElement, MdNode, MdRoot } from "hamur/markdown"
import { childrenOf, isTag, readTable, textOf, withChildren } from "./ast.ts"
import type { LibraryFile } from "./code.ts"
import { publishedId } from "./heading-id.ts"
import { menuPages, sideNav } from "./nav.ts"
import { stand } from "./objects.ts"
import type { ObjectName } from "./objects.ts"
import { pageFoot, pageHead, requestLine, toc, tocOf } from "./page.ts"
import { render } from "./render.ts"

/** What the pages read of an entry of the `docs` collection. The fields after `body` come from `build/page-data.ts`. */
export interface DocPage {
  path: string
  title: string | undefined
  description: string | undefined
  body: MdRoot
  source?: string
  libraries?: LibraryFile[]
  starter?: string[]
  module?: { name: string; kind: "module" | "package"; usage?: string }
  modulePages?: Record<string, string>
  error?: ErrorFacts
}

export interface ErrorFacts {
  area: string
  from: string
  to: string
  retired?: true
  usage?: true
  previous?: { code: string; title: string }
  next?: { code: string; title: string }
}

export interface Article {
  /** HTML of the `h1`. */
  title: string
  id: string | undefined
  /** The blocks after the `h1`. */
  nodes: MdNode[]
}

/** How a kind of page differs from a plain article. All but `nodes`, `wide`, `className` and `tocTitle` is HTML. */
export interface Variant {
  nodes?: MdNode[]
  object?: string
  lead?: string
  /** Controls in the request line. */
  tools?: string
  /** A band between the request line and the text. */
  band?: string
  /** Above the text. */
  before?: string
  /** Above the table of contents. */
  rail?: string
  /** No column for the table of contents, for a page of tables. */
  wide?: boolean
  className?: string
  tocTitle?: string
}

const OBJECTS: Record<string, ObjectName> = {
  "Your tools": "m-devtools",
  "Coming from another framework": "p-move",
  "Data and forms": "p-data",
  Server: "p-server",
  Storage: "p-data",
  "Accounts and security": "m-auth",
  "Quality and operations": "m-test-utils",
  Recipes: "o-recipe",
  "Recipes with a library": "o-recipe",
  "Third-party scripts": "m-scripts",
  "Web analytics": "m-scripts",
  "Product analytics and tags": "m-scripts",
  Ads: "m-scripts",
  "Maps, video and embeds": "m-scripts",
  "Chat, payments and login": "m-scripts",
  CMS: "m-cms",
  "Extend Hamur": "m-vite-compat",
  "Go live": "p-deploy",
  "Step by step": "p-deploy",
  "Caching and updates": "p-cache",
  "Your own server": "p-server",
  "Commands and build": "p-server",
  API: "o-api",
  "API of data modules": "o-api",
  "API of page modules": "o-api",
  "API of tools": "o-api",
  "Guide details": "o-api",
  Project: "o-book",
}

const LIBRARY_LINE = /^(React|Vue|Preact|Svelte|Solid|Angular|Qwik|HTML|html):$/
const NAMED_LIKE_APP =
  /^(?:examples\/[^/]+|[^/]+)\/((?:app|server|public|content|layers|test)\/.+|(?:hamur|content)\.config\.ts)$/

/** The samples whose folder says nothing about their place in the reader's app. */
const PAGE_SAMPLES: Record<string, string> = {
  "routing/dash.error.tsx": "app/pages/dash.error.tsx",
  "routing/old.tsx": "app/pages/old.tsx",
  "routing/blog/index.tsx": "app/pages/blog/index.tsx",
}

const extension = (name: string): string => /\.(\w+)$/.exec(name)?.[1] ?? ""

/** The file of the reader's app that a sample stands for: from its folder, its code, or the path that the text before it names. */
function appFile(sample: string, code: string, before: MdNode | undefined): string | undefined {
  const own = NAMED_LIKE_APP.exec(sample)?.[1] ?? PAGE_SAMPLES[sample]
  if (own) return own
  if (sample.endsWith(".ts") && /export default defineConfig\(/.test(code)) return "hamur.config.ts"
  if (!before || isTag(before, "pre", "table")) return undefined
  const named: string[] = []
  const collect = (node: MdNode): void => {
    if (typeof node === "string") return
    if (node[0] === "code") named.push(textOf(node))
    else childrenOf(node).forEach(collect)
  }
  collect(before)
  return named.findLast((name) => /^[\w.$@/[\]-]+$/.test(name) && extension(name) === extension(sample))
}

function blocks(list: MdNode[]): MdNode[] {
  return list.map((node, at) => {
    if (isTag(node, "pre")) {
      const { filename, ...props } = node[1]
      const shown =
        typeof filename === "string" ? appFile(filename, textOf(node), list.slice(0, at).findLast(isBlock)) : undefined
      return ["pre", { ...props, ...(shown ? { filename: shown } : {}) }, ...childrenOf(node)] as MdElement
    }
    if (isTag(node, "table")) return table(node)
    if (isTag(node, "blockquote")) return note(node)
    return isTag(node, "ul", "ol", "li") ? withChildren(node, blocks(childrenOf(node))) : node
  })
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
      const name = typeof code[1].filename === "string" ? code[1].filename : undefined
      files.push({
        id: library.toLowerCase(),
        library: library === "html" ? "HTML" : library,
        language: String(code[1].language ?? "text"),
        code: textOf(code).trimEnd(),
        ...(name ? { name: appFile(name, textOf(code), undefined) ?? name.replace(/^[^/]+\//, "") } : {}),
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

/** A note such as "**Note.** …" gets the colour of a note. */
function note(node: MdElement): MdElement {
  const [first] = childrenOf(node)
  const [strong] = isTag(first, "p") ? childrenOf(first) : []
  return isTag(strong, "strong") ? withChildren(node, childrenOf(node), { class: "note" }) : node
}

function table(node: MdElement): MdElement {
  const { heads } = readTable(node)
  const facts = heads.every((head) => !head.trim())
  const names = [
    heads.length > 2 ? "cols" : "",
    facts ? "facts" : "",
    heads.length > 3 ? "many" : "",
    String(node[1].class ?? ""),
  ]
  const labelled = (row: MdElement): MdElement =>
    withChildren(
      row,
      childrenOf(row).map((cell, at) =>
        isTag(cell, "td") && heads.length > 2 && heads[at]?.trim()
          ? withChildren(cell, childrenOf(cell), { "data-h": heads[at]!.trim() })
          : cell,
      ),
    )
  const rows = (part: MdNode): MdNode =>
    isTag(part, "tr")
      ? labelled(part)
      : isTag(part, "tbody", "thead")
        ? withChildren(part, childrenOf(part).map(rows))
        : part
  return withChildren(
    node,
    childrenOf(node)
      .filter((part) => !(facts && isTag(part, "thead")))
      .map(rows),
    {
      class: names.filter(Boolean).join(" "),
      "aria-label": `Table: ${heads.filter((head) => head.trim()).join(", ") || "facts"}`,
    },
  )
}

/** A page with `libraries` shows the same page of every example app in place of this sample. */
const POST_SAMPLE = "react/blog-post.tsx"
const LEAD_LIMIT = 420

/** Takes the title off a page and gives each block what its look needs. */
export function readArticle(page: DocPage): Article {
  const list = childrenOf(page.body as unknown as MdElement).filter(isBlock)
  const at = list.findIndex((node) => isTag(node, "h1"))
  const title = list[at] as MdElement | undefined
  const rest = list
    .toSpliced(at, at < 0 ? 0 : 1)
    .map((node) =>
      page.libraries && isTag(node, "pre") && node[1].filename === POST_SAMPLE ? tabs(page.libraries) : node,
    )
  return {
    title: title ? render(childrenOf(title)) : (page.title ?? ""),
    id: title && typeof title[1].id === "string" ? publishedId(title[1].id) : undefined,
    nodes: blocks(libraries(rest)),
  }
}

/** The first paragraph in larger type, unless it is a long one. */
function largeFirst(nodes: MdNode[]): MdNode[] {
  const [first, ...rest] = nodes
  return isTag(first, "p") && textOf(first).length < LEAD_LIMIT
    ? [withChildren(first, childrenOf(first), { class: "first-p" }), ...rest]
    : nodes
}

export function articlePage(page: DocPage, article: Article, variant: Variant = {}): string {
  const { path } = page
  const { wide = false, className = "", before = "", rail = "", band = "", tools = "" } = variant
  const html = render(largeFirst(variant.nodes ?? article.nodes))
  const contents = toc(tocOf(html), variant.tocTitle)
  const group = menuPages().find((entry) => entry.path === path)?.group.title ?? ""
  return `${pageHead(path, {
    title: article.title,
    id: article.id,
    lead: variant.lead,
    object: variant.object ?? stand(OBJECTS[group] ?? "p-page"),
  })}
${requestLine(path, { toc: contents !== "", tools })}
${band}
<div class="wrap dgrid${wide ? " wide" : ""}${className ? ` ${className}` : ""}">
<div class="side">${sideNav(path)}</div>
<main id="main" tabindex="-1"><article class="prose">${before}${html}${pageFoot(path, page.source)}</article></main>
<div class="rail"${wide ? " hidden" : ""}>${rail}${contents}</div>
</div>`
}
