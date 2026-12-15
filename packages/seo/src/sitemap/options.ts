import type { SitemapConfig } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6402 } from "../diagnostics/HAMUR_E6402.ts"
import { HAMUR_E6428 } from "../diagnostics/HAMUR_E6428.ts"
import { HAMUR_E6429 } from "../diagnostics/HAMUR_E6429.ts"
import { HAMUR_E6430 } from "../diagnostics/HAMUR_E6430.ts"
import { HAMUR_E6431 } from "../diagnostics/HAMUR_E6431.ts"

export const MAX_CHUNK_SIZE = 50_000

export interface ResolvedSitemap {
  sources: string[]
  exclude: string[]
  chunkSize: number
}

const KEYS = ["sources", "exclude", "chunkSize"]

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)

export function resolveSitemap(input: unknown): ResolvedSitemap | undefined {
  if (input === undefined || input === true) return { sources: [], exclude: [], chunkSize: MAX_CHUNK_SIZE }
  if (input === false) return undefined
  if (typeof input !== "object" || input === null || Array.isArray(input))
    throw new DiagnosticError(HAMUR_E6402, {
      subject: "seo.sitemap",
      expected: "a boolean or an object",
      shown: show(input),
    })
  for (const key of Object.keys(input))
    if (!KEYS.includes(key)) throw new DiagnosticError(HAMUR_E6429, { subject: `seo.sitemap.${key}` })
  const { sources = [], exclude = [], chunkSize = MAX_CHUNK_SIZE } = input as SitemapConfig
  if (!Array.isArray(sources))
    throw new DiagnosticError(HAMUR_E6402, {
      subject: "seo.sitemap.sources",
      expected: "an array of handler routes",
      shown: show(sources),
    })
  sources.forEach((source, index) => {
    if (typeof source !== "string" || !source.startsWith("/"))
      throw new DiagnosticError(HAMUR_E6428, {
        subject: `seo.sitemap.sources[${index}]`,
        value: show(source),
        expected: 'a path starting with "/"',
      })
    if (source === "/sitemap.xml" || /^\/sitemap-[^/]*\.xml$/.test(source))
      throw new DiagnosticError(HAMUR_E6430, { index, source: show(source) })
    if (/[:*]/.test(source))
      throw new DiagnosticError(HAMUR_E6428, {
        subject: `seo.sitemap.sources[${index}]`,
        value: show(source),
        expected: "the literal route of a handler, without params or wildcards",
      })
  })
  if (!Array.isArray(exclude))
    throw new DiagnosticError(HAMUR_E6402, {
      subject: "seo.sitemap.exclude",
      expected: "an array of route rule patterns",
      shown: show(exclude),
    })
  exclude.forEach((pattern, index) => {
    if (typeof pattern !== "string" || !pattern.startsWith("/"))
      throw new DiagnosticError(HAMUR_E6431, {
        subject: `seo.sitemap.exclude[${index}]`,
        expected: 'a route rule pattern starting with "/"',
      })
  })
  if (!Number.isInteger(chunkSize) || chunkSize < 1 || chunkSize > MAX_CHUNK_SIZE)
    throw new DiagnosticError(HAMUR_E6402, {
      subject: "seo.sitemap.chunkSize",
      expected: `an integer from 1 to ${MAX_CHUNK_SIZE}`,
      shown: show(chunkSize),
    })
  return { sources: [...sources], exclude: [...exclude], chunkSize }
}
