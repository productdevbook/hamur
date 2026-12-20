import { llmsFullText, llmsText, rawPath, type LlmsEntry, type ReadGrant } from "@hamur/content/db"
import type { QueryCondition, QueryOperator } from "@hamur/content/query"
import type { Database } from "@hamur/db"
import { stringifyMarkdown, type MdRoot } from "hamur/markdown"
import { withoutHeadingLinks } from "hamur/markdown/internal"
import {
  cacheTag,
  defineCachedFunction,
  feed,
  useEvent,
  useSiteConfig,
  type FeedInput,
  type HamurEvent,
} from "hamur/server"
import {
  appAccessRuleOf,
  cacheFork,
  createSqlFragment,
  isCacheFork,
  isPrerender,
  tenantKey,
} from "hamur/server/internal"
import { collectionTag, mediaTag, settingsTag } from "./cache-tags.ts"
import { entryGates } from "./entries.ts"
import { collectionLabel } from "../label.ts"
import type { CollectionReader } from "./collections.ts"
import { feedPath, readFeeds, type Answered, type Feed } from "./feeds.ts"
import { createLeaveOut, entryPart } from "./left-out.ts"
import { liveTerms } from "./live.ts"
import { localeOf, pagesFor, type PagePlace, type Pages, type SiteLocales } from "./locales.ts"
import type { MixedFiles } from "./mixed-files.ts"
import { FILE_HASH } from "./mixed.ts"
import { urlPath } from "./paths.ts"
import { below } from "./request.ts"
import { sharedOf } from "./shared.ts"
import { settingsOf } from "./tenants.ts"

/** What the outputs read of a collection: `queryCollection(event, name)` of `@hamur/content/server`. */
export interface PageQuery {
  where(field: string, operator: QueryOperator, value?: unknown): PageQuery
  path(path: string): PageQuery
  select(...fields: string[]): PageQuery
  all(): Promise<unknown[]>
  first(): Promise<unknown>
}

/** `#hamur/content/llms`. */
export interface LlmsTemplate {
  raw: boolean | "body"
  /** Unset when the CMS does not answer `/llms.txt`. */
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
  /** The collections a site made in the admin; its page collections follow `pages`. */
  collections?: CollectionReader
  /** Whether the app answers a path itself, which no feed takes. */
  answered?: Answered
  query(event: HamurEvent, collection: string): PageQuery
  /** The grant of an answer that every visitor gets; `undefined` for a collection that not everyone reads, which no output shows. */
  granted(event: HamurEvent, collection: string): Promise<ReadGrant | undefined>
  /** The locales of `@hamur/i18n`, in whose paths the pages of the entries are. */
  locales?: SiteLocales
  /** The file entries of the collections of files and rows, whose locale no row says. */
  files?: MixedFiles
  database(tenant: string): Database
  /** `blocksFingerprint` of the build: what is written of a body is stored for the blocks it was checked with. */
  blocksFingerprint?: string
  /** `app.baseURL`. */
  baseURL: string
  /** `cms.admin.path`. */
  adminPath: string
  llms: LlmsTemplate
  /** `#hamur/content/llms-full`. */
  llmsFull: Readonly<Record<string, string>>
}

/** A published page of a db collection: the entry it is read from, its path in the entry's locale and its row's `published_at`. */
export interface PagePath {
  collection: string
  id: string
  path: string
  lastmod?: string
  /** The entry's page in each locale that has one, itself among them; left out for an entry in one locale. */
  alternates?: Array<{ hreflang: string; href: string }>
}

/** An output a path answers: what a person calls it, and its answer. */
interface Output {
  name: string
  respond(): Promise<Response>
}

interface FeedAnswer {
  input: FeedInput
}

/** An entry a section of `/llms.txt` may list; `built` when the build read it and chose it. */
interface Listed extends LlmsEntry {
  collection: string
  id: string
  body?: unknown
  built: boolean
}

const CACHE = { maxAge: 600, swr: false } as const
/** The milliseconds an instance keeps the feeds of a site, as long as it keeps a tenant, and the sites it keeps them of. */
const FEEDS_KEPT = 30_000
const FEEDS_SITES = 10_000
const TEXT = { "content-type": "text/plain; charset=utf-8" }
const WARNED_MAX = 1_000
/** The rows one more read takes when access rules left a feed short, and the most a feed reads. */
const FEED_PAGE = 500
const FEED_ROWS_MAX = 10_000

