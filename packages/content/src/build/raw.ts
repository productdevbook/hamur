import { DiagnosticError, emitPublicAsset, type HamurContext } from "hamur/kit"
import { rawPath } from "../runtime/raw-path.ts"
import { runQuery, type QueryClause, type QueryCondition } from "../runtime/query.ts"
import type { ContentConfig, ContentEntry, ContentOptions, LlmsOptions, PageEntry } from "../types.ts"
import { publicIn } from "./access.ts"
import type { ContentIndex } from "./index.ts"

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

const shown = (value: unknown): string => JSON.stringify(value) ?? String(value)

export { rawPath }

/** `content.raw`, `false` by default; `"body"` serves the loader's body, `true` the file on disk. */
export function resolveRaw(value: unknown): boolean | "body" {
  if (value === undefined) return false
  if (typeof value !== "boolean" && value !== "body")
    throw new DiagnosticError("HAMUR_E5327", `content.raw must be a boolean or "body" (got ${shown(value)})`)
  return value
}

/** Checks `content.llms` against the collections and `site.url`. */
export function resolveLlms(
  value: unknown,
  config: ContentConfig,
  siteUrl: string | undefined,
): LlmsOptions | undefined {
  if (value === undefined || value === false) return undefined
  const shape =
    "content.llms must be { title: string, description?: string, sections: Array<{ title, collection, where? }> }"
  if (!isRecord(value) || typeof value.title !== "string" || value.title === "")
    throw new DiagnosticError("HAMUR_E5328", shape)
  if (value.description !== undefined && typeof value.description !== "string")
    throw new DiagnosticError("HAMUR_E5328", shape)
  if (!Array.isArray(value.sections)) throw new DiagnosticError("HAMUR_E5328", shape)
  if (siteUrl === undefined)
    throw new DiagnosticError("HAMUR_E5329", "content.llms needs site.url for absolute page URLs")
  value.sections.forEach((section: unknown, index) => {
    const at = `content.llms.sections[${index}]`
    if (!isRecord(section) || typeof section.title !== "string" || typeof section.collection !== "string")
      throw new DiagnosticError("HAMUR_E5328", `${at} must be { title: string, collection: string, where? }`)
    const collection = Object.hasOwn(config.collections, section.collection)
      ? config.collections[section.collection]
      : undefined
    if (!collection)
      throw new DiagnosticError(
        "HAMUR_E5330",
        `${at}.collection ${shown(section.collection)} is not a collection of content.config.ts`,
      )
    if (collection.type !== "page")
      throw new DiagnosticError("HAMUR_E5331", `${at}.collection ${shown(section.collection)} is not a page collection`)
    const where = section.where
    if (where !== undefined && !(isRecord(where) || (Array.isArray(where) && where.every(isRecord))))
      throw new DiagnosticError(
        "HAMUR_E5328",
        `${at}.where must be a condition { field, operator, value? } or an array of them`,
      )
  })
  return value as unknown as LlmsOptions
}

const clausesOf = (where: QueryCondition | QueryCondition[] | undefined): QueryClause[] =>
  where === undefined
    ? []
    : (Array.isArray(where) ? where : [where]).map((condition) => ({ join: "AND", ...condition }))

export interface LlmsSection {
  title: string
  entries: PageEntry[]
}

/** Each section's page entries, in the collection's order, which `where` narrows. */
export function llmsSections(
  llms: LlmsOptions,
  config: ContentConfig,
  index: Record<string, ContentEntry[]>,
): LlmsSection[] {
  return llms.sections.map((section) => {
    const where = clausesOf(section.where)
    const found = runQuery(
      section.collection,
      config.collections[section.collection]!,
      index[section.collection] ?? [],
      where.length ? { where } : {},
    )
    return { title: section.title, entries: found as PageEntry[] }
  })
}

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim()

const linkText = (text: string): string => oneLine(text).replace(/[[\]]/g, "\\$&")

/** An absolute URL of a page: `site.url`, `app.baseURL` and the entry's path. */
export const pageUrl = (origin: string, baseURL: string, path: string): string =>
  `${origin}${baseURL.replace(/\/$/, "")}${path}`

/** The llmstxt.org file. */
export function llmsText(llms: LlmsOptions, sections: readonly LlmsSection[], origin: string, baseURL: string): string {
  const lines = [`# ${oneLine(llms.title)}`, ""]
  if (llms.description) lines.push(`> ${oneLine(llms.description)}`, "")
  for (const section of sections) {
    lines.push(`## ${oneLine(section.title)}`, "")
    for (const entry of section.entries) {
      const description = entry.description ? `: ${oneLine(entry.description)}` : ""
      lines.push(`- [${linkText(entry.title ?? entry.path)}](${pageUrl(origin, baseURL, entry.path)})${description}`)
    }
    lines.push("")
  }
  return `${lines.join("\n").trimEnd()}\n`
}

/** Every listed page's source joined by a rule. */
export const llmsFullText = (sources: readonly string[]): string => `${sources.join("\n\n---\n\n")}\n`

/** Writes `<path>.md`, `llms.txt` and `llms-full.txt` as public files, so every preset serves them and the static preset's output holds them. */
export function setupRaw(
  options: ContentOptions,
  config: ContentConfig,
  index: ContentIndex,
  hamur: HamurContext,
): void {
  const raw = resolveRaw(options.raw)
  const llms = resolveLlms(options.llms, config, hamur.options.site.url)
  if (!raw && !llms) return
  hamur.hooks.hook("build:before", async () => {
    const entries = await index.read()
    const text = async (entry: PageEntry): Promise<string | undefined> => {
      if (raw === "body") return index.body(entry.collection, entry.id)
      const file = index.file(entry.collection, entry.id)
      return file === undefined ? undefined : Bun.file(file).text()
    }
    const isPublic = publicIn(hamur)
    if (raw) {
      for (const [name, collection] of Object.entries(config.collections)) {
        if (collection.type !== "page") continue
        for (const entry of (entries[name] ?? []) as PageEntry[]) {
          if (!isPublic(entry, rawPath(entry.path))) continue
          const source = await text(entry)
          if (source !== undefined) emitPublicAsset(rawPath(entry.path), source)
        }
      }
    }
    if (llms) {
      const sections = llmsSections(llms, config, entries)
      const listed = sections.map(({ title, entries }) => ({
        title,
        entries: entries.filter((entry) => isPublic(entry, "/llms.txt")),
      }))
      emitPublicAsset("/llms.txt", llmsText(llms, listed, hamur.options.site.url!, hamur.options.app.baseURL))
      const seen = new Set<string>()
      const sources: string[] = []
      for (const entry of sections.flatMap((section) => section.entries)) {
        const key = `${entry.collection}\0${entry.id}`
        if (seen.has(key) || !isPublic(entry, "/llms-full.txt")) continue
        seen.add(key)
        const source = await text(entry)
        if (source !== undefined) sources.push(source.trimEnd())
      }
      emitPublicAsset("/llms-full.txt", llmsFullText(sources))
    }
  })
}
