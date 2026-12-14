import type { SitemapConfig } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6402 } from "../diagnostics/HAMUR_E6402.ts"

export const MAX_CHUNK_SIZE = 50_000

export interface ResolvedSitemap {
  sources: string[]
  exclude: string[]
  chunkSize: number
}

const KEYS = ["sources", "exclude", "chunkSize"]

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E6402, { text: message })
}

export function resolveSitemap(input: unknown): ResolvedSitemap | undefined {
  if (input === undefined || input === true) return { sources: [], exclude: [], chunkSize: MAX_CHUNK_SIZE }
  if (input === false) return undefined
  if (typeof input !== "object" || input === null || Array.isArray(input))
    fail(`seo.sitemap must be a boolean or an object (got ${show(input)})`)
  for (const key of Object.keys(input)) if (!KEYS.includes(key)) fail(`seo.sitemap.${key} is not an option`)
  const { sources = [], exclude = [], chunkSize = MAX_CHUNK_SIZE } = input as SitemapConfig
  if (!Array.isArray(sources)) fail(`seo.sitemap.sources must be an array of handler routes (got ${show(sources)})`)
  sources.forEach((source, index) => {
    if (typeof source !== "string" || !source.startsWith("/"))
      fail(`seo.sitemap.sources[${index}] ${show(source)} must be a path starting with "/"`)
    if (source === "/sitemap.xml" || /^\/sitemap-[^/]*\.xml$/.test(source))
      fail(`seo.sitemap.sources[${index}] ${show(source)} is a route of the sitemap itself`)
    if (/[:*]/.test(source))
      fail(
        `seo.sitemap.sources[${index}] ${show(source)} must be the literal route of a handler, without params or wildcards`,
      )
  })
  if (!Array.isArray(exclude))
    fail(`seo.sitemap.exclude must be an array of route rule patterns (got ${show(exclude)})`)
  exclude.forEach((pattern, index) => {
    if (typeof pattern !== "string" || !pattern.startsWith("/"))
      fail(`seo.sitemap.exclude[${index}] must be a route rule pattern starting with "/"`)
  })
  if (!Number.isInteger(chunkSize) || chunkSize < 1 || chunkSize > MAX_CHUNK_SIZE)
    fail(`seo.sitemap.chunkSize must be an integer from 1 to ${MAX_CHUNK_SIZE} (got ${show(chunkSize)})`)
  return { sources: [...sources], exclude: [...exclude], chunkSize }
}
