import type { SitemapPage } from "@hamur/seo"
import { defineHandler } from "hamur/server"

interface Book {
  id: number
  updatedAt: string
}

async function countBooks(): Promise<number> {
  return 1_054_553
}

async function listBooks(offset: number, limit: number): Promise<Book[]> {
  return limit === 0 ? [] : [{ id: offset + 1, updatedAt: "2026-03-07" }]
}

export const bookEntries = defineHandler({
  route: "/_sitemap/books",
  method: "GET",
  async handler(_, { event }) {
    const query = new URL(event.request.url).searchParams
    const offset = Number(query.get("offset"))
    const limit = Number(query.get("limit"))
    const books = await listBooks(offset, limit)
    return {
      total: await countBooks(),
      entries: books.map((book) => ({ loc: `/book/${book.id}`, lastmod: book.updatedAt })),
    } satisfies SitemapPage
  },
})
