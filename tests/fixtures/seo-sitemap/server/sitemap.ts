import type { SitemapEntry } from "@hamur/seo"
import { createError, defineHandler } from "hamur/server"

export const postEntries = defineHandler({
  route: "/_sitemap/posts",
  method: "GET",
  handler(): SitemapEntry[] {
    return [
      { loc: "/blog/a", lastmod: "2026-01-02", changefreq: "weekly", priority: 0.8, images: [{ loc: "/img/a.png" }] },
      { loc: "/blog/b?x=1&y=2" },
      {
        loc: "https://example.com/blog/c",
        priority: 2,
        videos: [
          { thumbnail_loc: "/thumb.png", title: "Tour", description: "A tour", content_loc: "/tour.mp4", duration: 90 },
          { thumbnail_loc: "/thumb.png", title: "No source", description: "Neither content nor player" },
        ],
        alternates: [{ hreflang: "fr-FR", href: "/fr/blog/c" }],
      },
    ]
  },
})

export const brokenEntries = defineHandler({
  route: "/_sitemap/broken",
  method: "GET",
  handler(): SitemapEntry[] {
    throw createError({ status: 503 })
  },
})

export const wrongEntries = defineHandler({
  route: "/_sitemap/wrong",
  method: "GET",
  handler() {
    return { not: "an array" }
  },
})

let counted = 0

export const counterEntries = defineHandler({
  route: "/_sitemap/counter",
  method: "GET",
  handler(): SitemapEntry[] {
    counted++
    return Array.from({ length: counted === 1 ? 1 : 8 }, (_, index) => ({ loc: `/counted/${index + 1}` }))
  },
})

const pagedCalls: string[] = []

export const pagedEntries = defineHandler({
  route: "/_sitemap/paged",
  method: "GET",
  handler(_, { event }) {
    const query = new URL(event.request.url).searchParams
    const offset = Number(query.get("offset") ?? 0)
    const limit = Number(query.get("limit") ?? 120_000)
    pagedCalls.push(`${offset}:${limit}`)
    const entries = Array.from({ length: Math.max(0, Math.min(limit, 120_000 - offset)) }, (_, index) => ({
      loc: `/book/${offset + index + 1}`,
    }))
    return { total: 120_000, entries }
  },
})

export const pagedCallLog = defineHandler({
  route: "/_sitemap/paged-calls",
  method: "GET",
  handler() {
    return pagedCalls.splice(0)
  },
})
