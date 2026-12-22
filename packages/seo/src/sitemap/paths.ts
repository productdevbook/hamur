import { createRouteRules } from "hamur/kit"
import { accessRuleOf } from "hamur/server/internal"

export interface PathsInput {
  /** The paths of the page route table, copies of `@hamur/i18n` included, in table order. */
  pages: string[]
  /** `prerender.routes`. */
  listed: string[]
  rules: Readonly<NonNullable<Parameters<typeof createRouteRules>[0]>>
  exclude: string[]
  /** `app.caseSensitive`, by which the rules and `exclude` match. */
  caseSensitive: boolean
}

const ORIGIN = "http://localhost"
/** Files with a rule of their own, which a `/**` rule with `prerender: true` merges into. */
const FILES = new Set(["/_version.json", "/sw.js", "/robots.txt", "/sitemap.xml"])
const isDynamic = (path: string) => /[:*]/.test(path)

/** An app path in the form a request has: query and hash dropped, percent-encoded, one trailing `/` run removed; `undefined` for anything else. */
export function clean(path: string): string | undefined {
  if (!path.startsWith("/") || path.startsWith("//")) return undefined
  try {
    return new URL(path, ORIGIN).pathname.replace(/(.)\/+$/, "$1")
  } catch {
    return undefined
  }
}

/** The page routes without params, then the paths the build knows the prerender seeds, each once, minus `noindex`, `redirect`, `exclude` and those an access rule covers that `/sitemap.xml` is not under. */
export function sitemapPaths({ pages, listed, rules, exclude, caseSensitive }: PathsInput): string[] {
  const matcher = createRouteRules({ ...rules }, caseSensitive)
  const excluded = createRouteRules(Object.fromEntries(exclude.map((pattern) => [pattern, {}])), caseSensitive)
  const guard = accessRuleOf({ ...rules }, caseSensitive)
  const found = new Set<string>()
  for (const path of [
    ...pages.filter((page) => !isDynamic(page)),
    ...listed,
    ...matcher.prerenderPaths().filter((path) => !FILES.has(path)),
  ]) {
    const clear = clean(path)
    if (clear !== undefined) found.add(clear)
  }
  return [...found].filter((path) => {
    if (excluded.match(path).matches.length || guard(path, "/sitemap.xml")) return false
    const { rule } = matcher.match(path)
    return rule.noindex !== true && rule.redirect === undefined
  })
}
