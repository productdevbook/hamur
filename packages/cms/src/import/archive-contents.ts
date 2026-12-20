import { currentSchema } from "../server/json-schema.ts"
import { FILE_HASH } from "../server/mixed.ts"
import { urlPath } from "../server/paths.ts"
import { ARCHIVE } from "../server/site-tables.ts"
import { reasonOf } from "./download.ts"
import { isRecord } from "./fields.ts"
import { Tally } from "./tally.ts"
import type { ArchiveFile } from "./untar.ts"

type Row = Record<string, unknown>

export interface ArchivedCollection {
  name: string
  type: string
  singleton: boolean
  schema: unknown
  read: string
}

export interface ArchivedFile {
  id: string
  name: string
  folder: string
  type: string
  alt: string
  focal: { x: number; y: number } | undefined
}

export interface ArchivedRedirect {
  from: string
  /** Where it leads: a target, or the path of an entry, `undefined` for one that visitors do not read. */
  to: string | undefined
  /** The entry it leads to, when its locale may say where its page is. */
  entry?: { collection: string; id: string }
  /** The collection of the entry a slug change left it for. */
  collection?: string
  status: number
}

/** What the first reading of an archive keeps, which says all that will be written but for the entries and the files themselves. */
export interface ArchiveContents {
  settings: Row
  collections: ArchivedCollection[]
  /** Who reads each collection of the old app's `content.config.ts`; `undefined` in an archive that does not say. */
  read: ReadonlyMap<string, string> | undefined
  media: ReadonlyMap<string, ArchivedFile>
  trashedMedia: number
  menus: Array<{ name: string; items: unknown }>
  redirects: ArchivedRedirect[]
  /** How many entries of each collection there are to import. */
  entries: ReadonlyMap<string, number>
  hasTranslations: boolean
  /** Translations whose source says something new since they were last saved. */
  outdated: Tally
  /** The rows of entries that are files of the app. */
  edits: number
  reviews: number
  /** Publish dates of entries that are drafts or archived. */
  dates: number
  /** How many rows each table has. */
  rows: ReadonlyMap<string, number>
}

export const ENTRIES_FILE = "tables/cms_entries.jsonl"
/** The longest row, in characters: an entry holds at most 1.9 MB, which JSON may write as six times as many. */
const ROW_MAX = 16_777_216
/** The characters of all that is kept while the archive is read. */
const KEPT_MAX = 268_435_456

const isSet = (value: unknown) => value === true || Number(value ?? 0) !== 0

/** The rows of a table, each with its place for a message. */
export async function* rowsOf(
  { name, body }: ArchiveFile,
  fail: (problem: string) => Error,
): AsyncGenerator<{ row: Row; at: string }, void> {
  const decoder = new TextDecoder("utf-8", { fatal: true })
  let line = 0
  const rowOf = (text: string) => {
    const at = `${name} line ${++line}`
    let row: unknown
    try {
      row = JSON.parse(text)
    } catch (error) {
      throw fail(`is damaged: ${at} is no JSON: ${reasonOf(error)}`)
    }
    if (!isRecord(row)) throw fail(`is damaged: ${at} is no row`)
    return { row, at }
  }
  let held = ""
  const text = (chunk?: Uint8Array): string => {
    try {
      return chunk ? decoder.decode(chunk, { stream: true }) : decoder.decode()
    } catch {
      throw fail(`is damaged: ${name} is no UTF-8 text`)
    }
  }
  for await (const chunk of body) {
    const lines = text(chunk).split("\n")
    lines[0] = held + lines[0]!
    held = lines.pop()!
    for (const one of lines) if (one !== "") yield rowOf(one)
    if (held.length > ROW_MAX) throw fail(`is damaged: ${name} line ${line + 1} is too long for a row`)
  }
  held += text()
  if (held !== "") yield rowOf(held)
}

/** The text in the column `key` of a row. */
export function textIn(row: Row, key: string, at: string, fail: (problem: string) => Error): string {
  const value = row[key]
  if (typeof value !== "string") throw fail(`is damaged: ${at} has no text in ${key}`)
  return value
}
/** As `textIn`, with `null` for a column that is empty. */
export const optionalTextIn = (row: Row, key: string, at: string, fail: (problem: string) => Error): string | null =>
  row[key] === null || row[key] === undefined ? null : textIn(row, key, at, fail)