const iso = (value: unknown): string | undefined => {
  if (value === null || value === undefined) return undefined
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

const text = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined)

const json = (db: Database, value: unknown): unknown =>
  db.dialect === "sqlite" && typeof value === "string" ? JSON.parse(value) : value

/**
 * The fill's own fork, which carries its tags, or `given`, a fork of the request: where the runtime has no request context, and in
 * draft mode, where the cache is passed by and the context holds the visitor's own event.
 */
const fillEvent = (given: HamurEvent): HamurEvent => {
  try {
    const event = useEvent()
    return isCacheFork(event) ? event : given
  } catch {
    return given
  }
}

/** `path` as a browser asks for it: one slash between segments, none at the end, dot segments resolved, no query or fragment. */
const askedPath = (path: string): string =>
  new URL(`http://site${`/${path}`.replace(/[/\\]+/g, "/")}`).pathname.replace(/(?<=.)\/$/, "")

/** Whether no access rule of `routeRules` protects the page `path`, as it is stored and as a browser asks for it. */
export function isOpen(path: string): boolean {
  const ruleOf = appAccessRuleOf()
  return !ruleOf || (ruleOf(path) === undefined && ruleOf(askedPath(path)) === undefined)
}

export const pathOf = (entry: unknown): string | undefined => {
  const { path } = entry as { path?: unknown }
  return typeof path === "string" ? path : undefined
}

/** Whether a body holds nothing: an entry saved without one has an empty document. */
const isEmpty = (body: unknown): boolean => !body || (Array.isArray(body) && body[0] === "root" && body.length === 2)

/** The published rows of the collections of `grants` together from `offset`, newest first, then by collection and id, `limit` at most. */
function feedRows(tenant: string, grants: readonly ReadGrant[], now: Date, limit: number, offset: number) {
  return createSqlFragment((dialect, first) => {
    const values: Array<string | Date> = []
    const bound = (value: string | Date) => {
      values.push(value)
      const index = first + values.length - 1
      return dialect === "postgres" ? `$${index}` : dialect === "sqlite" ? `?${index}` : "?"
    }
    const column = (name: string) => (dialect === "mysql" ? `\`${name}\`` : `"${name}"`)
    const select = ["collection", "id", "path", "locale", "data", "published_at"].map(column).join(", ")
    const terms = [
      `${column("tenant_id")} = ${bound(tenant)}`,
      ...liveTerms(grants, column, bound, now),
      `${column("path")} IS NOT NULL`,
    ]
    const order = `${column("published_at")} DESC, ${column("collection")}, ${column("id")}`
    return {
      text: `SELECT ${select} FROM cms_entries WHERE ${terms.join(" AND ")} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`,
      values,
    }
  })
}

interface FeedRow {
  collection: string
  id: string
  path: string
  page: PagePlace
  data: Record<string, unknown>
  published_at: unknown
}

/** The `limit` latest published rows with a page no access rule protects, read on past the others to `FEED_ROWS_MAX` rows. */
async function latestRows(
  db: Database,
  tenant: string,
  grants: readonly ReadGrant[],
  now: Date,
  limit: number,
  pages: Pages,
) {
  const open: FeedRow[] = []
  const seen = new Set<string>()
  let size = limit
  for (let offset = 0; offset < FEED_ROWS_MAX && open.length < limit; offset += size, size = FEED_PAGE) {
    const rows = await db.sql<Record<string, unknown>>`${feedRows(tenant, grants, now, size, offset)}`
    for (const row of rows) {
      const [collection, id, path] = [String(row.collection), String(row.id), String(row.path)]
      const key = `${collection}\0${id}`
      if (seen.has(key) || !isOpen(path)) continue
      seen.add(key)
      const page = await pages.at(path, String(row.locale))
      if (!page || !isOpen(page.path)) continue
      const data = (json(db, row.data) ?? {}) as Record<string, unknown>
      open.push({ collection, id, path, page, data, published_at: row.published_at })
    }
    if (rows.length < size) break
  }
  return open.slice(0, limit)
}

/**
 * The CMS's outputs at run time, answered by its request step for `GET` and `HEAD` below `app.baseURL`: the sitemap source,
 * `/llms.txt` and `/llms-full.txt` when `content.llms` is set, `<path>.md` of a db page when `content.raw` is on,
 * and the feeds of the site's `settings.feeds`. Each is a cached function keyed by the tenant, then the site's origin, filled on a
 * fork of the request without its cookies, so it never holds a draft, and tagged `cms:<tenant>:<collection>` for what it read. The
 * feeds a site has are kept in memory too, so a request no output answers reads nothing. A `u` or `math` node, which Markdown has no syntax
 * for, is written as its text; a collection that not everyone reads is in no output, whose tags still name it; an entry that fails in any other way is left out of that output with one line in the log.
 */
