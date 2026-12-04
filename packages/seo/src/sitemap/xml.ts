import { absoluteUrl, escapeXml, resolveUrl } from "hamur/server/internal"

export { absoluteUrl, escapeXml, resolveUrl }

const NAMESPACE = "http://www.sitemaps.org/schemas/sitemap/0.9"
const IMAGE_NAMESPACE = "http://www.google.com/schemas/sitemap-image/1.1"
const VIDEO_NAMESPACE = "http://www.google.com/schemas/sitemap-video/1.1"
const XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml"

export interface SitemapUrl {
  loc: string
  lastmod?: string
  changefreq?: string
  priority?: number
  images?: string[]
  videos?: Array<{
    thumbnail_loc: string
    title: string
    description: string
    content_loc?: string
    player_loc?: string
    duration?: number
  }>
  alternates?: Array<{ hreflang: string; href: string }>
}

const element = (name: string, value: string | number): string => `<${name}>${escapeXml(String(value))}</${name}>`

function videoXml(video: NonNullable<SitemapUrl["videos"]>[number]): string {
  const fields: Array<[string, string | number | undefined]> = [
    ["thumbnail_loc", video.thumbnail_loc],
    ["title", video.title],
    ["description", video.description],
    ["content_loc", video.content_loc],
    ["player_loc", video.player_loc],
    ["duration", video.duration],
  ]
  return `<video:video>${fields.flatMap(([name, value]) => (value === undefined ? [] : [element(`video:${name}`, value)])).join("")}</video:video>`
}

function urlXml(url: SitemapUrl): string {
  const fields = [
    element("loc", url.loc),
    ...(url.lastmod === undefined ? [] : [element("lastmod", url.lastmod)]),
    ...(url.changefreq === undefined ? [] : [element("changefreq", url.changefreq)]),
    ...(url.priority === undefined ? [] : [element("priority", url.priority)]),
    ...(url.images ?? []).map((loc) => `<image:image>${element("image:loc", loc)}</image:image>`),
    ...(url.videos ?? []).map(videoXml),
    ...(url.alternates ?? []).map(
      ({ hreflang, href }) =>
        `<xhtml:link rel="alternate" hreflang="${escapeXml(hreflang)}" href="${escapeXml(href)}"/>`,
    ),
  ]
  return `<url>${fields.join("")}</url>`
}

const DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>\n'

export function urlsetXml(urls: SitemapUrl[]): string {
  const namespaces = [
    `xmlns="${NAMESPACE}"`,
    ...(urls.some((url) => url.images?.length) ? [`xmlns:image="${IMAGE_NAMESPACE}"`] : []),
    ...(urls.some((url) => url.videos?.length) ? [`xmlns:video="${VIDEO_NAMESPACE}"`] : []),
    ...(urls.some((url) => url.alternates?.length) ? [`xmlns:xhtml="${XHTML_NAMESPACE}"`] : []),
  ]
  return `${DECLARATION}<urlset ${namespaces.join(" ")}>${urls.map(urlXml).join("")}</urlset>\n`
}

export function indexXml(locs: string[]): string {
  return `${DECLARATION}<sitemapindex xmlns="${NAMESPACE}">${locs.map((loc) => `<sitemap>${element("loc", loc)}</sitemap>`).join("")}</sitemapindex>\n`
}