/** Whether a row is an edit of an entry that is a file of the app, or the mark that the file is deleted. */
export const isFileEdit = ({ data, hidden }: Row): boolean =>
  isSet(hidden) || (isRecord(data) && Object.hasOwn(data, FILE_HASH))

/** Whether visitors read the entry of a row at its path, now or when its time comes. */
export const isLiveRow = ({ status, trashed_at, unpublish_at }: Row, now: Date): boolean =>
  (trashed_at === null || trashed_at === undefined) &&
  (status === "published" || status === "scheduled") &&
  !(typeof unpublish_at === "string" && new Date(unpublish_at) <= now)

/** Refuses an archive of a later format; resolves to what it says of who reads the collections of the app. */
async function formatOf(
  { size, body }: ArchiveFile,
  fail: (problem: string) => Error,
): Promise<ReadonlyMap<string, string> | undefined> {
  if (size > 1_048_576) throw fail(`is damaged: ${ARCHIVE.file} is too long`)
  const parts: Uint8Array<ArrayBuffer>[] = []
  for await (const part of body) parts.push(part.slice())
  let format: unknown
  let read: unknown
  try {
    ;({ format, read } = JSON.parse(await new Blob(parts).text()) as { format?: unknown; read?: unknown })
  } catch {}
  if (!Number.isInteger(format) || Number(format) < 1) throw fail(`is damaged: ${ARCHIVE.file} names no format`)
  if (Number(format) > ARCHIVE.format)
    throw fail(
      `was made by a later version of @hamur/cms (format ${format}, this one reads ${ARCHIVE.format}); update it and run the import again`,
    )
  if (read === undefined) return undefined
  if (!isRecord(read) || Object.values(read).some((by) => typeof by !== "string"))
    throw fail(`is damaged: ${ARCHIVE.file} does not say who reads each collection`)
  return new Map(Object.entries(read) as Array<[string, string]>)
}

