/// <reference path="../env.d.ts" />
import { alternates, baseURL, chunkSize, modules, paths, signature, sources } from "#hamur/seo/sitemap"
import {
  $fetch,
  defineCachedFunction,
  defineHandler,
  FetchError,
  prerenderRoutes,
  useEvent,
  useLogger,
  useSiteConfig,
  type HamurEvent,
} from "hamur/server"
import { appAccessRuleOf, cacheFork, tenantKey } from "hamur/server/internal"
import { pathBelow } from "../llms/paths.ts"
import { mergeUrls, oversize, partCount, partRange, rootXml } from "../sitemap/answer.ts"
import { readCount, readRows, readSource } from "../sitemap/entries.ts"
import { absoluteUrl, urlsetXml, type SitemapUrl } from "../sitemap/xml.ts"
import type { SitemapSource } from "./source.ts"

const NEEDS_URL = "@hamur/seo: sitemap needs site.url (set site.url or HAMUR_SITE_URL)"
const LOOP = "@hamur/seo: a sitemap source fetched the sitemap"
const LOOP_HEADER = "x-hamur-sitemap-source"
const XML = { "content-type": "application/xml; charset=utf-8" }

/** The URLs whose page is as public as the sitemap. */
function listable(urls: SitemapUrl[], origin: string): SitemapUrl[] {
  const ruleOf = appAccessRuleOf()
  if (!ruleOf) return urls
  const site = new URL(origin).origin
  return urls.filter(({ loc }) => {
    const url = new URL(loc)
    const path = url.origin === site ? pathBelow(url.pathname, baseURL) : undefined
    return path === undefined || ruleOf(path, "/sitemap.xml") === undefined
  })
}

class SourceFailure extends Error {
  constructor(
    readonly source: string,
    message: string,
  ) {
    super(message)
  }
}

const failed = (event: HamurEvent, log: string, body: string, status = 500): Response => {
  useLogger(event).child({ name: "seo" }).error(log)
  return new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } })
}

const reason = (error: unknown): string =>
  error instanceof FetchError ? String(error.status) : error instanceof Error ? error.message : String(error)

interface PagedCount {
  source: string
  total: number
}

interface Listing {
  urls: SitemapUrl[]
  paged: PagedCount[]
}

async function askUrl(source: string, offset: number, limit: number): Promise<unknown> {
  try {
    return (await $fetch.raw<unknown>(source, { retry: 0, query: { offset, limit }, headers: { [LOOP_HEADER]: "1" } }))
      .data
  } catch (error) {
    throw new SourceFailure(source, `sitemap source ${source} failed: ${reason(error)}`)
  }
}

async function askModule(
  { name, load }: (typeof modules)[number],
  event: HamurEvent,
  offset: number,
  limit: number,
): Promise<unknown> {
  const failed = (why: string) => new SourceFailure(name, `sitemap source ${name} failed: ${why}`)
  let source: SitemapSource | undefined
  try {
    source = (await load()).default as SitemapSource | undefined
  } catch (error) {
    throw failed(reason(error))
  }
  if (typeof source !== "function") throw failed("its default export is not defineSitemapSource(…)")
  try {
    return await source(event, { offset, limit })
  } catch (error) {
    throw failed(reason(error))
  }
}

const sourceNames = [...sources, ...modules.map(({ name }) => name)]

const askSource = (name: string, event: HamurEvent, offset: number, limit: number): Promise<unknown> => {
  const module = modules.find((added) => added.name === name)
  return module ? askModule(module, event, offset, limit) : askUrl(name, offset, limit)
}

/** The event a source in a cached fill runs on: the fill's fork, so `cacheTag(event, …)` tags the list; without a request context an anonymous fork, which tags nothing. */
function fillEvent(event: HamurEvent): HamurEvent {
  try {
    return useEvent()
  } catch {
    return cacheFork(event, [])
  }
}

const cachedListing = defineCachedFunction(
  async (event: HamurEvent, origin: string): Promise<Listing> => {
    const log = useLogger(event).child({ name: "seo" })
    const forked = fillEvent(event)
    const pages = paths.map((path): SitemapUrl => {
      const alternate = alternates[path]
      return {
        loc: absoluteUrl(origin, baseURL, path),
        ...(alternate
          ? {
              alternates: alternate.map(([hreflang, other]) => ({
                hreflang,
                href: absoluteUrl(origin, baseURL, other),
              })),
            }
          : {}),
      }
    })
    const settled = await Promise.allSettled(
      sourceNames.map(async (source): Promise<{ urls: SitemapUrl[] } | { count: PagedCount }> => {
        const data = await askSource(source, forked, 0, 0)
        try {
          if (Array.isArray(data))
            return { urls: readSource(source, data, { origin, baseURL, warn: (message) => log.warn(message) }) }
          return { count: { source, total: readCount(source, data) } }
        } catch (error) {
          throw new SourceFailure(source, reason(error))
        }
      }),
    )
    const answers = settled.map((result) => {
      if (result.status === "rejected") throw result.reason
      return result.value
    })
    return {
      urls: listable(
        mergeUrls([pages, ...answers.flatMap((answer) => ("urls" in answer ? [answer.urls] : []))]),
        origin,
      ),
      paged: answers.flatMap((answer) => ("count" in answer ? [answer.count] : [])),
    }
  },
  {
    maxAge: 600,
    swr: false,
    getKey: (event, origin) => JSON.stringify([signature, tenantKey(event), origin]),
  },
)

