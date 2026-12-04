import type { IdentityNode } from "./schema.ts"

export interface RobotsGroup {
  userAgent: string | string[]
  allow?: string[]
  disallow?: string[]
  crawlDelay?: number
}

export interface RobotsConfig {
  groups?: RobotsGroup[]
  blockAiBots?: boolean
  fromRules?: boolean
}

export interface SitemapConfig {
  sources?: string[]
  exclude?: string[]
  chunkSize?: number
}

export type SitemapChangeFrequency = "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never"

export interface SitemapVideo {
  thumbnail_loc: string
  title: string
  description: string
  content_loc?: string
  player_loc?: string
  duration?: number
}

/** What a sitemap source answers; the names are the elements of the protocol and its extensions. */
export interface SitemapEntry {
  loc: string
  lastmod?: string | Date
  changefreq?: SitemapChangeFrequency
  priority?: number
  images?: Array<{ loc: string }>
  videos?: SitemapVideo[]
  alternates?: Array<{ hreflang: string; href: string }>
}

/** What a paged sitemap source answers to `?offset=<o>&limit=<k>`: `total` of its entries and `entries` from `offset` to `offset + limit`. */
export interface SitemapPage {
  total: number
  entries: SitemapEntry[]
}

export type LinkRuleId =
  | "broken"
  | "missing-anchor"
  | "redirect"
  | "trailing-slash"
  | "absolute-site-url"
  | "javascript-href"
  | "empty-text"
  | "double-slash"
  | "uppercase"
  | "whitespace"
  | "external-broken"

export interface LinkCheckerConfig {
  failOnError?: boolean
  external?: boolean
  report?: Array<"json" | "markdown" | "html">
  exclude?: string[]
  rules?: Partial<Record<LinkRuleId, "error" | "warning" | false>>
}

export interface LlmsConfig {
  title?: string
  description?: string
  exclude?: string[]
}

export interface SeoConfig {
  robots?: boolean | RobotsConfig
  sitemap?: boolean | SitemapConfig
  schemaOrg?: boolean | { identity?: IdentityNode }
  linkChecker?: boolean | LinkCheckerConfig
  llms?: boolean | LlmsConfig
}

declare module "hamur" {
  interface HamurModuleOptions {
    seo?: SeoConfig
  }
}
