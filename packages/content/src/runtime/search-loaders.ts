import type { SearchIndex } from "./search.ts"

/** The loader of each collection with a search index; `false` for one whose rows are read at run time and `cms.search.collections` does not list. */
export type SearchLoaders = Record<string, (() => Promise<{ default: SearchIndex }>) | false>

/** No index: `content.search` makes the app's build read `built-search-loaders.ts` in place of this file, so an app without the content module, which has no `#hamur/content/search-client`, still bundles the adapters. */
const loaders: SearchLoaders = {}

export default loaders
