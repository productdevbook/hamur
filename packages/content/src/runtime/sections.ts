import type { MdNode, MdRoot } from "hamur/markdown"
import { withoutHeadingLinks } from "hamur/markdown/internal"
import { QueryError, type CollectionQueryBuilder } from "./query.ts"

export type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6"

/** The split of `queryCollectionSearchSections`. */
export interface SearchSectionsOptions {
  /** Tags whose text is left out of `content`, `pre` and `code` for example; default none. */
  ignoredTags?: string[]
  /** The shallowest heading that starts a section; default `"h1"`. */
  minHeading?: HeadingTag
  /** The deepest heading that starts a section; default `"h6"`. */
  maxHeading?: HeadingTag
}

export interface SearchSection {
  /** `<path>#<heading id>`, or the page's `path` for the text before its first section heading. */
  id: string
  title: string
  /** The titles of the headings above this section, outermost first. */
  titles: string[]
  content: string
  /** The heading's depth, 1 for the text before the first heading. */
  level: number
}

export interface ResolvedSectionOptions {
  ignored: ReadonlySet<string>
  min: number
  max: number
}

const BLOCKS = new Set([
  "root",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "ul",
  "ol",
  "li",
  "pre",
  "hr",
  "br",
  "html",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
])
const HEADING = /^h([1-6])$/

function depthOf(value: unknown, name: string): number {
  const match = typeof value === "string" ? HEADING.exec(value) : null
  if (!match) throw new QueryError(`${name} must be "h1" to "h6" (got ${JSON.stringify(value)})`)
  return Number(match[1])
}

export function resolveSectionOptions(options: SearchSectionsOptions = {}): ResolvedSectionOptions {
  const { ignoredTags = [], minHeading = "h1", maxHeading = "h6" } = options
  if (!Array.isArray(ignoredTags) || !ignoredTags.every((tag) => typeof tag === "string"))
    throw new QueryError(`ignoredTags must be an array of tag names (got ${JSON.stringify(ignoredTags)})`)
  const min = depthOf(minHeading, "minHeading")
  const max = depthOf(maxHeading, "maxHeading")
  if (min > max) throw new QueryError(`minHeading ${minHeading} is deeper than maxHeading ${maxHeading}`)
  return { ignored: new Set(ignoredTags), min, max }
}

function collect(node: MdNode, ignored: ReadonlySet<string>, out: string[]): void {
  if (typeof node === "string") return void out.push(node)
  const tag = node[0]
  if (ignored.has(tag) || tag === "html") return void out.push(" ")
  const block = BLOCKS.has(tag)
  if (block) out.push(" ")
  for (let i = 2; i < node.length; i++) collect(node[i] as MdNode, ignored, out)
  if (block) out.push(" ")
}

const plain = (parts: string[]): string => parts.join("").replace(/\s+/g, " ").trim()

export interface SectionedPage {
  path: string
  title?: string | undefined
  body: readonly unknown[]
}

/** Splits one page at the headings in `[min, max]`; the text before the first one is a section with the page's own title. The link `markdown.headingLinks` gives a heading is no text of it. */
export function sectionsOf(page: SectionedPage, { ignored, min, max }: ResolvedSectionOptions): SearchSection[] {
  const body: readonly unknown[] = withoutHeadingLinks(page.body as unknown as MdRoot)
  const out: SearchSection[] = []
  const stack: Array<{ depth: number; text: string }> = []
  let current = {
    id: page.path,
    title: page.title ?? "",
    titles: [] as string[],
    level: 1,
    parts: [] as string[],
    lead: true,
  }
  const close = (): void => {
    const content = plain(current.parts)
    if (!current.lead || content !== "" || (current.title !== "" && min > 1))
      out.push({ id: current.id, title: current.title, titles: current.titles, content, level: current.level })
  }
  for (let i = 2; i < body.length; i++) {
    const node = body[i] as MdNode
    const depth = typeof node === "string" ? 0 : Number(HEADING.exec(node[0])?.[1] ?? 0)
    if (depth >= min && depth <= max) {
      const element = node as Exclude<MdNode, string>
      const text: string[] = []
      for (let j = 2; j < element.length; j++) collect(element[j] as MdNode, new Set(), text)
      const title = plain(text)
      close()
      while (stack.length && stack[stack.length - 1]!.depth >= depth) stack.pop()
      const id = element[1]?.id
      current = {
        id: typeof id === "string" && id !== "" ? `${page.path}#${id}` : page.path,
        title,
        titles: stack.map((item) => item.text),
        level: depth,
        parts: [],
        lead: false,
      }
      stack.push({ depth, text: title })
    } else {
      collect(node, ignored, current.parts)
    }
  }
  close()
  return out
}

/** The sections of every page of a collection, over any `queryCollection` builder. */
export async function searchSectionsOf(
  query: () => CollectionQueryBuilder<Record<string, unknown>>,
  options?: SearchSectionsOptions,
): Promise<SearchSection[]> {
  let resolved: ResolvedSectionOptions
  try {
    resolved = resolveSectionOptions(options)
  } catch (error) {
    throw error instanceof QueryError ? new QueryError(`queryCollectionSearchSections: ${error.message}`) : error
  }
  const rows = (await query().select("path", "title", "body").all()) as unknown as Array<{
    path: string
    title?: string
    body: MdNode[]
  }>
  return rows.flatMap((row) => sectionsOf(row, resolved))
}
