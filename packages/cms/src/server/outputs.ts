import { stringifyMarkdown, type MdRoot } from "hamur/markdown"
import { defineCachedFunction, useEvent, useSiteConfig, type HamurEvent } from "hamur/server"
import { appAccessRuleOf, cacheFork, isPrerender } from "hamur/server/internal"
import { collectionTag } from "./cache-tags.ts"
import { below } from "./request.ts"

/** What the outputs read of a collection: `queryCollection(event, name)` of `@hamur/content/server`. */
export interface PageQuery {
  path(path: string): PageQuery
  all(): Promise<unknown[]>
  first(): Promise<unknown>
}

export interface OutputOptions {
  /** The page collections with `store: "db"`, mixed ones too, in the order of `content.config.ts`. */
  pages: readonly string[]
  query(event: HamurEvent, collection: string): PageQuery
  /** `app.baseURL`. */
  baseURL: string
}

/** A published page of a db collection: where it is read from and its path. */
export interface PagePath {
  collection: string
  path: string
}

/** The fields `@hamur/content` makes of an entry, which its frontmatter does not hold. */
const MADE = new Set([
  "collection",
  "id",
  "stem",
  "extension",
  "path",
  "locale",
  "body",
  "excerpt",
  "headings",
  "toc",
  "readingTime",
  "navigationDirs",
])

/** `/blog/x` is `/blog/x.md`, `/` is `/index.md`, as `content.raw` writes them. */
export const rawPath = (path: string): string => (path === "/" ? "/index.md" : `${path.replace(/\/$/, "")}.md`)

/** The fields of an entry an editor writes, `undefined` when it has none. */
export function frontmatterOf(entry: Record<string, unknown>): Record<string, unknown> | undefined {
  const fields = Object.entries(entry).filter(([field, value]) => !MADE.has(field) && value !== undefined)
  return fields.length ? Object.fromEntries(fields) : undefined
}

/** The fill's own fork, or `given`, a fork of the request, where the runtime has no request context. */
const fillEvent = (given: HamurEvent): HamurEvent => {
  try {
    return useEvent()
  } catch {
    return given
  }
}

/**
 * The CMS's outputs of its page collections at run time: the paths of a site's published pages, a cached function keyed by the
 * tenant and tagged `cms:<tenant>:<collection>` for each page collection, which the sitemap lists; and `<path>.md` of each, the
 * entry's body written out with its frontmatter, a cached function keyed by the tenant, the collection and the path and tagged
 * `cms:<tenant>:<collection>`. Both read on a fork of the request without its cookies, so they never hold a draft.
 */
export function createOutputs({ pages, query, baseURL }: OutputOptions) {
  async function listPages(event: HamurEvent): Promise<PagePath[]> {
    const lists = await Promise.all(
      pages.map(async (collection) =>
        (await query(event, collection).all()).flatMap((entry) => {
          const { path } = entry as { path?: unknown }
          return typeof path === "string" ? [{ collection, path }] : []
        }),
      ),
    )
    return lists.flat()
  }

  const pagePaths = defineCachedFunction(
    async function cmsPagePaths(_tenant: string, fork: HamurEvent) {
      return listPages(fillEvent(fork))
    },
    {
      profile: "max",
      swr: false,
      getKey: (tenant) => JSON.stringify([tenant]),
      tags: (tenant) => pages.map((collection) => collectionTag(tenant, collection)),
    },
  )

  const markdownOf = defineCachedFunction(
    async function cmsMarkdown(
      _tenant: string,
      collection: string,
      path: string,
      fork: HamurEvent,
    ): Promise<string | null> {
      const entry = (await query(fillEvent(fork), collection).path(path).first()) as Record<string, unknown> | undefined
      if (entry?.body === undefined || entry.body === null) return null
      const frontmatter = frontmatterOf(entry)
      return stringifyMarkdown(entry.body as MdRoot, frontmatter ? { frontmatter } : {})
    },
    {
      profile: "max",
      swr: false,
      getKey: (tenant, collection, path) => JSON.stringify([tenant, collection, path]),
      tags: (tenant, collection) => [collectionTag(tenant, collection)],
    },
  )

  return {
    /** The sitemap's entries of the request's site: each published page of a db collection, by its path. */
    async sitemap(event: HamurEvent): Promise<Array<{ loc: string }>> {
      const found = await pagePaths(useSiteConfig(event).tenant, cacheFork(event, []))
      return found.map(({ path }) => ({ loc: path }))
    },

    /** `GET` or `HEAD` of `<path>.md` of a published page of a db collection; `undefined` for every other request. */
    async markdown(event: HamurEvent): Promise<Response | undefined> {
      const { method } = event.request
      if (!pages.length || (method !== "GET" && method !== "HEAD") || isPrerender(event.request)) return undefined
      const file = below(event.url.pathname, baseURL)
      if (file === undefined || !file.endsWith(".md")) return undefined
      const { tenant } = useSiteConfig(event)
      const fork = cacheFork(event, [])
      const page = (await pagePaths(tenant, fork)).find(({ path }) => rawPath(path) === file)
      if (!page) return undefined
      const ruleOf = appAccessRuleOf()
      if (ruleOf && ruleOf(page.path, file) !== undefined) return undefined
      const text = await markdownOf(tenant, page.collection, page.path, fork)
      if (text === null) return undefined
      return new Response(method === "HEAD" ? null : text, {
        headers: { "content-type": "text/markdown; charset=utf-8" },
      })
    },
  }
}
