/// <reference path="../env.d.ts" />
import searches from "#hamur/content/search"
import type { HamurEvent } from "hamur/server"
import { searchIndex, type SearchHit } from "../runtime/search.ts"
import type { SearchOptions } from "../runtime/search-store.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5376 } from "hamur/diagnostics/content/HAMUR_E5376"
import { HAMUR_E5384 } from "hamur/diagnostics/content/HAMUR_E5384"
import { HAMUR_E5385 } from "hamur/diagnostics/content/HAMUR_E5385"

/** Ranks `query` with the collection's search index, the file the browser loads, so a handler and `useSearchCollection` give one answer. */
export async function searchCollection(
  _event: HamurEvent,
  name: string,
  query: string,
  { limit = 20 }: SearchOptions = {},
): Promise<SearchHit[]> {
  const load = Object.hasOwn(searches, name) ? searches[name] : undefined
  if (!load) throw new DiagnosticError(HAMUR_E5376, { call: "searchCollection", name: JSON.stringify(name) })
  if (typeof query !== "string") throw new DiagnosticError(HAMUR_E5384, { shown: JSON.stringify(query) })
  if (!Number.isSafeInteger(limit) || limit < 0) throw new DiagnosticError(HAMUR_E5385, {})
  return searchIndex((await load()).default, query, limit)
}