/** Reads an archive whole, so one that is damaged is refused before anything is written. */
export async function contentsOf(
  files: AsyncIterable<ArchiveFile>,
  now: Date,
  fail: (problem: string) => Error,
): Promise<ArchiveContents> {
  const text = (row: Row, key: string, at: string) => textIn(row, key, at, fail)
  let settings: Row = {}
  const collections: ArchivedCollection[] = []
  let read: ArchiveContents["read"]
  const media = new Map<string, ArchivedFile>()
  const menus: ArchiveContents["menus"] = []
  const manual: ArchivedRedirect[] = []
  const slugs: Array<{ from: string; collection: string; entry: string }> = []
  const paths = new Map<string, { path: string; entry?: { collection: string; id: string } }>()
  /** When the content of each entry out of the trash changed, by its collection and id. */
  const changed = new Map<string, string>()
  const translations: Array<{ named: string; source: string }> = []
  const outdated = new Tally()
  const entries = new Map<string, number>()
  const rows = new Map<string, number>()
  const seen = new Set<string>()
  let [trashedMedia, edits, reviews, dates, kept] = [0, 0, 0, 0, 0]
  let hasTranslations = false
  const keep = (value: unknown) => {
    try {
      kept += JSON.stringify(value).length
    } catch {
      throw fail("is damaged: a value in it nests too deep")
    }
    if (kept > KEPT_MAX) throw fail("holds more collections, files, menus and redirects than an import keeps")
  }

  const readers: Record<string, (row: Row, at: string) => void> = {
    cms_tenants(row) {
      if (isRecord(row.settings)) keep((settings = row.settings))
    },
    cms_collections(row, at) {
      const { schema, singleton } = row
      const collection = {
        name: text(row, "name", at),
        type: text(row, "type", at),
        singleton: isSet(singleton),
        schema,
        read: optionalTextIn(row, "read_by", at, fail) ?? "everyone",
      }
      keep(collection)
      if (isRecord(schema)) collection.schema = currentSchema(schema)
      collections.push(collection)
    },
    cms_entries(row, at) {
      const collection = text(row, "collection", at)
      const id = text(row, "id", at)
      const path = optionalTextIn(row, "path", at, fail)
      if (isFileEdit(row)) return void edits++
      if (!isRecord(row.data)) throw fail(`is damaged: ${at} has no data`)
      for (const key of ["locale", "translation_of"]) optionalTextIn(row, key, at, fail)
      if (!entries.has(collection)) keep(collection)
      entries.set(collection, (entries.get(collection) ?? 0) + 1)
      if (typeof row.review === "string") reviews++
      if (typeof row.published_at === "string" && !isLiveRow(row, now)) dates++
      const named = `${collection}/${id}`
      if (typeof row.content_at === "string" && (row.trashed_at ?? null) === null) {
        keep([named, row.content_at])
        changed.set(named, row.content_at)
      }
      if (typeof row.translation_of === "string") {
        hasTranslations = true
        const translation = { named, source: `${collection}/${row.translation_of}` }
        keep(translation)
        translations.push(translation)
      }
      if (path === null || !isLiveRow(row, now)) return
      keep([collection, id, path])
      paths.set(named, { path, ...(row.locale ? { entry: { collection, id } } : {}) })
    },
    cms_media(row, at) {
      if (row.status !== "ready") return
      if (row.trashed_at !== null && row.trashed_at !== undefined) return void trashedMedia++
      const [x, y] = [row.focal_x, row.focal_y]
      const file: ArchivedFile = {
        id: text(row, "id", at),
        name: text(row, "name", at),
        folder: text(row, "folder", at),
        type: text(row, "type", at),
        alt: optionalTextIn(row, "alt", at, fail) ?? "",
        focal:
          x === null || x === undefined || y === null || y === undefined ? undefined : { x: Number(x), y: Number(y) },
      }
      keep(file)
      media.set(file.id, file)
    },
    cms_menus(row, at) {
      const menu = { name: text(row, "name", at), items: row.items }
      keep(menu)
      menus.push(menu)
    },
    cms_redirects(row, at) {
      const from = text(row, "from_path", at)
      if (!from.startsWith("/")) throw fail(`is damaged: ${at} has no path in from_path`)
      if (row.source === "slug") {
        const collection = text(row, "collection", at)
        const entry = `${collection}/${text(row, "entry_id", at)}`
        keep([from, entry])
        slugs.push({ from, collection, entry })
        return
      }
      const redirect = { from, to: text(row, "to_path", at), status: Number(row.status) }
      keep(redirect)
      manual.push(redirect)
    },
  }

  for await (const file of files) {
    if (file.name === ARCHIVE.file) {
      read = await formatOf(file, fail)
      continue
    }
    const table = /^tables\/([a-z_]+)\.jsonl$/.exec(file.name)?.[1]
    if (table === undefined) continue
    if (seen.has(table)) throw fail(`is damaged: it holds ${file.name} twice`)
    seen.add(table)
    const reader = Object.hasOwn(readers, table) ? readers[table] : undefined
    let count = 0
    for await (const { row, at } of rowsOf(file, fail)) {
      reader?.(row, at)
      count++
    }
    rows.set(table, count)
  }
  if (!seen.has("cms_entries")) throw fail(`is no archive of hamur cms export: it has no ${ENTRIES_FILE}`)
  // The app's own collection hides one of the same name made in the admin.
  for (const collection of collections) collection.read = read?.get(collection.name) ?? collection.read
  for (const { named, source } of translations)
    if (Date.parse(changed.get(source) ?? "") > Date.parse(changed.get(named) ?? "")) outdated.add("", named)
  return {
    settings,
    collections,
    read,
    media,
    trashedMedia,
    menus,
    redirects: [
      ...manual,
      ...slugs.map(({ from, collection, entry }) => {
        const live = paths.get(entry)
        return {
          from,
          to: live && urlPath(live.path),
          ...(live?.entry ? { entry: live.entry } : {}),
          collection,
          status: 301,
        }
      }),
    ],
    entries,
    hasTranslations,
    outdated,
    edits,
    reviews,
    dates,
    rows,
  }
}
