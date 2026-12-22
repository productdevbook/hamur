declare module "#hamur/seo/robots" {
  /** The `/robots.txt` of an indexable site; the server answers `User-agent: *` / `Disallow: /` when `site.indexable` is false. */
  export const body: string
  /** `<app.baseURL>sitemap.xml` while the module serves a sitemap, else `null`. */
  export const sitemap: string | null
}

declare module "#hamur/seo/sitemap" {
  /** The paths of the sitemap below `app.baseURL`, in order, each once, with the `noindex`, `redirect` and `exclude` paths already left out. */
  export const paths: string[]
  /** `path` → `[hreflang, path]` of each locale of `@hamur/i18n`, then `x-default`; empty without the module. */
  export const alternates: Record<string, Array<[string, string]>>
  /** `seo.sitemap.sources`: the routes of the GET handlers whose answers are listed after the paths. */
  export const sources: string[]
  /** The files modules added with `addSitemapSource`, after `sources`: each `name` is its path from the app's root, `load` imports it. */
  export const modules: Array<{ name: string; load: () => Promise<{ default: unknown }> }>
  /** `seo.sitemap.chunkSize`. */
  export const chunkSize: number
  /** `app.baseURL`. */
  export const baseURL: string
  /** Names the build's pages and sources, so a list cached by an earlier build is not read. */
  export const signature: string
}

declare module "#hamur/seo/schema-org" {
  /** `seo.schemaOrg` and the `app` keys the page URL is built with. */
  const schema: import("./runtime/schema-store.ts").SchemaOrgRuntime
  export default schema
}

declare module "#hamur/seo/llms" {
  /** Whether `seo.llms` is on; the middleware and the plugin do nothing while it is not. */
  export const enabled: boolean
  /** `seo.llms.title`, `null` for `site.name`. */
  export const title: string | null
  /** `seo.llms.description`, `null` for `site.description`. */
  export const description: string | null
  /** `seo.llms.exclude`. */
  export const exclude: string[]
  /** `app.baseURL`. */
  export const baseURL: string
  /** `app.trailingSlash`. */
  export const trailingSlash: string
  /** `app.rootId`, the element a page without `<main>` is read from. */
  export const rootId: string
  /** `app.caseSensitive`, by which `exclude` matches. */
  export const caseSensitive: boolean
}
