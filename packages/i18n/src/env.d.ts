declare module "#hamur/i18n/routes" {
  export const copies: string[]
  export const routes: Record<string, Record<string, string>>
  export const aliases: Record<string, Record<string, string>>
  /** Base route name → the codes whose copy is `false`; their paths are in `routes`. */
  export const missing: Record<string, string[]>
  export const domains: Record<string, string> | undefined
  /** The server route patterns, which the link resolver leaves as written. */
  export const server: string[]
}

declare module "#hamur/i18n/options" {
  export const locales: import("./types.ts").LocaleInfo[]
  export const defaultLocale: string
  export const strategy: "prefix_except_default" | "prefix" | "prefix_and_default" | "no_prefix"
  export const redirectToDefaultLocale: boolean
  export const cookie: string | false
  export const baseURL: string
  export const timeZone: string
  export const fallback: "default" | false | Record<string, string[]>
  export const missingPage: "404" | "redirect" | "rewrite"
  export const localizeLinks: boolean
  /** What run-time catalogs parse as. */
  export const syntax: "mf1" | "mf2"
  /** The app plugin's `file`, as `addAppPlugin` returned it and an island page's `islandPlugins` names it. */
  export const pluginFile: string
}

declare module "#hamur/i18n/loaders" {
  const loaders: import("./runtime/messages.ts").MessageLoaders
  export default loaders
  /** The client's per-route chunk loaders under `split: "route"`; empty on the server and without it. */
  export const routes: import("./runtime/messages.ts").RouteMessageLoaders
  /** The client's loader of each locale's islands chunk in a build with an island page; empty on the server and in dev. */
  export const islands: import("./runtime/messages.ts").IslandMessages["loaders"]
  /** The base names of the island pages in a build; empty in dev. */
  export const islandPages: string[]
}

declare module "#hamur/i18n/chunks" {
  const chunks: import("./runtime/messages.ts").MessageChunks
  export default chunks
  /** Each locale's islands chunk URL in a build with an island page. */
  export const islands: Record<string, string>
}

declare module "#hamur/i18n/catalog" {
  /** The browser's run-time catalog loader when `i18n.catalog` is set; the server's is `#hamur/i18n/catalog-server`. */
  const catalog: import("./runtime/catalog-loader.ts").CatalogLoader | undefined
  export default catalog
}

declare module "#hamur/i18n/catalog-server" {
  /** The server's run-time catalog loader when `i18n.catalog` is set. */
  const catalog: import("./runtime/catalog-loader.ts").CatalogLoader | undefined
  export default catalog
}

declare module "#hamur/i18n/catalog-source" {
  /** The file `i18n.catalog` names, imported on the first request that needs it. */
  const source: (() => Promise<{ default: unknown }>) | undefined
  export default source
}
