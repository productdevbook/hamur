import type { SitemapEntry } from "../types.ts"
import { resolveUrl, type SitemapUrl } from "./xml.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E6418 } from "hamur/diagnostics/seo/HAMUR_E6418"

export interface SourceContext {
  origin: string
  baseURL: string
  warn(message: string): void
}

const CHANGE_FREQUENCIES = ["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"]

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === "string" && value !== ""

const W3C_DATETIME = /^\d{4}(-\d{2}(-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?)?)?$/

function dateOf(value: unknown): string | undefined {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value.toISOString()
  if (typeof value !== "string" || !W3C_DATETIME.test(value) || Number.isNaN(Date.parse(value))) return undefined
  return value
}

const isWeb = (url: string | undefined): url is string => url !== undefined && /^https?:\/\//.test(url)

export function readCount(path: string, answer: unknown): number {
  if (
    !isObject(answer) ||
    !Array.isArray(answer.entries) ||
    typeof answer.total !== "number" ||
    !Number.isInteger(answer.total) ||
    answer.total < 0
  ) {
    throw new DiagnosticError(HAMUR_E6418, { path })
  }
  return answer.total
}

export function readRows(path: string, answer: unknown, limit: number): unknown[] {
  readCount(path, answer)
  return (answer as { entries: unknown[] }).entries.slice(0, limit)
}

export function readSource(path: string, answer: unknown, { origin, baseURL, warn }: SourceContext): SitemapUrl[] {
  const bad = () => new DiagnosticError(HAMUR_E6418, { path })
  if (!Array.isArray(answer)) throw bad()
  const said = new Set<string>()
  const siteOrigin = new URL(origin).origin
  const web = (value: string) => {
    const url = resolveUrl(origin, baseURL, value)
    return isWeb(url) ? url : undefined
  }
  return answer.flatMap((value: unknown): SitemapUrl[] => {
    if (!isObject(value) || typeof value.loc !== "string") throw bad()
    const entry = value as unknown as SitemapEntry & Record<string, unknown>
    const loc = web(entry.loc)
    const leave = (field: string, message: string) => {
      if (said.has(field)) return
      said.add(field)
      warn(`sitemap entry ${entry.loc}: ${message}; left out`)
    }
    if (loc === undefined || new URL(loc).origin !== siteOrigin) {
      leave("loc", `loc is not an http(s) URL on ${siteOrigin}`)
      return []
    }
    const url: SitemapUrl = { loc }
    if (entry.lastmod !== undefined) {
      const lastmod = dateOf(entry.lastmod)
      if (lastmod === undefined)
        leave("lastmod", `lastmod ${JSON.stringify(entry.lastmod) ?? String(entry.lastmod)} is not a date`)
      else url.lastmod = lastmod
    }
    if (entry.changefreq !== undefined) {
      if (typeof entry.changefreq === "string" && CHANGE_FREQUENCIES.includes(entry.changefreq))
        url.changefreq = entry.changefreq
      else
        leave(
          "changefreq",
          `changefreq ${JSON.stringify(entry.changefreq) ?? String(entry.changefreq)} is not one of ${CHANGE_FREQUENCIES.join(", ")}`,
        )
    }
    if (entry.priority !== undefined) {
      if (typeof entry.priority === "number" && entry.priority >= 0 && entry.priority <= 1)
        url.priority = entry.priority
      else leave("priority", `priority ${JSON.stringify(entry.priority) ?? String(entry.priority)} is outside 0 to 1`)
    }
    const images = (Array.isArray(entry.images) ? entry.images : []).flatMap((image: unknown) => {
      const resolved = isObject(image) && isText(image.loc) ? web(image.loc) : undefined
      if (resolved === undefined) leave("images", "an image needs an http(s) loc")
      return resolved === undefined ? [] : [resolved]
    })
    if (images.length) url.images = images
    const videos = (Array.isArray(entry.videos) ? entry.videos : []).flatMap((video: unknown) => {
      if (!isObject(video) || !isText(video.thumbnail_loc) || !isText(video.title) || !isText(video.description)) {
        leave("videos", "a video needs thumbnail_loc, title and description")
        return []
      }
      if (!isText(video.content_loc) && !isText(video.player_loc)) {
        leave("videos", "a video needs content_loc or player_loc")
        return []
      }
      const thumbnail = web(video.thumbnail_loc)
      const content = isText(video.content_loc) ? web(video.content_loc) : undefined
      const player = isText(video.player_loc) ? web(video.player_loc) : undefined
      if (
        thumbnail === undefined ||
        (isText(video.content_loc) && content === undefined) ||
        (isText(video.player_loc) && player === undefined)
      ) {
        leave("videos", "a video URL is not an http(s) URL")
        return []
      }
      return [
        {
          thumbnail_loc: thumbnail,
          title: video.title,
          description: video.description,
          ...(content === undefined ? {} : { content_loc: content }),
          ...(player === undefined ? {} : { player_loc: player }),
          ...(typeof video.duration === "number" && Number.isFinite(video.duration)
            ? { duration: video.duration }
            : {}),
        },
      ]
    })
    if (videos.length) url.videos = videos
    const alternates = (Array.isArray(entry.alternates) ? entry.alternates : []).flatMap((alternate: unknown) => {
      const href =
        isObject(alternate) && isText(alternate.hreflang) && isText(alternate.href) ? web(alternate.href) : undefined
      if (href === undefined) leave("alternates", "an alternate needs hreflang and an http(s) href")
      return href === undefined ? [] : [{ hreflang: (alternate as { hreflang: string }).hreflang, href }]
    })
    if (alternates.length) url.alternates = alternates
    return [url]
  })
}