export function createOutputs({
  pages,
  collections: made,
  answered,
  query,
  granted,
  locales,
  files,
  database,
  baseURL,
  adminPath,
  llms,
  llmsFull,
  blocksFingerprint = "",
}: OutputOptions) {
  const base = baseURL.replace(/\/+$/, "")
  const leaveOut = createLeaveOut(database)
  const markdown = (body: unknown) => stringifyMarkdown(withoutHeadingLinks(body as MdRoot), { unwritten: "text" })

  /** The page collections the site made in the admin. */
  const madePages = async (tenant: string) => ((await made?.(tenant)) ?? []).filter(({ type }) => type === "page")

  /** The page collections of the site: the app's, then those it made in the admin. */
  const pagesOf = async (tenant: string): Promise<string[]> => [
    ...pages,
    ...(await madePages(tenant)).map(({ name }) => name),
  ]

  /** Which locales have their pages on a domain other than the request's, which an answer kept for one domain must not be read for on another. */
  const domainsOf = async (event: HamurEvent): Promise<string[]> => {
    if (!locales) return []
    const pages = pagesFor(event, locales, baseURL)
    return Promise.all(locales.list.map(async ({ code }) => (await pages.at("/", code))?.origin ?? ""))
  }

  /** The open pages of one collection, those in a locale of another domain as alternates alone. */
  async function localizedPages(
    event: HamurEvent,
    collection: string,
    entries: ReadonlyArray<{ id: string; path: string }>,
    rows: ReadonlyMap<string, { locale: string; source: string | undefined; lastmod: string | undefined }>,
  ): Promise<PagePath[]> {
    const places = pagesFor(event, locales, baseURL)
    const fromFiles = new Map(
      locales && files?.collections.includes(collection)
        ? (await files.files(collection)).map((file) => [file.id, (file as unknown as { locale?: string }).locale])
        : [],
    )
    const found = await Promise.all(
      entries.map(async ({ id, path }) => {
        const row = rows.get(id)
        const locale = row?.locale || fromFiles.get(id)
        const place = await places.at(path, locale)
        return place && isOpen(path) && isOpen(place.path) ? [{ id, locale, root: row?.source ?? id, row, place }] : []
      }),
    )
    const open = found.flat()
    const groups = Map.groupBy(open, ({ root }) => root)
    const alternatesOf = (root: string) => {
      const group = groups.get(root)!
      if (!locales || group.length < 2) return undefined
      const inLocale = (code: string) =>
        group.find(({ locale }) => localeOf(locale, locales.defaultLocale) === code)?.place
      const links = [
        ...locales.list.map(({ code, language = code }) => [language, inLocale(code)] as const),
        ["x-default", inLocale(locales.defaultLocale)] as const,
      ]
      return links.flatMap(([hreflang, place]) =>
        place ? [{ hreflang, href: `${place.origin}${base}${urlPath(place.path)}` }] : [],
      )
    }
    return open.flatMap(({ id, root, row, place }): PagePath[] => {
      if (place.origin !== "") return []
      const alternates = alternatesOf(root)
      return [
        {
          collection,
          id,
          path: place.path,
          ...(row?.lastmod ? { lastmod: row.lastmod } : {}),
          ...(alternates ? { alternates } : {}),
        },
      ]
    })
  }

  const pageList = defineCachedFunction(
    async function cmsPages(
      tenant: string,
      _origin: string,
      _domains: readonly string[],
      fork: HamurEvent,
    ): Promise<PagePath[]> {
      const event = fillEvent(fork)
      const db = database(tenant)
      const now = new Date()
      const lists = await Promise.all(
        (await pagesOf(tenant)).map(async (collection) => {
          const grant = await granted(event, collection)
          if (!grant) return []
          const [entries, rows] = await Promise.all([
            query(event, collection).select("id", "path").all(),
            db.sql<{
              id: unknown
              locale: unknown
              translation_of: unknown
              published_at: unknown
            }>`select id, locale, translation_of, published_at from cms_entries where ${entryGates(grant, { tenant, drafts: false, now })}`,
          ])
          const published = new Map(
            rows.map((row) => [
              String(row.id),
              { locale: String(row.locale ?? ""), source: text(row.translation_of), lastmod: iso(row.published_at) },
            ]),
          )
          const paged = entries.flatMap((entry) => {
            const path = pathOf(entry)
            return path === undefined ? [] : [{ id: String((entry as { id?: unknown }).id), path }]
          })
          return localizedPages(event, collection, paged, published)
        }),
      )
      return lists.flat()
    },
    {
      ...CACHE,
      getKey: (_tenant, origin, domains, fork) => JSON.stringify([tenantKey(fork), origin, ...domains]),
      tags: async (tenant) => [
        ...(made ? [settingsTag(tenant)] : []),
        ...(await pagesOf(tenant)).map((collection) => collectionTag(tenant, collection)),
      ],
    },
  )

  const markdownOf = defineCachedFunction(
    async function cmsMarkdown(
      tenant: string,
      _origin: string,
      path: string,
      collection: string,
      id: string,
      fork: HamurEvent,
    ): Promise<string | null> {
      const event = fillEvent(fork)
      if (!(await granted(event, collection))) return null
      const entry = (await query(event, collection).where("id", "=", id).first()) as Record<string, unknown> | undefined
      if (!entry || isEmpty(entry.body)) return null
      const part = { tenant, collection, id }
      return (await entryPart(leaveOut, part, rawPath(path), () => markdown(entry.body))) ?? null
    },
    {
      ...CACHE,
      getKey: (_tenant, origin, path, collection, id, fork) =>
        JSON.stringify([tenantKey(fork), origin, path, collection, id, blocksFingerprint]),
      tags: (tenant, _origin, _path, collection) => [collectionTag(tenant, collection), mediaTag(tenant)],
    },
  )

  const dbSections = llms.sections.filter(({ entries }) => entries === undefined).map(({ collection }) => collection)

  const llmsFiles = defineCachedFunction(
    async function cmsLlms(
      tenant: string,
      origin: string,
      _domains: readonly string[],
      fork: HamurEvent,
    ): Promise<{ index: string; full: string }> {
      const event = fillEvent(fork)
      const pages = pagesFor(event, locales, baseURL)
      const site = useSiteConfig(event)
      const base = useSiteConfig()
      const own = (key: "name" | "description") => (site[key] === base[key] ? undefined : site[key])
      const heading = {
        title: own("name") ?? llms.title ?? site.name ?? new URL(origin).hostname,
        description: own("description") ?? llms.description,
      }
      const read = async ({ title, collection, where, entries }: LlmsTemplate["sections"][number]) => {
        if (!(await granted(event, collection))) return { title, entries: [] }
        if (entries) return { title, entries: entries.map((entry): Listed => ({ ...entry, built: true })) }
        let asked = query(event, collection)
        for (const { field, operator, value } of where === undefined ? [] : Array.isArray(where) ? where : [where])
          asked = asked.where(field, operator, value)
        const found = (await asked.all()) as Array<Record<string, unknown>>
        const listed: Listed[] = []
        for (const entry of found) {
          const id = String(entry.id)
          const stored = pathOf(entry)
          const page = stored === undefined ? undefined : await pages.at(stored, text(entry.locale))
          if (!page || page.origin) continue
          const one = await entryPart(leaveOut, { tenant, collection, id }, "/llms.txt", (): Listed | undefined => {
            if (stored === undefined || !isOpen(stored) || !isOpen(page.path)) return undefined
            const [title, description] = [text(entry.title), text(entry.description)]
            return { collection, id, path: page.path, title, description, body: entry.body, built: false }
          })
          if (one) listed.push(one)
        }
        return { title, entries: listed }
      }
      const bySite = await Promise.all(
        (await madePages(tenant)).map((one) => read({ title: collectionLabel(one), collection: one.name })),
      )
      const sections = [
        ...(await Promise.all(llms.sections.map(read))),
        ...bySite.filter(({ entries }) => entries.length),
      ]
      const listed = sections.map(({ title, entries }) => ({
        title,
        entries: entries.map(({ path, title, description }): LlmsEntry => ({ path, title, description })),
      }))
      const seen = new Set<string>()
      const sources: string[] = []
      for (const entry of sections.flatMap(({ entries }) => entries)) {
        const key = `${entry.collection}\0${entry.id}`
        if (seen.has(key)) continue
        seen.add(key)
        const source = entry.built
          ? llmsFull[key]
          : isEmpty(entry.body)
            ? undefined
            : await entryPart(leaveOut, { tenant, collection: entry.collection, id: entry.id }, "/llms-full.txt", () =>
                markdown(entry.body),
              )
        if (source !== undefined) sources.push(source.trimEnd())
      }
      return { index: llmsText(heading, listed, origin, baseURL), full: llmsFullText(sources) }
    },
    {
      ...CACHE,
      getKey: (_tenant, origin, domains, fork) =>
        JSON.stringify([tenantKey(fork), origin, blocksFingerprint, ...domains]),
      tags: async (tenant) => [
        ...(made ? [settingsTag(tenant)] : []),
        mediaTag(tenant),
        ...[...dbSections, ...(await madePages(tenant)).map(({ name }) => name)].map((collection) =>
          collectionTag(tenant, collection),
        ),
      ],
    },
  )

  const feedList = defineCachedFunction(
    async function cmsFeeds(tenant: string, fork: HamurEvent): Promise<unknown> {
      await cacheTag(fillEvent(fork), settingsTag(tenant))
      const row = await sharedOf(database(tenant)).first<{
        settings: unknown
      }>`select settings from cms_tenants where id = ${tenant}`
      return (row && settingsOf(row.settings).feeds) ?? []
    },
    { ...CACHE, getKey: (tenant) => tenant, tags: (tenant) => [settingsTag(tenant)] },
  )

  const warned = new Set<string>()
  const warnOnce = (event: HamurEvent, message: string) => {
    if (warned.has(message)) return
    if (warned.size >= WARNED_MAX) warned.delete(warned.values().next().value!)
    warned.add(message)
    event.log.child({ name: "cms" }).warn(message)
  }

  const kept = new Map<string, { until: number; feeds: Promise<Feed[]> }>()

  /** The feeds of the site as this instance last read them, `FEEDS_KEPT` at most. */
  function feedsOf(tenant: string, fork: HamurEvent): Promise<Feed[]> {
    const found = kept.get(tenant)
    const now = Date.now()
    if (found && found.until > now) return found.feeds
    const read = {
      until: now + FEEDS_KEPT,
      feeds: feedList(tenant, fork).then((stored) =>
        readFeeds(stored, adminPath, answered, (problem) =>
          warnOnce(fork, `cms: a stored feed of site ${tenant} is not served: ${problem}`),
        ),
      ),
    }
    kept.delete(tenant)
    if (kept.size >= FEEDS_SITES) kept.delete(kept.keys().next().value!)
    kept.set(tenant, read)
    read.feeds.catch(() => {
      if (kept.get(tenant) === read) kept.delete(tenant)
    })
    return read.feeds
  }

  const feedOf = defineCachedFunction(
    async function cmsFeed(
      tenant: string,
      origin: string,
      _domains: readonly string[],
      settings: Feed,
      fork: HamurEvent,
    ): Promise<FeedAnswer> {
      const event = fillEvent(fork)
      const pages = pagesFor(event, locales, baseURL)
      const site = useSiteConfig(event)
      const has = await pagesOf(tenant)
      const named = settings.collections.filter((collection) => {
        if (has.includes(collection)) return true
        warnOnce(
          event,
          `cms: feed ${settings.path} of site ${tenant} lists collection ${JSON.stringify(collection)}, which this site does not have`,
        )
        return false
      })
      await cacheTag(event, ...named.map((collection) => collectionTag(tenant, collection)))
      const grants = (await Promise.all(named.map((collection) => granted(event, collection)))).filter(
        (grant) => grant !== undefined,
      )
      const now = new Date()
      const rows = grants.length
        ? await latestRows(database(tenant), tenant, grants, now, settings.limit ?? 50, pages)
        : []
      const merged = new Map<string, unknown>()
      for (const collection of new Set(
        rows.filter(({ data }) => Object.hasOwn(data, FILE_HASH)).map((row) => row.collection),
      ))
        for (const entry of (await query(event, collection).select("id", "title", "description").all()) as Array<{
          id: unknown
        }>)
          merged.set(`${collection}\0${String(entry.id)}`, entry)
      const urlOf = (path: string, on = origin) => new URL(`${on}${base}${path}`).href
      const items: FeedInput["items"][number][] = []
      for (const row of rows) {
        const item = await entryPart(leaveOut, { ...row, tenant }, settings.path, () => {
          const fields = (merged.get(`${row.collection}\0${row.id}`) ?? row.data) as Record<string, unknown>
          const description = text(fields.description)
          return {
            title: text(fields.title) ?? row.path,
            link: urlOf(row.page.path, row.page.origin || origin),
            published: iso(row.published_at)!,
            ...(description ? { description } : {}),
          }
        })
        if (item) items.push(item)
      }
      const description = settings.description ?? site.description
      return {
        input: {
          format: settings.format ?? "rss",
          title: settings.title ?? site.name ?? new URL(origin).host,
          link: urlOf("/"),
          ...(description ? { description } : {}),
          updated: items[0]?.published ?? now.toISOString(),
          items,
        },
      }
    },
    {
      ...CACHE,
      getKey: (_tenant, origin, domains, settings, fork) =>
        JSON.stringify([tenantKey(fork), origin, settings, blocksFingerprint, ...domains]),
      tags: (tenant, _origin, _domains, { collections }) => [
        settingsTag(tenant),
        ...collections.map((collection) => collectionTag(tenant, collection)),
      ],
    },
  )

  const siteOf = (event: HamurEvent) => {
    const site = useSiteConfig(event)
    return { tenant: site.tenant, origin: site.url ?? event.url.origin, fork: cacheFork(event, []) }
  }

  const reply = (event: HamurEvent, body: string, headers: Record<string, string>) =>
    new Response(event.request.method === "HEAD" ? null : body, { headers })

  /** The output of `file`, a path below `app.baseURL` as a request's `URL` holds it. */
  async function outputOf(event: HamurEvent, file: string): Promise<Output | undefined> {
    const { tenant, origin, fork } = siteOf(event)
    if (llms.title !== undefined && (file === "/llms.txt" || file === "/llms-full.txt"))
      return {
        name: `the site's ${file.slice(1)}`,
        respond: async () => {
          const { index, full } = await llmsFiles(tenant, origin, await domainsOf(event), fork)
          return reply(event, file === "/llms.txt" ? index : full, TEXT)
        },
      }
    if (llms.raw && file.endsWith(".md")) {
      const page = (await pageList(tenant, origin, await domainsOf(event), fork)).find(
        ({ path }) => rawPath(path) === file,
      )
      const markdown = page ? await markdownOf(tenant, origin, page.path, page.collection, page.id, fork) : null
      if (page && markdown !== null)
        return {
          name: `the Markdown of ${page.path}`,
          respond: async () => reply(event, markdown, { "content-type": "text/markdown; charset=utf-8" }),
        }
    }
    const asked = feedPath(file)
    const settings = (await feedsOf(tenant, fork)).find(({ path }) => path === asked)
    if (!settings) return undefined
    return {
      name: "a feed",
      respond: async () => {
        const { input } = await feedOf(tenant, origin, await domainsOf(event), settings, fork)
        const response = await feed(() => input)(undefined, { event } as Parameters<ReturnType<typeof feed>>[1])
        return event.request.method === "HEAD" ? new Response(null, { headers: response.headers }) : response
      },
    }
  }

  async function answer(event: HamurEvent): Promise<Response | undefined> {
    const { method } = event.request
    if ((method !== "GET" && method !== "HEAD") || isPrerender(event.request)) return undefined
    const file = below(event.url.pathname, baseURL)
    return file === undefined ? undefined : (await outputOf(event, file))?.respond()
  }

  return {
    answer,
    /** Reads the feeds of a site again at its next request: a save of them calls it on its own instance. */
    forgetFeeds(tenant: string): void {
      kept.delete(tenant)
    },
    /** The name of the output of the site that answers `path`, a path below `app.baseURL` as it is stored or asked for. */
    async at(event: HamurEvent, path: string): Promise<string | undefined> {
      const url = new URL("http://site")
      url.pathname = path
      return (await outputOf(event, url.pathname))?.name
    },
    /** The sitemap source's part `[offset, offset + limit)` of the site's published db pages, of `total`. */
    async sitemap(event: HamurEvent, { offset, limit }: { offset: number; limit: number }) {
      const { tenant, origin, fork } = siteOf(event)
      const list = await pageList(tenant, origin, await domainsOf(event), fork)
      return {
        total: list.length,
        entries: list.slice(offset, offset + limit).map(({ path, lastmod, alternates }) => ({
          loc: `${base}${urlPath(path)}`,
          ...(lastmod ? { lastmod } : {}),
          ...(alternates ? { alternates } : {}),
        })),
      }
    },
  }
}
