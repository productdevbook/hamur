import type { SearchIndex } from "./search.ts"

export type SearchLoaders = Record<string, () => Promise<{ default: SearchIndex }>>

/** No index: `content.search` makes the app's build read `built-search-loaders.ts` in place of this file, so an app without the content module, which has no `#hamur/content/search-client`, still bundles the adapters. */
const loaders: SearchLoaders = {}

export default loaders
