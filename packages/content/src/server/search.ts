/// <reference path="../env.d.ts" />
import searches from "#hamur/content/search"
import type { HamurEvent } from "hamur/server"
import { searchIndex, type SearchHit } from "../runtime/search.ts"
import type { SearchOptions } from "../runtime/search-store.ts"

/** Ranks `query` with the collection's search index, the file the browser loads, so a handler and `useSearchCollection` give one answer. */
export async function searchCollection(
  _event: HamurEvent,
  name: string,
  query: string,
  { limit = 20 }: SearchOptions = {},
): Promise<SearchHit[]> {
  const load = Object.hasOwn(searches, name) ? searches[name] : undefined
  if (!load)
    throw new Error(
      `searchCollection(${JSON.stringify(name)}): add ${JSON.stringify(name)} to content.search.collections`,
    )
  if (typeof query !== "string") throw new TypeError(`search: the query is a string (got ${JSON.stringify(query)})`)
  if (!Number.isSafeInteger(limit) || limit < 0) throw new TypeError("search: limit must be a non-negative integer")
  return searchIndex((await load()).default, query, limit)
}
