import { readInput, runsInBrowser, searchNames, type ReadPlace, type ReadRecord } from "../shared/page-reads.ts"
import { asyncDataKey } from "./async-data.ts"
import type { DataResult } from "./data.ts"
import {
  searchOutputs,
  slotLoads,
  toResolvedRoute,
  type LayoutMap,
  type PageModule,
  type TableMatch,
} from "./routes.ts"

type ModulesOf = (chain: TableMatch["chain"]) => Promise<PageModule[]>

/** The search the page of `match` sees at the path of `url` with `query`; empty when its schemas refuse it. */
export async function searchAt(
  url: URL,
  query: string,
  match: TableMatch,
  modulesOf: ModulesOf,
): Promise<ReadPlace["search"]> {
  const at = new URL(url)
  at.search = query
  const modules = await modulesOf(match.chain)
  try {
    return (await searchOutputs(toResolvedRoute(at, match, modules), modules)).search
  } catch {
    return {}
  }
}

/** The page at `url` and the `query` its payload file was rendered for. */
export interface BuiltPage {
  url: URL
  query: string
  match: TableMatch
  /** The name of the layout around the page. */
  layout: string | undefined
  layouts: LayoutMap
  modulesOf: ModulesOf
}

/**
 * `file` without each read that has another input at `url` than at the query the build rendered the file for, so the page asks for its
 * own value. The whole level goes where a function of `app/` reads, which the browser does not run, or the page's code did not load.
 */
export async function ownReads(
  file: DataResult,
  { url, query, match, layout, layouts, modulesOf }: BuiltPage,
): Promise<DataResult> {
  if (file.type !== "data" || !file.reads) return file
  const whole = new URLSearchParams(url.search)
  whole.sort()
  if (whole.toString() === query) return file
  const reads = { ...file.reads }
  const around = layout === undefined ? undefined : layouts[layout]?.reads
  const parts = [
    {
      match,
      levels: [[`layout:${layout}`, around] as const, ...match.chain.map(({ name, reads }) => [name, reads] as const)],
    },
    ...slotLoads(match, undefined, true).map((slot) => ({
      match: slot.match,
      levels: slot.match.chain.map(({ name, reads }) => [name, reads] as const),
    })),
  ]
  for (const part of parts) {
    const levels = part.levels.filter(([level, records]) => reads[level] && searchNames(records).length)
    if (!levels.length) continue
    const places = await Promise.all(
      [url.search, query].map((search) => searchAt(url, search, part.match, modulesOf)),
    ).catch(() => undefined)
    if (!places) {
      for (const [level] of levels) delete reads[level]
      continue
    }
    const [shown, built] = places
    const input = ({ i }: ReadRecord, search: ReadPlace["search"]) =>
      asyncDataKey({ id: "" }, readInput(i, { params: part.match.params, search }))
    for (const [level, records] of levels) {
      const kept = Object.entries(reads[level]!).filter(([name]) => {
        const record = records?.[name]
        return !record || input(record, shown!) === input(record, built!)
      })
      if (kept.length === Object.keys(reads[level]!).length) continue
      if (runsInBrowser(records)) reads[level] = Object.fromEntries(kept)
      else delete reads[level]
    }
  }
  return { ...file, reads }
}
