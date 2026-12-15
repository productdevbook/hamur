import { useSearchCollection } from "@hamur/content/html"
import { queryCollection, queryCollectionSearchSections } from "@hamur/content/query"
import { publishedId } from "../../lib/heading-id.ts"

export interface Row {
  href: string
  title: string
  excerpt?: string
  group: string
}

const LIMIT = 8
const EXCERPT = 90

const groupOf = (path: string): string => {
  const segments = path.split("/").filter(Boolean)
  return segments.length > 1 ? segments[0]!.replace(/-/g, " ").replace(/^./, (char) => char.toUpperCase()) : "Guide"
}

function excerptOf(text: string, term: string): string {
  const at = text.toLowerCase().indexOf(term)
  if (at < 0) return text.slice(0, EXCERPT)
  const start = Math.max(0, at - 30)
  return `${start ? "…" : ""}${text.slice(start, start + EXCERPT)}`
}

const hrefOf = (id: string): string => {
  const [path, fragment] = id.split("#")
  return fragment === undefined ? path! : `${path}#${publishedId(fragment)}`
}

const docs = () => useSearchCollection("docs")

let texts: Promise<Map<string, string>> | undefined
const textOf = () =>
  (texts ??= queryCollectionSearchSections("docs", { ignoredTags: ["pre"] }).then(
    (sections) => new Map(sections.map((section) => [section.id, section.content])),
  ))

/** Starts loading the search index. */
export function warm(): Promise<void> {
  return docs()
    .init()
    .catch(() => {})
}

/** Every page for an empty query, else the best sections for it. */
export async function find(query: string): Promise<Row[]> {
  const term = query.toLowerCase().split(/\s+/).filter(Boolean)[0]
  if (term === undefined) {
    const pages = await queryCollection("docs").select("path", "title").all()
    return pages.map((page) => ({ href: page.path, title: page.title ?? page.path, group: groupOf(page.path) }))
  }
  const [hits, bodies] = await Promise.all([docs().search(query, { limit: LIMIT }), textOf()])
  return hits.map((hit) => ({
    href: hrefOf(hit.id),
    title: hit.title,
    excerpt: excerptOf(bodies.get(hit.id) ?? hit.titles.join(" › "), term),
    group: groupOf(hit.id.split("#")[0]!),
  }))
}
