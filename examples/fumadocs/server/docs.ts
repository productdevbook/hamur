import { createFromSource } from "fumadocs-core/search/server"
import { createError, defineHandler } from "hamur/server"
import { source } from "#app/lib/source.ts"

export const getPage = defineHandler({
  method: "GET",
  async handler({ slug }: { slug: string[] }) {
    const page = source.getPage(slug)
    if (!page) throw createError({ status: 404 })

    return {
      path: page.path,
      pageTree: await source.serializePageTree(source.getPageTree()),
    }
  },
})

const search = createFromSource(source)

export const searchDocs = defineHandler({
  route: "/api/search",
  method: "GET",
  raw: true,
  handler: (_, { event }) => search.GET(event.request),
})
