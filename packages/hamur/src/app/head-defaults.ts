import type { SiteConfig } from "../shared/site.ts"
import type { TrailingSlash } from "../shared/url.ts"
import type { Head, HeadEntry, HeadInput } from "./head.ts"

export interface SiteHeadPage {
  baseURL: string
  trailingSlash?: TrailingSlash
  pathname: string
  search: string
  error?: boolean
}

/** `<site.url><app.baseURL><path>`, the slash by `app.trailingSlash`, the query reduced to `canonicalQuery`, no hash. */
export function canonicalURL(
  site: SiteConfig,
  { baseURL, trailingSlash, pathname, search }: SiteHeadPage,
): string | undefined {
  if (site.url === undefined) return undefined
  const base = baseURL.replace(/\/+$/, "")
  let path = pathname.startsWith(base) ? pathname.slice(base.length) : pathname
  if (!path.startsWith("/")) path = `/${path}`
  if (path.length > 1) {
    if (trailingSlash === "always") path = path.endsWith("/") ? path : `${path}/`
    else path = path.replace(/\/+$/, "")
  }
  const kept = new URLSearchParams()
  for (const [name, value] of new URLSearchParams(search))
    if (site.canonicalQuery.includes(name)) kept.append(name, value)
  const query = kept.toString()
  return `${site.url}${base}${path}${query ? `?${query}` : ""}`
}

/** The site defaults entry, for the `base` layer; `undefined` when `site.headDefaults` is false. */
export function siteHeadInput(site: SiteConfig, page: SiteHeadPage): HeadInput | undefined {
  if (!site.headDefaults) return undefined
  const canonical = page.error ? undefined : canonicalURL(site, page)
  const meta: Array<Record<string, string>> = []
  const link: Array<Record<string, string>> = []
  if (canonical !== undefined) {
    link.push({ rel: "canonical", href: canonical })
    meta.push({ property: "og:url", content: canonical })
  }
  if (site.name !== undefined) meta.push({ property: "og:site_name", content: site.name })
  meta.push({ property: "og:type", content: "website" })
  if (site.description !== undefined) meta.push({ name: "description", content: site.description })
  return {
    ...(site.name === undefined ? {} : { titleTemplate: "%s %separator %site.name" }),
    meta,
    ...(link.length ? { link } : {}),
  }
}

const entries = new WeakMap<object, { entry: HeadEntry; text: string }>()

/** Client: the one site entry of `head`, pushed in the `base` layer by `start` (`create`) and only patched by a navigation; true when the document needs `apply()`. */
export function syncSiteHead(
  head: Partial<Head> | undefined,
  site: SiteConfig,
  page: SiteHeadPage,
  create = false,
): boolean {
  if (!head?.push) return false
  const input = siteHeadInput(site, page)
  const known = entries.get(head)
  if (!input) {
    if (!known) return false
    known.entry.dispose()
    entries.delete(head)
    return true
  }
  const text = JSON.stringify(input, (_key, value) => (typeof value === "function" ? "fn" : value))
  if (known) {
    if (known.text === text) return false
    known.entry.patch(input)
    known.text = text
    return true
  }
  if (!create) return false
  entries.set(head, { entry: head.push(input, { layer: "base" }), text })
  return true
}
