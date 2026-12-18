import { llmsFullText, llmsText, rawPath, type LlmsEntry } from "@hamur/content/db"
import type { QueryCondition, QueryOperator } from "@hamur/content/query"
import type { Database } from "@hamur/db"
import { stringifyMarkdown, type MdRoot } from "hamur/markdown"
import {
  cacheTag,
  defineCachedFunction,
  feed,
  useEvent,
  useSiteConfig,
  type FeedInput,
  type HamurEvent,
} from "hamur/server"
import { appAccessRuleOf, cacheFork, createSqlFragment, isPrerender } from "hamur/server/internal"
import { collectionTag } from "./cache-tags.ts"
import { entryGates } from "./entries.ts"
import { readFeeds, type Feed } from "./feeds.ts"
import { below } from "./request.ts"
import { settingsOf } from "./tenants.ts"

/** What the outputs read of a collection: `queryCollection(event, name)` of `@hamur/content/server`. */
export interface PageQuery {
  where(field: string, operator: QueryOperator, value?: unknown): PageQuery
  path(path: string): PageQuery
  all(): Promise<unknown[]>
  first(): Promise<unknown>
}

/** `#hamur/content/llms`. */
export interface LlmsTemplate {
  raw: boolean | "body"
  title: string | undefined
  description: string | undefined
  sections: ReadonlyArray<{
    title: string
    collection: string
    where?: QueryCondition | QueryCondition[]
    entries?: ReadonlyArray<{ collection: string; id: string; path: string; title?: string; description?: string }>
  }>
}

export interface OutputOptions {
  /** The page collections with `store: "db"`, mixed ones too, in the order of `content.config.ts`. */
  pages: readonly string[]
  query(event: HamurEvent, collection: string): PageQuery
  database(): Database
  /** `app.baseURL`. */
  baseURL: string
  llms: LlmsTemplate
  /** `#hamur/content/llms-full`. */
  llmsFull: Readonly<Record<string, string>>
}

/** A published page of a db collection: where it is read from, its path and its row's `published_at`. */
export interface PagePath {
  collection: string
  path: string
  lastmod?: string
}

interface FeedAnswer {
  input: FeedInput
}

const CACHE = { maxAge: 600, swr: false } as const
const TEXT = { "content-type": "text/plain; charset=utf-8" }
const WARNED_MAX = 1_000

const iso = (value: unknown): string | undefined => {
  if (value === null || value === undefined) return undefined
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

const text = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined)

const json = (db: Database, value: unknown): unknown =>
  db.dialect === "sqlite" && typeof value === "string" ? JSON.parse(value) : value

/** The fill's own fork, or `given`, a fork of the request, where the runtime has no request context. */
const fillEvent = (given: HamurEvent): HamurEvent => {
  try {
    return useEvent()
  } catch {
    return given
  }
}

/** Whether `file` may hold the page `path`: no access rule of `routeRules` protects the page, or the file is under the same one. */
function isOpen(path: string, file: string): boolean {
  const ruleOf = appAccessRuleOf()
  return !ruleOf || ruleOf(path, file) === undefined
}

const pathOf = (entry: unknown): string | undefined => {
  const { path } = entry as { path?: unknown }
  return typeof path === "string" ? path : undefined
}

/** The `limit` latest published rows of `collections` together, newest first, then by collection and id. */
function feedRows(tenant: string, collections: readonly string[], now: Date, limit: number) {
  return createSqlFragment((dialect, first) => {
    const values: Array<string | Date> = []
    const bound = (value: string | Date) => {
      values.push(value)
      const index = first + values.length - 1
      return dialect === "postgres" ? `$${index}` : dialect === "sqlite" ? `?${index}` : "?"
    }
    const column = (name: string) => (dialect === "mysql" ? `\`${name}\`` : `"${name}"`)
    const select = ["collection", "id", "path", "data", "published_at"].map(column).join(", ")
    const terms = [
      `${column("tenant_id")} = ${bound(tenant)}`,
      `${column("collection")} IN (${collections.map(bound).join(", ")})`,
      `${column("status")} IN ('published', 'scheduled')`,
      `${column("published_at")} <= ${bound(now)}`,
      `(${column("unpublish_at")} IS NULL OR ${column("unpublish_at")} > ${bound(now)})`,
      `${column("hidden")} = 0`,
      `${column("trashed_at")} IS NULL`,
      `${column("path")} IS NOT NULL`,
    ]
    const order = `${column("published_at")} DESC, ${column("collection")}, ${column("id")}`
    return {
      text: `SELECT ${select} FROM cms_entries WHERE ${terms.join(" AND ")} ORDER BY ${order} LIMIT ${limit}`,
      values,
    }
  })
}

/**
 * The CMS's outputs at run time, answered by its request step for `GET` and `HEAD` below `app.baseURL`: the sitemap source,
 * `/llms.txt` and `/llms-full.txt` when `content.llms` reads a db collection, `<path>.md` of a db page when `content.raw` is on,
 * and the feeds of the site's `settings.feeds`. Each is a cached function keyed by the tenant, then the site's origin, filled on a
 * fork of the request without its cookies, so it never holds a draft, and tagged `cms:<tenant>:<collection>` for what it read.
 */
