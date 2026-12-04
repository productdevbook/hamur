export interface HeadEntry {
  tag: string
  attrs: Record<string, string>
  text?: string
}

export const NETWORKS = ["x", "facebook", "linkedin", "slack"] as const
export type Network = (typeof NETWORKS)[number]

export const NETWORK_TITLES: Record<Network, string> = {
  x: "X",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  slack: "Slack",
}

export interface SeoCheck {
  name: string
  value?: string
  /** A required check with no value is reported as missing. */
  required: boolean
}

export interface SeoCard {
  network: Network
  /** The host the card shows. */
  domain: string
  title?: string
  description?: string
  /** An absolute URL. */
  image?: string
  /** Slack's `og:site_name`, else the domain. */
  siteName?: string
  layout: "large" | "small"
}

export interface SeoReport {
  checks: SeoCheck[]
  /** The names of the required checks with no value, in the order of `checks`. */
  missing: string[]
  cards: Record<Network, SeoCard>
}

const text = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

/** The `content` of the first `<meta>` whose `property` or `name` is `key`. */
export function metaValue(head: readonly HeadEntry[], key: string): string | undefined {
  for (const entry of head) {
    if (entry.tag === "meta" && (entry.attrs.property === key || entry.attrs.name === key)) {
      const value = text(entry.attrs.content)
      if (value) return value
    }
  }
  return undefined
}

const titleOf = (head: readonly HeadEntry[]): string | undefined =>
  text(head.find((entry) => entry.tag === "title")?.text)

const canonicalOf = (head: readonly HeadEntry[]): string | undefined =>
  text(head.find((entry) => entry.tag === "link" && entry.attrs.rel?.split(/\s+/).includes("canonical"))?.attrs.href)

function absolute(url: string | undefined, base: string): string | undefined {
  if (!url) return undefined
  try {
    return new URL(url, base).href
  } catch {
    return undefined
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

const first = (...values: Array<string | undefined>): string | undefined => values.find((value) => value !== undefined)

/** The checks and the four card previews of the current head (`lang` is `<html lang>`, `pageUrl` the page's address). */
export function seoReport(head: readonly HeadEntry[], lang: string, pageUrl: string): SeoReport {
  const title = titleOf(head)
  const description = metaValue(head, "description")
  const canonical = canonicalOf(head)
  const ogTitle = metaValue(head, "og:title")
  const ogDescription = metaValue(head, "og:description")
  const ogImage = metaValue(head, "og:image")
  const twitterCard = metaValue(head, "twitter:card")
  const checks: SeoCheck[] = [
    { name: "title", value: title, required: true },
    { name: "description", value: description, required: true },
    { name: "og:image", value: ogImage, required: true },
    { name: "canonical", value: canonical, required: true },
    { name: "lang", value: text(lang), required: true },
    { name: "og:title", value: ogTitle, required: false },
    { name: "og:description", value: ogDescription, required: false },
    { name: "twitter:card", value: twitterCard, required: false },
  ]
  const shownURL = absolute(first(metaValue(head, "og:url"), canonical), pageUrl) ?? pageUrl
  const domain = hostOf(shownURL)
  const resolved = (key: string | undefined): string | undefined => absolute(key, pageUrl)
  const cards: Record<Network, SeoCard> = {
    x: {
      network: "x",
      domain,
      title: first(metaValue(head, "twitter:title"), ogTitle, title),
      description: first(metaValue(head, "twitter:description"), ogDescription, description),
      image: resolved(first(metaValue(head, "twitter:image"), ogImage)),
      layout: twitterCard === "summary" ? "small" : "large",
    },
    facebook: {
      network: "facebook",
      domain: domain.toUpperCase(),
      title: first(ogTitle, title),
      description: first(ogDescription, description),
      image: resolved(ogImage),
      layout: "large",
    },
    linkedin: { network: "linkedin", domain, title: first(ogTitle, title), image: resolved(ogImage), layout: "large" },
    slack: {
      network: "slack",
      domain,
      title: first(ogTitle, title),
      description: first(ogDescription, description),
      image: resolved(first(ogImage, metaValue(head, "twitter:image"))),
      siteName: first(metaValue(head, "og:site_name"), domain),
      layout: "small",
    },
  }
  return {
    checks,
    missing: checks.filter((check) => check.required && check.value === undefined).map((check) => check.name),
    cards,
  }
}
