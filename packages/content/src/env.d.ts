interface ImportMeta {
  readonly server?: boolean
}

declare module "#hamur/content/store" {
  /** The collections of `content.config.ts` and their chunks. */
  const store: import("./runtime/store.ts").ContentStore
  export default store
}

declare module "#hamur/content/live" {
  /** The live collections of `content.config.ts`. */
  const collections: Record<string, import("./types.ts").LiveCollectionDefinition>
  /** Every collection name of `content.config.ts`. */
  export const names: readonly string[]
  export default collections
}

declare module "#hamur/markdown-components" {
  /** The app's `app/components/content/Prose<Tag>.<ext>` files by `Prose<Tag>`. */
  export const prose: Record<string, any>
}

declare module "#hamur/content/client" {
  /** `content.clientQuery` and every collection of `content.config.ts`, with a chunk loader for the exposed ones under `"local"`. */
  const client: import("./runtime/client.ts").ClientQueryConfig
  export default client
}

declare module "#hamur/content/search" {
  /** The search index chunk of each collection of `content.search.collections`, imported on first use. */
  const searches: Record<string, () => Promise<{ default: import("./runtime/search.ts").SearchIndex }>>
  export default searches
}

declare module "#hamur/content/search-client" {
  /** `#hamur/content/search` for the browser: in the server build a loader imports nothing. */
  const searches: import("./runtime/search-loaders.ts").SearchLoaders
  export default searches
}
