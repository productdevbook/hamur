import { useSearchCollection } from "@hamur/content/html"
import { publishedId } from "../../lib/heading-id.ts"
import { SECTIONS } from "../../lib/nav-groups.ts"

export interface Row {
  href: string
  title: string
  group: string
}

const LIMIT = 40

const PAGES: Row[] = [
  { href: "/docs", title: "All docs", group: "Docs" },
  ...SECTIONS.flatMap((section) =>
    section.groups.flatMap((group) =>
      Object.entries(group.pages).map(([href, title]) => ({
        href,
        title,
        group: section.title === group.title ? section.title : `${section.title}, ${group.title}`,
      })),
    ),
  ),
]

const hrefOf = (id: string): string => {
  const [path, fragment] = id.split("#")
  return fragment === undefined ? path! : `${path}#${publishedId(fragment)}`
}

const docs = () => useSearchCollection("docs")

/** Starts loading the search index. */
export function warm(): Promise<void> {
  return docs()
    .init()
    .catch(() => {})
}

const CODE = /^(?:hamur_?)?([ew]?)(\d{4})$/

async function sections(query: string): Promise<Row[]> {
  const code = CODE.exec(query)
  const queries = code
    ? (code[1] ? [code[1]] : ["e", "w"]).map((kind) => `HAMUR_${kind.toUpperCase()}${code[2]}`)
    : [query]
  const hits = (await Promise.all(queries.map((term) => docs().search(term, { limit: LIMIT })))).flat()
  const rows = hits.map((hit) => ({
    href: hit.titles.length ? hrefOf(hit.id) : hit.id.split("#")[0]!,
    title: hit.title,
    group: hit.titles.length ? `in ${hit.titles[0]}` : "",
  }))
  const own = (row: Row) => queries.some((term) => row.href.split("#")[0]!.endsWith(`/${term}`))
  return code ? [...rows.filter(own), ...rows.filter((row) => !own(row))] : rows
}

const rank = ({ title }: Row, word: string): number => {
  const at = title.toLowerCase().indexOf(word)
  return at < 0 ? 2 : at ? 1 : 0
}

/** The pages of the menu for an empty query; else those whose name or group has its words, then the best sections of the docs. `missing` are the pages this build does not have. */
export async function find(query: string, missing: string[]): Promise<Row[]> {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const pages = PAGES.filter(
    (row) =>
      !missing.includes(row.href) && words.every((word) => `${row.title} ${row.group}`.toLowerCase().includes(word)),
  )
  if (!words.length) return pages
  const named = pages.sort((a, b) => rank(a, words[0]!) - rank(b, words[0]!))
  const taken = new Set(named.map((row) => row.href))
  return [...named, ...(await sections(words.join(" "))).filter((row) => !taken.has(row.href))].slice(0, LIMIT)
}
