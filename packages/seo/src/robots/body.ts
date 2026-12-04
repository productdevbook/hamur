import { AI_BOTS } from "./ai-bots.ts"
import type { ResolvedRobots } from "./options.ts"

export interface BodyInput {
  robots: ResolvedRobots
  /** The patterns of `routeRules` whose merged rule has `noindex: true`, in table order. */
  noindex: string[]
  /** `app.baseURL`. */
  baseURL: string
  /** The locale codes whose pages `@hamur/i18n` copies under a prefix. */
  prefixes: string[]
}

/** The answer when `site.indexable` is false. */
export const NOINDEX_BODY = "User-agent: *\nDisallow: /\n"

/** A route rule pattern as an RFC 9309 path below `prefix`; a trailing `/**` or `/*` becomes the folder, any other path ends in `$`. */
export function rulePath(pattern: string, prefix: string): string {
  const segments = pattern.split("/").map((segment) => (segment.startsWith(":") || segment === "**" ? "*" : segment))
  if (pattern.endsWith("/**") || pattern.endsWith("/*")) return `${prefix}${segments.slice(0, -1).join("/")}/`
  return `${prefix}${segments.join("/")}$`
}

function ruleLines({ noindex, baseURL, prefixes }: BodyInput): string[] {
  const base = baseURL.replace(/\/$/, "")
  const lines = new Set<string>()
  for (const pattern of noindex) {
    lines.add(`Disallow: ${rulePath(pattern, base)}`)
    for (const code of prefixes)
      lines.add(`Disallow: ${pattern === "/" ? `${base}/${code}$` : rulePath(pattern, `${base}/${code}`)}`)
  }
  return [...lines]
}

/** The robots file of an indexable site, without its `Sitemap:` line (the answer adds it, it needs `site.url`). */
export function robotsBody(input: BodyInput): string {
  const { robots } = input
  const rules = robots.fromRules ? ruleLines(input) : []
  const groups = robots.groups.map((group) => {
    const agents = Array.isArray(group.userAgent) ? group.userAgent : [group.userAgent]
    const own = (group.disallow ?? []).map((path) => `Disallow: ${path}`)
    return [
      ...agents.map((agent) => `User-agent: ${agent}`),
      ...(group.allow ?? []).map((path) => `Allow: ${path}`),
      ...new Set([...own, ...rules]),
      ...(group.crawlDelay === undefined ? [] : [`Crawl-delay: ${group.crawlDelay}`]),
    ].join("\n")
  })
  if (robots.blockAiBots) for (const bot of AI_BOTS) groups.push(`User-agent: ${bot}\nDisallow: /`)
  return `${groups.join("\n\n")}\n`
}