export function createOutputs({ pages, query, database, baseURL, llms, llmsFull }: OutputOptions) {
  const pageTags = (tenant: string) => pages.map((collection) => collectionTag(tenant, collection))

  const pageList = defineCachedFunction(
    async function cmsPages(tenant: string, _origin: string, fork: HamurEvent): Promise<PagePath[]> {
      const event = fillEvent(fork)
      const db = database()
      const now = new Date()
      const lists = await Promise.all(
        pages.map(async (collection) => {
          const [entries, rows] = await Promise.all([
            query(event, collection).all(),
            db.sql<{
              id: unknown
              published_at: unknown
            }>`select id, published_at from cms_entries where ${entryGates(collection, { tenant, drafts: false, now })}`,
          ])
          const published = new Map(rows.map((row) => [String(row.id), iso(row.published_at)]))
          return entries.flatMap((entry): PagePath[] => {
            const path = pathOf(entry)
            if (path === undefined) return []
            const lastmod = published.get(String((entry as { id?: unknown }).id))
            return [{ collection, path, ...(lastmod ? { lastmod } : {}) }]
          })
        }),
      )
      return lists.flat()
    },
    { ...CACHE, getKey: (tenant, origin) => JSON.stringify([tenant, origin]), tags: pageTags },
  )

  const markdownOf = defineCachedFunction(
    async function cmsMarkdown(
      _tenant: string,
      _origin: string,
      path: string,
      collection: string,
      fork: HamurEvent,
    ): Promise<string | null> {
      const entry = (await query(fillEvent(fork), collection).path(path).first()) as Record<string, unknown> | undefined
      return entry?.body === undefined || entry.body === null ? null : stringifyMarkdown(entry.body as MdRoot)
    },
    {
      ...CACHE,
      getKey: (tenant, origin, path) => JSON.stringify([tenant, origin, path]),
      tags: (tenant, _origin, _path, collection) => [collectionTag(tenant, collection)],
    },
  )

  const dbSections = llms.sections.filter(({ entries }) => entries === undefined).map(({ collection }) => collection)

  const llmsFiles = defineCachedFunction(
    async function cmsLlms(tenant: string, origin: string, fork: HamurEvent): Promise<{ index: string; full: string }> {
      const event = fillEvent(fork)
      const site = useSiteConfig(event)
      const base = useSiteConfig()
      const own = (key: "name" | "description") => (site[key] === base[key] ? undefined : site[key])
      const heading = {
        title: own("name") ?? llms.title ?? site.name ?? new URL(origin).hostname,
        description: own("description") ?? llms.description,
      }
      const sections = await Promise.all(
        llms.sections.map(async ({ title, collection, where, entries }) => {
          if (entries) return { title, entries: entries.map((entry) => ({ ...entry, body: undefined, built: true })) }
          let asked = query(event, collection)
          for (const { field, operator, value } of where === undefined ? [] : Array.isArray(where) ? where : [where])
            asked = asked.where(field, operator, value)
          const found = (await asked.all()) as Array<Record<string, unknown>>
          return {
            title,
            entries: found.flatMap((entry) => {
              const path = pathOf(entry)
              if (path === undefined) return []
              return [
                {
                  collection,
                  id: String(entry.id),
                  path,
                  title: text(entry.title),
                  description: text(entry.description),
                  body: entry.body,
                  built: false,
                },
              ]
            }),
          }
        }),
      )
      const listed = sections.map(({ title, entries }) => ({
        title,
        entries: entries
          .filter(({ built, path }) => built || isOpen(path, "/llms.txt"))
          .map(({ path, title, description }): LlmsEntry => ({ path, title, description })),
      }))
      const seen = new Set<string>()
      const sources: string[] = []
      for (const entry of sections.flatMap(({ entries }) => entries)) {
        const key = `${entry.collection}\0${entry.id}`
        if (seen.has(key) || !(entry.built || isOpen(entry.path, "/llms-full.txt"))) continue
        seen.add(key)
        const source = entry.built
          ? llmsFull[key]
          : entry.body === undefined || entry.body === null
            ? undefined
            : stringifyMarkdown(entry.body as MdRoot)
        if (source !== undefined) sources.push(source.trimEnd())
      }
      return { index: llmsText(heading, listed, origin, baseURL), full: llmsFullText(sources) }
    },
    {
      ...CACHE,
      getKey: (tenant, origin) => JSON.stringify([tenant, origin]),
      tags: (tenant) => dbSections.map((collection) => collectionTag(tenant, collection)),
    },
  )

  const feedList = defineCachedFunction(
    async function cmsFeeds(tenant: string, _origin: string, fork: HamurEvent): Promise<Feed[]> {
      await cacheTag(fillEvent(fork), `cms:${encodeURIComponent(tenant)}:settings`)
      const row = await database().first<{ settings: unknown }>`select settings from cms_tenants where id = ${tenant}`
      return row ? readFeeds(settingsOf(row.settings).feeds) : []
    },
    {
      ...CACHE,
      getKey: (tenant, origin) => JSON.stringify([tenant, origin]),
      tags: (tenant) => [`cms:${encodeURIComponent(tenant)}:settings`],
    },
  )

  const warned = new Set<string>()
  const warnMissing = (event: HamurEvent, tenant: string, path: string, collection: string) => {
    const key = JSON.stringify([tenant, path, collection])
    if (warned.has(key)) return
    if (warned.size >= WARNED_MAX) warned.delete(warned.values().next().value!)
    warned.add(key)
    event.log
      .child({ name: "cms" })
      .warn(
        `cms: feed ${path} of site ${tenant} lists collection ${JSON.stringify(collection)}, which this site does not have`,
      )
  }

  const feedOf = defineCachedFunction(
    async function cmsFeed(
      tenant: string,
      origin: string,
      path: string,
      settings: Feed,
      fork: HamurEvent,
    ): Promise<FeedAnswer> {
      const event = fillEvent(fork)
      const site = useSiteConfig(event)
      const collections = settings.collections.filter((collection) => {
        if (pages.includes(collection)) return true
        warnMissing(event, tenant, path, collection)
        return false
      })
      await cacheTag(event, ...collections.map((collection) => collectionTag(tenant, collection)))
      const db = database()
      const now = new Date()
      const rows = collections.length
        ? await db.sql<Record<string, unknown>>`${feedRows(tenant, collections, now, settings.limit ?? 50)}`
        : []
      const items = rows.flatMap((row) => {
        const link = String(row.path)
        if (!isOpen(link, path)) return []
        const data = (json(db, row.data) ?? {}) as Record<string, unknown>
        const description = text(data.description)
        return [
          {
            title: text(data.title) ?? link,
            link,
            published: iso(row.published_at)!,
            ...(description ? { description } : {}),
          },
        ]
      })
      const title = settings.title ?? site.name ?? new URL(origin).host
      const description = settings.description ?? site.description
      return {
        input: {
          format: settings.format ?? "rss",
          title,
          ...(description ? { description } : {}),
          updated: items[0]?.published ?? now.toISOString(),
          items,
        },
      }
    },
    {
      ...CACHE,
      getKey: (tenant, origin, path) => JSON.stringify([tenant, origin, path]),
      tags: (tenant, _origin, _path, settings) => [
        `cms:${encodeURIComponent(tenant)}:settings`,
        ...settings.collections.map((collection) => collectionTag(tenant, collection)),
      ],
    },
  )

  const siteOf = (event: HamurEvent) => {
    const site = useSiteConfig(event)
    return { tenant: site.tenant, origin: site.url ?? event.url.origin, fork: cacheFork(event, []) }
  }

  const reply = (event: HamurEvent, body: string, headers: Record<string, string>) =>
    new Response(event.request.method === "HEAD" ? null : body, { headers })

  async function answer(event: HamurEvent): Promise<Response | undefined> {
    const { method } = event.request
    if ((method !== "GET" && method !== "HEAD") || isPrerender(event.request)) return undefined
    const file = below(event.url.pathname, baseURL)
    if (file === undefined) return undefined
    if (llms.sections.length && (file === "/llms.txt" || file === "/llms-full.txt")) {
      const { tenant, origin, fork } = siteOf(event)
      const { index, full } = await llmsFiles(tenant, origin, fork)
      return reply(event, file === "/llms.txt" ? index : full, TEXT)
    }
    if (llms.raw && pages.length && file.endsWith(".md")) {
      const { tenant, origin, fork } = siteOf(event)
      const page = (await pageList(tenant, origin, fork)).find(({ path }) => rawPath(path) === file)
      if (page && isOpen(page.path, file)) {
        const markdown = await markdownOf(tenant, origin, page.path, page.collection, fork)
        if (markdown !== null) return reply(event, markdown, { "content-type": "text/markdown; charset=utf-8" })
      }
      return undefined
    }
    const { tenant, origin, fork } = siteOf(event)
    const settings = (await feedList(tenant, origin, fork)).find(({ path }) => path === file)
    if (!settings) return undefined
    const { input } = await feedOf(tenant, origin, file, settings, fork)
    const response = await feed(() => input)(undefined, { event } as Parameters<ReturnType<typeof feed>>[1])
    return method === "HEAD" ? new Response(null, { headers: response.headers }) : response
  }

  return {
    answer,
    /** The sitemap source's part `[offset, offset + limit)` of the site's published db pages, of `total`. */
    async sitemap(event: HamurEvent, { offset, limit }: { offset: number; limit: number }) {
      const { tenant, origin, fork } = siteOf(event)
      const list = (await pageList(tenant, origin, fork)).filter(({ path }) => isOpen(path, "/sitemap.xml"))
      return {
        total: list.length,
        entries: list
          .slice(offset, offset + limit)
          .map(({ path, lastmod }) => ({ loc: path, ...(lastmod ? { lastmod } : {}) })),
      }
    },
  }
}
