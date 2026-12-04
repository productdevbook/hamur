import type { PageEntry } from "@hamur/content"
import { queryCollection, searchCollection } from "@hamur/content/server"
import { createError, defineHandler, readAsset, useSiteConfig } from "hamur/server"
import { schema } from "./mcp-schema.ts"

const DEFAULT_LIMIT = 8
const MAX_LIMIT = 20
const API_PREFIX = "/api-reference/"

const pageOf = (path: string): string => {
  const bare = path.replace(/\.md$/, "").replace(/\/+$/, "")
  return bare.startsWith("/") ? bare : `/${bare}`
}

const rawPath = (path: string): string => (path === "/" ? "/index.md" : `${path}.md`)

const searchInput = schema<{ query: string; limit: number }>(
  {
    type: "object",
    properties: {
      query: { type: "string", description: "Words to look for, such as a function, a config key or a topic" },
      limit: {
        type: "integer",
        minimum: 1,
        maximum: MAX_LIMIT,
        description: `The most results; default ${DEFAULT_LIMIT}`,
      },
    },
    required: ["query"],
  },
  (value) => {
    const { query, limit = DEFAULT_LIMIT } = (value ?? {}) as { query?: unknown; limit?: unknown }
    if (typeof query !== "string") return { issues: [{ message: "Expected a string", path: ["query"] }] }
    if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT)
      return { issues: [{ message: `Expected an integer from 1 to ${MAX_LIMIT}`, path: ["limit"] }] }
    return { value: { query, limit } }
  },
)

const pageInput = schema<{ path: string }>(
  {
    type: "object",
    properties: { path: { type: "string", description: 'The page path, such as "/routing"' } },
    required: ["path"],
  },
  (value) => {
    const { path } = (value ?? {}) as { path?: unknown }
    return typeof path === "string"
      ? { value: { path } }
      : { issues: [{ message: "Expected a string", path: ["path"] }] }
  },
)

const apiInput = schema<{ symbol?: string }>(
  {
    type: "object",
    properties: {
      symbol: { type: "string", description: 'An API name, such as "useHead"; leave out for every symbol' },
    },
  },
  (value) => {
    const { symbol } = (value ?? {}) as { symbol?: unknown }
    if (symbol !== undefined && typeof symbol !== "string")
      return { issues: [{ message: "Expected a string", path: ["symbol"] }] }
    return { value: symbol === undefined ? {} : { symbol } }
  },
)

export const searchDocs = defineHandler({
  method: "GET",
  meta: {
    summary: "Search the docs",
    description:
      "Searches the Hamur docs and returns the best matching sections, best first, each with its page path and URL",
  },
  input: searchInput,
  async handler({ query, limit }, { event }) {
    const origin = useSiteConfig(event).url ?? event.url.origin
    const hits = await searchCollection(event, "docs", query, { limit })
    return hits.map(({ id, title, titles, score }) => ({
      path: id.split("#")[0]!,
      title,
      titles,
      url: `${origin}${id}`,
      score,
    }))
  },
})

export const getPage = defineHandler({
  method: "GET",
  meta: {
    summary: "Get a docs page",
    description: "Returns one docs page as Markdown, with its code samples included",
  },
  input: pageInput,
  async handler({ path: given }, { event }) {
    const path = pageOf(given)
    const page = await queryCollection<PageEntry>(event, "docs").path(path).select("path", "title").first()
    const response = page ? await readAsset(rawPath(path)) : undefined
    if (!page || !response?.ok)
      throw createError({ status: 404, message: `No docs page "${path}"; call search_docs to find the path` })
    return { path, title: page.title ?? path, markdown: await response.text() }
  },
})

export const listApi = defineHandler({
  method: "GET",
  meta: {
    summary: "List API symbols",
    description:
      "Lists the symbols the API reference documents, each with the page and the anchor that explain it; give a symbol to find one",
  },
  input: apiInput,
  async handler({ symbol }, { event }) {
    const origin = useSiteConfig(event).url ?? event.url.origin
    const pages = await queryCollection<PageEntry>(event, "docs")
      .where("path", "LIKE", `${API_PREFIX}%`)
      .select("path", "headings")
      .all()
    const wanted = symbol?.toLowerCase()
    return pages.flatMap((page) =>
      page.headings
        .filter((heading) => heading.depth === 2 || heading.depth === 3)
        .flatMap((heading) =>
          heading.text
            .replaceAll("`", "")
            .split(",")
            .map((name) => name.trim())
            .filter((name) => name !== "" && (wanted === undefined || name.toLowerCase() === wanted))
            .map((name) => ({
              symbol: name,
              path: page.path,
              anchor: heading.id,
              url: `${origin}${page.path}#${heading.id}`,
            })),
        ),
    )
  },
})
