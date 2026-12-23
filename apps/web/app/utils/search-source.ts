import { $fetch } from "hamur/app"
import { useSearchCollection } from "@hamur/content/html"
import { publishedId } from "../../lib/heading-id.ts"
import { best, near } from "./match.ts"
import { PAGES } from "./pages.ts"
import type { Row } from "./pages.ts"

export interface Found {
  groups: { title: string; count: number; rows: Row[] }[]
  /** Pages with a name like what was typed, when nothing has it. */
  close: Row[]
  /** The text of the docs was searched too. */
  done: boolean
}

const PAGE_LIMIT = 12
const NAME_LIMIT = 8
const TEXT_LIMIT = 20

export const everyPage = (missing: string[]): Row[] => PAGES.filter(({ href }) => !missing.includes(href))

const docs = () => useSearchCollection("docs")

/** The public names of the API, by page. */
let names: Promise<Row[]> | undefined

const loadNames = (): Promise<Row[]> =>
  (names ??= $fetch<Record<string, [name: string, id: string][]>>("/api-names.json")
    .then((pages) =>
      Object.entries(pages).flatMap(([page, list]) =>
        list.map(([title, id]) => ({ href: `/api-reference/${page}#${id}`, title, group: page })),
      ),
    )
    .catch(() => {
      names = undefined
      return []
    }))

/** Starts loading the names and the search index. */
export function warm(): void {
  void loadNames()
  void docs()
    .init()
    .catch(() => {})
}

const CODE = /^(?:hamur_?)?([ew]?)(\d{4})$/i

const hrefOf = (id: string): string => {
  const [path, fragment] = id.split("#")
  return fragment === undefined ? path! : `${path}#${publishedId(fragment)}`
}

/** The sections of the docs that hold the words; the page of an error code comes first. */
async function sections(query: string): Promise<Row[]> {
  const code = CODE.exec(query)
  const queries = code
    ? (code[1] ? [code[1]] : ["e", "w"]).map((kind) => `HAMUR_${kind.toUpperCase()}${code[2]}`)
    : [query]
  const hits = (await Promise.all(queries.map((term) => docs().search(term, { limit: TEXT_LIMIT })))).flat()
  const rows = hits.map((hit) => ({
    href: hit.titles.length ? hrefOf(hit.id) : hit.id.split("#")[0]!,
    title: hit.title,
    group: hit.titles[0] ?? "",
  }))
  const own = (row: Row) => queries.some((term) => row.href.split("#")[0]!.endsWith(`/${term}`))
  return code ? [...rows.filter(own), ...rows.filter((row) => !own(row))] : rows
}

/** The pages and names that are called `query`, then the sections of the docs with its words: first what is known at once, then all of it. */
export async function* find(query: string, missing: string[]): AsyncGenerator<Found> {
  const pages = everyPage(missing)
  const text = ({ title, group }: Row): [string, string] => [title, group]
  const called = best(pages, query, text)
  const group = (title: string, rows: Row[], limit: number) =>
    rows.length ? [{ title, count: rows.length, rows: rows.slice(0, limit) }] : []
  const first = group("Pages", called, PAGE_LIMIT)
  yield { groups: first, close: near(pages, query, ({ title }) => title), done: false }
  const [api, words] = await Promise.all([loadNames(), sections(query).catch(() => [])])
  const named = best(api, query, ({ title }) => [title, ""])
  const taken = new Set([...called, ...named].map((row) => row.href))
  yield {
    groups: [
      ...first,
      ...group("Names", named, NAME_LIMIT),
      ...group(
        "In the text",
        words.filter((row) => !taken.has(row.href)),
        TEXT_LIMIT,
      ),
    ],
    close: near(pages, query, ({ title }) => title),
    done: true,
  }
}
