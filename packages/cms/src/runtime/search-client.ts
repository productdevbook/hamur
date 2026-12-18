import type { SearchIndex } from "@hamur/content/db"
import { DiagnosticError } from "hamur/adapter"
import { $fetch, type AppContext } from "hamur/app"
import { HAMUR_E7123 } from "../diagnostics/HAMUR_E7123.ts"

/** `app.modulePayload.cms`: the hash of each collection's search index on the page's site, `null` before the first is stored. */
export interface CmsSearchPayload {
  search?: Record<string, string | null>
}

const EMPTY: SearchIndex = {
  version: 1,
  sections: [],
  titleLengths: [],
  bodyLengths: [],
  avgTitleLength: 0,
  avgBodyLength: 0,
  terms: [],
  postings: [],
}

let app: AppContext | undefined

/** The client plugin hands over the app, whose payload names the index of the page the server rendered. */
export function setSearchApp(given: AppContext): void {
  app = given
}

/** The loaders `useSearchCollection` reads for the collections of `cms.search.collections`. */
export function searchLoaders(collections: readonly string[]): Record<string, () => Promise<{ default: SearchIndex }>> {
  return Object.fromEntries(
    collections.map((name) => [
      name,
      async () => {
        const hash = (app?.modulePayload.cms as CmsSearchPayload | undefined)?.search?.[name]
        if (hash === undefined) throw new DiagnosticError(HAMUR_E7123, { name: JSON.stringify(name) })
        if (hash === null) return { default: EMPTY }
        const file = `/_hamur/cms/search/${encodeURIComponent(name)}.${hash}.json`
        return { default: await $fetch<SearchIndex>(file, { retry: 0 }) }
      },
    ]),
  )
}
