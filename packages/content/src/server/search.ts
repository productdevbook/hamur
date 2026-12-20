/// <reference path="../env.d.ts" />
import searches from "#hamur/content/search"
import type { HamurEvent } from "hamur/server"
import { searchIndex, type SearchHit } from "../runtime/search.ts"
import { searchOption } from "../runtime/search-option.ts"
import { dbStore } from "../runtime/server-store.ts"
import type { SearchOptions } from "../runtime/search-store.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5376 } from "../diagnostics/HAMUR_E5376.ts"
import { HAMUR_E5384 } from "../diagnostics/HAMUR_E5384.ts"
import { HAMUR_E5385 } from "../diagnostics/HAMUR_E5385.ts"
import { readGrant } from "./read.ts"

/** Ranks `query` with the collection's search index, the file the browser loads, so a handler and `useSearchCollection` give one answer. */
export async function searchCollection(
  event: HamurEvent,
  name: string,
  query: string,
  { limit = 20 }: SearchOptions = {},
): Promise<SearchHit[]> {
  const load = Object.hasOwn(searches, name) ? searches[name] : undefined
  const stored = async () => {
    const grant = await readGrant(event, name, "anyone")
    return typeof grant === "string" ? undefined : dbStore()?.searchIndex?.(grant)
  }
  const read = load ? async () => (await load()).default : load === false ? await stored() : undefined
  if (!read)
    throw new DiagnosticError(HAMUR_E5376, {
      call: "searchCollection",
      name: JSON.stringify(name),
      option: searchOption(load),
    })
  if (typeof query !== "string") throw new DiagnosticError(HAMUR_E5384, { shown: JSON.stringify(query) })
  if (!Number.isSafeInteger(limit) || limit < 0) throw new DiagnosticError(HAMUR_E5385, {})
  return searchIndex(await read(event), query, limit)
}
