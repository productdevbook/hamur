import type { PageEntry } from "@hamur/content"
import { queryCollection, searchCollection } from "@hamur/content/server"
import { createError, defineHandler, readAsset, useSiteConfig } from "hamur/server"
import { BUG_FIELDS, formatBugReport, MAX_TEXT, MAX_TITLE, type BugReport } from "../lib/bug-report.ts"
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

const bugInput = schema<BugReport>(
  {
    type: "object",
    properties: {
      title: { type: "string", minLength: 1, maxLength: MAX_TITLE, description: "What is wrong, in one line" },
      adapter: {
        type: "string",
        minLength: 1,
        description: 'The UI library and the adapter\'s version: "react 0.0.2"',
      },
      preset: { type: "string", minLength: 1, description: 'Such as "bun" or "cloudflare"' },
      runtime: { type: "string", minLength: 1, description: "The output of `bun --version` or `node --version`" },
      info: {
        type: "string",
        minLength: 1,
        description: "The output of `hamur info` in the reproduction app, without the lines that hold a path",
      },
      reproduction: {
        type: "string",
        minLength: 1,
        description:
          "The files of a new, minimal app, the steps, what you expected and what happened; nothing of the user's project",
      },
    },
    required: ["title", ...Object.keys(BUG_FIELDS)],
  },
  (value) => {
    const given = (value ?? {}) as Record<string, unknown>
    const issues = ["title", ...Object.keys(BUG_FIELDS)]
      .filter((name) => typeof given[name] !== "string" || given[name].trim() === "")
      .map((name) => ({ message: "Expected a text that is not empty", path: [name] }))
    if (issues.length) return { issues }
    const report = given as BugReport
    if (report.title.length > MAX_TITLE)
      return { issues: [{ message: `Expected at most ${MAX_TITLE} characters`, path: ["title"] }] }
    const { length } = formatBugReport(report).text
    return length > MAX_TEXT
      ? { issues: [{ message: `The report has ${length} characters and GitHub takes ${MAX_TEXT}; make it smaller` }] }
      : { value: report }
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

const SHARE_URL = "https://play.hamur.dev/api/share"
const SHARE_TIMEOUT = 10_000

type ShareInput = Record<string, unknown>

// The playground answers for every rule of the body, so its error texts are the only ones.
const shareInput = schema<ShareInput>(
  {
    type: "object",
    properties: {
      framework: {
        type: "string",
        description:
          "The starter app the files change: html (the default), react, preact, vue, svelte, solid or angular",
      },
      files: {
        type: "object",
        additionalProperties: { type: ["string", "null"] },
        description:
          "Each path added to the starter app or changed, with its whole text; null deletes a file of the starter app",
      },
      open: { type: "array", items: { type: "string" }, description: "The paths to open in tabs, the first shown" },
      preview: { type: "string", description: 'The path the preview shows, starting with "/"' },
    },
    required: ["files"],
  },
  (value) => ({ value: (value ?? {}) as ShareInput }),
)

// A HamurError of 500 and above reaches the agent as "Internal error", so a failed upstream call is a 424.
const upstreamError = (what: string) => createError({ status: 424, message: `play.hamur.dev/api/share ${what}` })

function jsonOf(text: string): { url?: unknown; error?: unknown } {
  try {
    return (JSON.parse(text) ?? {}) as { url?: unknown; error?: unknown }
  } catch {
    return {}
  }
}

export const createReproduction = defineHandler({
  method: "GET",
  meta: {
    summary: "Make a playground link",
    description:
      "Turns the files of a reproduction into a link that opens them running in the Hamur playground, https://play.hamur.dev. The files are sent there and are readable by everyone with the link: put nothing of the user's project in them",
  },
  input: shareInput,
  async handler(input) {
    let status: number
    let text: string
    try {
      const response = await fetch(SHARE_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(SHARE_TIMEOUT),
      })
      status = response.status
      text = await response.text()
    } catch {
      throw upstreamError(`did not answer within ${SHARE_TIMEOUT / 1000} s`)
    }
    const { url, error } = jsonOf(text)
    if (status === 200 && typeof url === "string") return { url }
    if (status === 400 && typeof error === "string") throw createError({ status: 400, message: error })
    throw upstreamError(`answered ${status}`)
  },
})

export const formatBug = defineHandler({
  method: "GET",
  meta: {
    summary: "Format a bug report",
    description:
      "Formats a report of a Hamur bug: returns the text and a link that opens the GitHub issue form filled in. It sends and stores nothing. The report becomes public: put nothing of the user's project in it, and call this after the user said yes to the exact text",
  },
  input: bugInput,
  handler: (report) => formatBugReport(report),
})