const total = (listing: Listing): number => listing.paged.reduce((sum, { total }) => sum + total, listing.urls.length)

async function readRange(
  event: HamurEvent,
  origin: string,
  listing: Listing,
  from: number,
  to: number,
): Promise<SitemapUrl[]> {
  const log = useLogger(event).child({ name: "seo" })
  const anonymous = cacheFork(event, [])
  const urls = listing.urls.slice(from, to)
  let start = listing.urls.length
  for (const { source, total } of listing.paged) {
    const lo = Math.max(from, start)
    const hi = Math.min(to, start + total)
    if (lo < hi) {
      const data = await askSource(source, anonymous, lo - start, hi - lo)
      try {
        urls.push(
          ...listable(
            readSource(source, readRows(source, data, hi - lo), {
              origin,
              baseURL,
              warn: (message) => log.warn(message),
            }),
            origin,
          ),
        )
      } catch (error) {
        throw new SourceFailure(source, reason(error))
      }
    }
    start += total
  }
  return urls
}

/** What the public body calls a source: a module's file stays in the log, since its real path can lie outside the app. */
const publicName = (source: string): string => {
  const index = modules.findIndex(({ name }) => name === source)
  return index < 0 ? source : `module ${index + 1}`
}

const sourceFailed = (event: HamurEvent, error: unknown): Response =>
  error instanceof SourceFailure
    ? failed(event, error.message, `@hamur/seo: sitemap source ${publicName(error.source)} failed`)
    : failed(event, `sitemap failed: ${reason(error)}`, "@hamur/seo: sitemap failed")

async function sitemapListing(event: HamurEvent): Promise<{ listing: Listing; origin: string } | Response> {
  if (event.request.headers.has(LOOP_HEADER)) return failed(event, LOOP, LOOP, 508)
  const { url: origin } = useSiteConfig(event)
  if (origin === undefined) return failed(event, NEEDS_URL, NEEDS_URL)
  try {
    return { listing: await cachedListing(event, origin), origin }
  } catch (error) {
    return sourceFailed(event, error)
  }
}

export async function sitemapUrls(event: HamurEvent): Promise<SitemapUrl[] | Response> {
  const found = await sitemapListing(event)
  if (found instanceof Response) return found
  const { listing, origin } = found
  try {
    const urls: SitemapUrl[] = []
    const count = total(listing)
    for (let from = 0; from < count; from += chunkSize)
      urls.push(...(await readRange(event, origin, listing, from, Math.min(from + chunkSize, count))))
    return urls
  } catch (error) {
    return sourceFailed(event, error)
  }
}

const answer = (event: HamurEvent, path: string, xml: string): Response => {
  const large = oversize(path, xml)
  if (large) useLogger(event).child({ name: "seo" }).warn(large)
  return new Response(xml, { headers: XML })
}

export const sitemapXml = defineHandler({
  route: "/sitemap.xml",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const found = await sitemapListing(event)
    if (found instanceof Response) return found
    const { listing, origin } = found
    const part = (number: number) => `${baseURL}sitemap-${number}.xml`
    const count = total(listing)
    const parts = partCount(count, chunkSize)
    let urls = listing.urls
    if (parts) prerenderRoutes(event, ...Array.from({ length: parts }, (_, index) => part(index + 1)))
    else {
      try {
        urls = await readRange(event, origin, listing, 0, count)
      } catch (error) {
        return sourceFailed(event, error)
      }
    }
    return answer(
      event,
      `${baseURL}sitemap.xml`,
      rootXml(urls, parts, (number) => new URL(part(number), origin).href),
    )
  },
})

export const sitemapPart = defineHandler({
  route: "/sitemap-:n.xml",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const notFound = () =>
      new Response("Not Found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } })
    const number = /^[1-9]\d*$/.test(String(event.params.n)) ? Number(event.params.n) : 0
    if (number === 0) return notFound()
    const found = await sitemapListing(event)
    if (found instanceof Response) return found
    const { listing, origin } = found
    const range = partRange(total(listing), chunkSize, number)
    if (range === undefined) return notFound()
    try {
      return answer(
        event,
        `${baseURL}sitemap-${number}.xml`,
        urlsetXml(await readRange(event, origin, listing, range[0], range[1])),
      )
    } catch (error) {
      return sourceFailed(event, error)
    }
  },
})
