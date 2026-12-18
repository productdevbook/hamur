import { DiagnosticError, emitPublicAsset, type HamurContext } from "hamur/kit"
import { stringifyMarkdown } from "hamur/markdown"
import { rawPath } from "../runtime/raw-path.ts"
import { runQuery, type QueryClause, type QueryCondition } from "../runtime/query.ts"
import type {
  CollectionDefinition,
  ContentConfig,
  ContentEntry,
  ContentOptions,
  LlmsOptions,
  PageEntry,
} from "../types.ts"
import { publicIn } from "./access.ts"
import type { ContentIndex } from "./index.ts"
import { HAMUR_E5327 } from "../diagnostics/HAMUR_E5327.ts"
import { HAMUR_E5328 } from "../diagnostics/HAMUR_E5328.ts"
import { HAMUR_E5329 } from "../diagnostics/HAMUR_E5329.ts"
import { HAMUR_E5330 } from "../diagnostics/HAMUR_E5330.ts"
import { HAMUR_E5331 } from "../diagnostics/HAMUR_E5331.ts"
import { HAMUR_E5395 } from "../diagnostics/HAMUR_E5395.ts"
import { HAMUR_E5396 } from "../diagnostics/HAMUR_E5396.ts"
import { buildsRows, dbCollections, rowsOnly } from "./db.ts"

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

const shown = (value: unknown): string => JSON.stringify(value) ?? String(value)

export { rawPath }

/** `content.raw`, `false` by default; `"body"` serves the loader's body, `true` the file on disk. */
export function resolveRaw(value: unknown): boolean | "body" {
  if (value === undefined) return false
  if (typeof value !== "boolean" && value !== "body") throw new DiagnosticError(HAMUR_E5327, { value: shown(value) })
  return value
}

/** Checks `content.llms` against the collections and `site.url`. */
export function resolveLlms(
  value: unknown,
  config: ContentConfig,
  siteUrl: string | undefined,
): LlmsOptions | undefined {
  if (value === undefined || value === false) return undefined
  const llms = (at: string, shape: string) => new DiagnosticError(HAMUR_E5328, { at, shape })
  const shape = "{ title: string, description?: string, sections: Array<{ title, collection, where? }> }"
  if (!isRecord(value) || typeof value.title !== "string" || value.title === "") throw llms("content.llms", shape)
  if (value.description !== undefined && typeof value.description !== "string") throw llms("content.llms", shape)
  if (!Array.isArray(value.sections)) throw llms("content.llms", shape)
  if (siteUrl === undefined) throw new DiagnosticError(HAMUR_E5329, {})
  value.sections.forEach((section: unknown, index) => {
    const at = `content.llms.sections[${index}]`
    if (!isRecord(section) || typeof section.title !== "string" || typeof section.collection !== "string")
      throw llms(at, "{ title: string, collection: string, where? }")
    const collection = Object.hasOwn(config.collections, section.collection)
      ? config.collections[section.collection]
      : undefined
    if (!collection) throw new DiagnosticError(HAMUR_E5330, { at, collection: shown(section.collection) })
    if (collection.type !== "page")
      throw new DiagnosticError(HAMUR_E5331, { at, collection: shown(section.collection) })
    const where = section.where
    if (where !== undefined && !(isRecord(where) || (Array.isArray(where) && where.every(isRecord))))
      throw llms(`${at}.where`, "a condition { field, operator, value? } or an array of them")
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

/**
 * The Markdown of a page entry: its body written out for a row's entry or a file entry a row changed, else the loader's body
 * (`"body"`) or the file on disk, frontmatter included.
 */
export async function rawSource(
  entry: PageEntry,
  collection: CollectionDefinition,
  raw: boolean | "body",
  index: Pick<ContentIndex, "file" | "body" | "fromRow">,
): Promise<string | undefined> {
  if (rowsOnly(collection) || index.fromRow(entry.collection, entry.id)) return stringifyMarkdown(entry.body)
  if (raw === "body") return index.body(entry.collection, entry.id)
  const file = index.file(entry.collection, entry.id)
  return file === undefined ? undefined : Bun.file(file).text()
}

/** Writes `<path>.md`, `llms.txt` and `llms-full.txt` as public files, so every preset serves them and a static preset's output holds them. */
export function setupRaw(
  options: ContentOptions,
  config: ContentConfig,
  index: ContentIndex,
  hamur: HamurContext,
): void {
  const raw = resolveRaw(options.raw)
  const llms = resolveLlms(options.llms, config, hamur.options.site.url)
  if (!raw && !llms) return
  if (!buildsRows(hamur)) {
    const page = raw ? dbCollections(config).find(([, { type }]) => type === "page") : undefined
    if (page) throw new DiagnosticError(HAMUR_E5395, { name: page[0] })
    const section = llms?.sections.find(({ collection }) => config.collections[collection]!.store === "db")
    if (section) throw new DiagnosticError(HAMUR_E5396, { title: section.title, name: section.collection })
  }
  hamur.hooks.hook("build:before", async () => {
    const entries = await index.read()
    const text = (entry: PageEntry) => rawSource(entry, config.collections[entry.collection]!, raw, index)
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
