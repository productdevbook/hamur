import type { ContentEntry, PageEntry } from "../types.ts"
import { buildSearchIndex, type SearchIndex } from "./search.ts"
import { resolveSectionOptions, sectionsOf } from "./sections.ts"

const VERSION: SearchIndex["version"] = 1
/** Code blocks are not indexed: they are a large share of a docs site and mostly noise as search text. */
const INDEXED = resolveSectionOptions({ ignoredTags: ["pre"] })

/** How `searchIndexOf` cuts pages, `<version>:<ignored tags>:<min>-<max heading>:unlinked`, without the links of `markdown.headingLinks`: an index stored under another format is built again. */
export const SEARCH_FORMAT = `${VERSION}:${[...INDEXED.ignored].join(",")}:${INDEXED.min}-${INDEXED.max}:unlinked`

/**
 * The search index of a collection's pages; an entry without a body has no section. With `failed` an entry whose body cannot be cut into
 * sections is given to it and left out; without it the error is thrown.
 */
export function searchIndexOf(
  entries: readonly ContentEntry[],
  failed?: (entry: ContentEntry, error: unknown) => void,
): SearchIndex {
  const pages = (entries as readonly PageEntry[]).filter(({ body }) => Array.isArray(body))
  return buildSearchIndex(
    pages.flatMap((page) => {
      try {
        return sectionsOf(page, INDEXED)
      } catch (error) {
        if (!failed) throw error
        failed(page, error)
        return []
      }
    }),
  )
}
