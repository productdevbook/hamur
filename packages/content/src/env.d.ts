interface ImportMeta {
  readonly server?: boolean
}

declare module "#hamur/content/store" {
  /** The collections of `content.config.ts` and their chunks. */
  const store: import("./runtime/store.ts").ContentStore
  export default store
}

declare module "#hamur/content/readers" {
  /** The `user` of the request's session, read with `@hamur/auth`; `undefined` in an app without it. */
  export const sessionUser: ((event: import("hamur/server").HamurEvent) => Promise<unknown>) | undefined
}

declare module "#hamur/content/live" {
  /** The live collections of `content.config.ts`. */
  const collections: Record<string, import("./types.ts").LiveCollectionDefinition>
  /** Every collection name of `content.config.ts`. */
  export const names: readonly string[]
  export default collections
}

declare module "#hamur/markdown-prose" {
  /** The app's `app/components/content/Prose<Tag>.<ext>` files by `Prose<Tag>`. */
  export const prose: Record<string, any>
}

declare module "#hamur/content/client" {
  /** `content.clientQuery` and every collection of `content.config.ts`, with a chunk loader for the exposed ones under `"local"`. */
  const client: import("./runtime/client.ts").ClientQueryConfig
  export default client
}

declare module "#hamur/content/llms" {
  /** `content.raw`. */
  export const raw: boolean | "body"
  /** `content.llms.title`. */
  export const title: string | undefined
  /** `content.llms.description`. */
  export const description: string | undefined
  /**
   * The sections of `content.llms` when one reads a collection `@hamur/cms` serves, else none: the build wrote the files. A section
   * over a collection the build read holds its listed pages.
   */
  export const sections: Array<{
    title: string
    collection: string
    where?: import("./runtime/query.ts").QueryCondition | import("./runtime/query.ts").QueryCondition[]
    entries?: Array<{ collection: string; id: string; path: string; title?: string; description?: string }>
  }>
}

declare module "#hamur/content/llms-full" {
  /** The `llms-full.txt` source of each page the build read for `#hamur/content/llms`, by `<collection>\0<id>`. */
  const sources: Record<string, string>
  export default sources
}

declare module "#hamur/content/search" {
  /** The search index chunk of each collection of `content.search.collections`, imported on first use; `false` for a collection whose rows are read at run time. */
  const searches: import("./runtime/search-loaders.ts").SearchLoaders
  export default searches
}

declare module "#hamur/content/search-client" {
  /** `#hamur/content/search` for the browser: in the server build a loader imports nothing. */
  const searches: import("./runtime/search-loaders.ts").SearchLoaders
  export default searches
}
