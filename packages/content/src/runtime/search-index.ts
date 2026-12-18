import type { ContentEntry, PageEntry } from "../types.ts"
import { buildSearchIndex, type SearchIndex } from "./search.ts"
import { resolveSectionOptions, sectionsOf } from "./sections.ts"

const VERSION: SearchIndex["version"] = 1
/** Code blocks are not indexed: they are a large share of a docs site and mostly noise as search text. */
const INDEXED = resolveSectionOptions({ ignoredTags: ["pre"] })

/** How `searchIndexOf` cuts pages, `<version>:<ignored tags>:<min>-<max heading>`: an index stored under another format is built again. */
export const SEARCH_FORMAT = `${VERSION}:${[...INDEXED.ignored].join(",")}:${INDEXED.min}-${INDEXED.max}`

/** The search index of a collection's pages; an entry without a body has no section. */
export function searchIndexOf(entries: readonly ContentEntry[]): SearchIndex {
  const pages = (entries as readonly PageEntry[]).filter(({ body }) => Array.isArray(body))
  return buildSearchIndex(pages.flatMap((page) => sectionsOf(page, INDEXED)))
}
