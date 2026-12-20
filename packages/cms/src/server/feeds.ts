import { createError } from "hamur/server"

export type FeedFormat = "rss" | "atom" | "json"

/** A feed of a site's `settings.feeds`. */
export interface Feed {
  /** Below `app.baseURL`, such as `"/feed.xml"`. */
  path: string
  /** Page collections the CMS stores. */
  collections: string[]
  format?: FeedFormat
  title?: string
  description?: string
  /** 1 to 500, default 50. */
  limit?: number
}

const KEYS = ["path", "collections", "format", "title", "description", "limit"]
const FORMATS: readonly unknown[] = ["rss", "atom", "json"]
const SERVED = new Set(["/llms.txt", "/llms-full.txt", "/sitemap.xml", "/robots.txt"])

const shown = (value: unknown): string => JSON.stringify(value) ?? String(value)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`)

/** `path` as a request's `URL` holds it: percent-encoded, dot segments resolved. */
export const feedPath = (path: string): string => new URL(`http://site${path}`).pathname

/** Whether Hamur or the CMS, with its admin at `adminPath`, answers `path` itself. */
const isServed = (path: string, adminPath: string): boolean =>
  SERVED.has(path) || under(path, feedPath(adminPath)) || under(path, "/api") || under(path, "/_hamur")

/** Whether the app answers a path in `feedPath` form itself: a page, a route or a file of `public/`. */
export type Answered = (path: string) => boolean

/** Whether the server answers `path`, in `feedPath` form, with one of `files`, the decoded paths of the public files: itself, or `<path>/index.html` and `<path>.html` when its last segment has no extension. */
export function isPublicFile(files: readonly string[], path: string): boolean {
  let decoded: string
  try {
    decoded = decodeURIComponent(path)
  } catch {
    return false
  }
  const bare = decoded.replace(/\/$/, "")
  const names = /\.[^/]*$/.test(decoded) ? [decoded] : [decoded, `${bare}/index.html`, `${bare}.html`]
  return names.some((name) => files.includes(name))
}

function problemOf(
  value: unknown,
  collections: readonly string[],
  adminPath: string,
  answered: Answered,
  closed: readonly string[] = [],
): string | undefined {
  if (!Array.isArray(value)) return `settings.feeds must be an array (got ${shown(value)})`
  const paths = new Set<string>()
  for (const [index, feed] of value.entries()) {
    const at = `settings.feeds[${index}]`
    if (!isRecord(feed)) return `${at} must be an object (got ${shown(feed)})`
    const unknown = Object.keys(feed).find((key) => !KEYS.includes(key))
    if (unknown !== undefined) return `${at} has no key ${shown(unknown)}`
    const { path } = feed
    if (typeof path !== "string" || !path.startsWith("/") || /[?#]/.test(path))
      return `${at}.path must start with "/" and hold no "?" or "#" (got ${shown(path)})`
    const asked = feedPath(path)
    if (isServed(asked, adminPath)) return `${at}.path ${shown(path)} is served by Hamur or the CMS; choose another`
    if (answered(asked)) return `${at}.path ${shown(path)} is answered by the app; choose another`
    if (paths.has(asked)) return `${at}.path ${shown(path)} is used twice`
    paths.add(asked)
    const listed = feed.collections
    if (!Array.isArray(listed) || !listed.length) return `${at}.collections must name at least one collection`
    for (const [place, collection] of listed.entries()) {
      const named = `${at}.collections[${place}] ${shown(collection)}`
      if (typeof collection !== "string" || !collections.includes(collection))
        return `${named} is not a page collection the CMS stores on this site`
      if (closed.includes(collection)) return `${named} is not open to everyone, and a feed is`
    }
    if (feed.format !== undefined && !FORMATS.includes(feed.format))
      return `${at}.format must be "rss", "atom" or "json" (got ${shown(feed.format)})`
    for (const key of ["title", "description"] as const)
      if (feed[key] !== undefined && typeof feed[key] !== "string")
        return `${at}.${key} must be a string (got ${shown(feed[key])})`
    const { limit } = feed
    if (limit !== undefined && !(Number.isInteger(limit) && (limit as number) >= 1 && (limit as number) <= 500))
      return `${at}.limit must be a whole number from 1 to 500 (got ${shown(limit)})`
  }
  return undefined
}

const asAsked = (feed: Feed): Feed => ({ ...feed, path: feedPath(feed.path) })

/**
 * The check of `settings.feeds` a settings save runs: `collections` are the site's page collections the CMS stores and `adminPath` is
 * `cms.admin.path`; a feed never takes a path the app answers, nor one of the collections `closed`, which not everyone reads. The first problem is a 422 whose message names it.
 * The feeds come back with their paths in `feedPath` form.
 */
export function checkFeeds(
  value: unknown,
  collections: readonly string[],
  adminPath: string,
  answered: Answered = () => false,
  closed: readonly string[] = [],
): Feed[] {
  const problem = problemOf(value, collections, adminPath, answered, closed)
  if (problem !== undefined) throw createError({ status: 422, message: problem })
  return (value as Feed[]).map(asAsked)
}

/**
 * The feeds of a stored `settings.feeds` a save would pass, whichever collections the site still has; `refused` is told why each other
 * one is left out, such as one at a path the app has come to answer.
 */
export function readFeeds(
  value: unknown,
  adminPath: string,
  answered: Answered = () => false,
  refused: (problem: string) => void = () => {},
): Feed[] {
  if (!Array.isArray(value)) return []
  const passing = value.filter((feed, index): feed is Feed => {
    const listed: unknown[] = isRecord(feed) && Array.isArray(feed.collections) ? feed.collections : []
    const names = listed.filter((name): name is string => typeof name === "string")
    const problem = problemOf([feed], names, adminPath, answered)
    if (problem !== undefined) refused(problem.replace("settings.feeds[0]", `settings.feeds[${index}]`))
    return problem === undefined
  })
  return passing.map(asAsked)
}
