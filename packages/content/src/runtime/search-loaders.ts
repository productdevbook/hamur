import type { SearchIndex } from "./search.ts"

export type SearchLoaders = Record<string, () => Promise<{ default: SearchIndex }>>

let current: SearchLoaders = {}

/** The client plugin hands over `#hamur/content/search`, so the adapters need no virtual module an app without the content module lacks. */
export function setSearchLoaders(loaders: SearchLoaders): void {
  current = loaders
}

export function searchLoaders(): SearchLoaders {
  return current
}
