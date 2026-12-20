import { existsSync } from "node:fs"
import { join } from "node:path"
import { addTemplate, DiagnosticError, emitPublicAsset, hasModule, useLogger, type HamurContext } from "hamur/kit"
import { stringifyMarkdown } from "hamur/markdown"
import { withoutHeadingLinks } from "hamur/markdown/internal"
import { isOpen } from "../runtime/grant.ts"
import { rawPath } from "../runtime/raw-path.ts"
import { leftOut } from "./left-out.ts"
import { llmsFullText, llmsText, pageUrl } from "../runtime/llms.ts"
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
import { buildsRows, rowsOnly } from "./db.ts"

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

const shown = (value: unknown): string => JSON.stringify(value) ?? String(value)

export { llmsFullText, llmsText, pageUrl, rawPath }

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

/** A section of `content.llms` with the page entries the build read for it. */
export interface BuiltLlmsSection {
  title: string
  entries: PageEntry[]
}

/** Each section's page entries, in the collection's order, which `where` narrows; none of a collection that not everyone reads. */
export function llmsSections(
  llms: LlmsOptions,
  config: ContentConfig,
  index: Record<string, ContentEntry[]>,
): BuiltLlmsSection[] {
  return llms.sections.map((section) => {
    if (!isOpen(config.collections[section.collection]!)) return { title: section.title, entries: [] }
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

/**
 * The Markdown of a page entry: its body written out for a row's entry or a file entry a row changed, else the loader's body
 * (`"body"`) or the file on disk, frontmatter included. A `u` or `math` of a body written out, which Markdown has no syntax for, is its text.
 */
export async function rawSource(
  entry: PageEntry,
  collection: CollectionDefinition,
  raw: boolean | "body",
  index: Pick<ContentIndex, "file" | "body" | "fromRow">,
): Promise<string | undefined> {
  if (rowsOnly(collection) || index.fromRow(entry.collection, entry.id))
    return stringifyMarkdown(withoutHeadingLinks(entry.body), { unwritten: "text" })
  if (raw === "body") return index.body(entry.collection, entry.id)
  const file = index.file(entry.collection, entry.id)
  return file === undefined ? undefined : Bun.file(file).text()
}

/** The server module `#hamur/content/llms`: `content.raw`, and `content.llms` when `@hamur/cms` answers its files. */
export function llmsModule(
  raw: boolean | "body",
  llms: LlmsOptions | undefined,
  sections: ReadonlyArray<{ title: string; collection: string; where?: unknown; entries?: unknown[] }>,
): string {
  return [
    `export const raw = ${JSON.stringify(raw)};`,
    `export const title = ${JSON.stringify(llms?.title)};`,
    `export const description = ${JSON.stringify(llms?.description)};`,
    `export const sections = ${JSON.stringify(sections)};`,
    "",
  ].join("\n")
}

/** Emits a path `@hamur/cms` answers where `public/` holds a file for it, so the build fails with the collision it has beside the written files. */
function claimLlms({ options }: HamurContext): void {
  for (const file of ["llms.txt", "llms-full.txt"])
    if ([options, ...options.layers].some(({ publicDir }) => existsSync(join(publicDir, file))))
      emitPublicAsset(`/${file}`, "")
}

/**
 * Writes `<path>.md`, `llms.txt` and `llms-full.txt` as public files, so every preset serves them and a static preset's output holds
 * them. On a server preset a collection with `store: "db"` gets no file: `@hamur/cms` answers its `<path>.md`, and
 * `llms.txt` and `llms-full.txt` too, whose sections of a site's own collections no build knows, from `#hamur/content/llms` and `#hamur/content/llms-full`.
 */
export function setupRaw(
  options: ContentOptions,
  config: ContentConfig,
  index: ContentIndex,
  hamur: HamurContext,
): void {
  const raw = resolveRaw(options.raw)
  const llms = resolveLlms(options.llms, config, hamur.options.site.url)
  const atRunTime = (name: string) => !buildsRows(hamur) && config.collections[name]!.store === "db"
  const served =
    llms !== undefined &&
    !buildsRows(hamur) &&
    (hasModule("@hamur/cms") || llms.sections.some(({ collection }) => atRunTime(collection)))
  const isWritten = (entry: PageEntry) =>
    rowsOnly(config.collections[entry.collection]!) || index.fromRow(entry.collection, entry.id)
  /** The source of `entry` for `output`; a row whose body cannot be written is left out of it with one warning. */
  const text = async (entry: PageEntry, output: string) => {
    try {
      return await rawSource(entry, config.collections[entry.collection]!, raw, index)
    } catch (error) {
      if (!isWritten(entry)) throw error
      useLogger("content").warn(leftOut(entry, output, error))
      return undefined
    }
  }
  const built = async () => {
    const entries = await index.read()
    return llms!.sections.map((section) =>
      atRunTime(section.collection)
        ? { ...section, entries: undefined }
        : { ...section, entries: llmsSections({ ...llms!, sections: [section] }, config, entries)[0]!.entries },
    )
  }
  addTemplate({
    filename: "content/llms",
    server: true,
    getContents: async () => {
      if (!served) return llmsModule(raw, undefined, [])
      const isPublic = publicIn(hamur)
      const sections = (await built()).map(({ title, collection, where, entries }) => ({
        title,
        collection,
        ...(where === undefined ? {} : { where }),
        ...(entries === undefined
          ? {}
          : {
              entries: entries
                .filter((entry) => isPublic(entry, "/llms.txt"))
                .map(({ collection, id, path, title, description }) => ({
                  collection,
                  id,
                  path,
                  ...(title === undefined ? {} : { title }),
                  ...(description === undefined ? {} : { description }),
                })),
            }),
      }))
      return llmsModule(raw, llms, sections)
    },
  })
  addTemplate({
    filename: "content/llms-full",
    server: true,
    getContents: async () => {
      const isPublic = publicIn(hamur)
      const sources: Record<string, string> = {}
      if (served)
        for (const { entries } of await built())
          for (const entry of entries ?? []) {
            const key = `${entry.collection}\0${entry.id}`
            if (key in sources || !isPublic(entry, "/llms-full.txt")) continue
            const source = await text(entry, "/llms-full.txt")
            if (source !== undefined) sources[key] = source.trimEnd()
          }
      return `export default ${JSON.stringify(sources)};\n`
    },
  })
  if (!raw && !llms) return
  hamur.hooks.hook("build:before", async () => {
    if (served) claimLlms(hamur)
    const entries = await index.read()
    const isPublic = publicIn(hamur)
    if (raw) {
      for (const [name, collection] of Object.entries(config.collections)) {
        if (collection.type !== "page" || atRunTime(name) || !isOpen(collection)) continue
        for (const entry of (entries[name] ?? []) as PageEntry[]) {
          if (!isPublic(entry, rawPath(entry.path))) continue
          const source = await text(entry, rawPath(entry.path))
          if (source !== undefined) emitPublicAsset(rawPath(entry.path), source)
        }
      }
    }
    if (llms && !served) {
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
        const source = await text(entry, "/llms-full.txt")
        if (source !== undefined) sources.push(source.trimEnd())
      }
      emitPublicAsset("/llms-full.txt", llmsFullText(sources))
    }
  })
}
