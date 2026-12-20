import { createError } from "hamur/server"
import type { ContentEntry } from "@hamur/content"
import type { Database } from "@hamur/db"
import { ownFields } from "../body.ts"

/** The key of `data` under which a row of a file entry keeps the hash of the file entry it was written over. */
export const FILE_HASH = "$fileHash"

/** What the admin shows on an edited file entry whose file is no longer the one the edit was written over. */
export const FILE_CHANGED = "the file changed since this edit"

/** A row of a mixed collection: `path` and `locale` from their columns, the fields it sets under `data`, `body` when it has one. */
export interface MixedRow {
  id: string
  path?: string
  locale?: string
  data: Record<string, unknown>
  body?: unknown
  /** The entry it is a translation of. */
  translationOf?: string
  hidden: boolean
}

/** What a write of a mixed collection stores for one entry. */
export type MixedWrite = Omit<MixedRow, "id">

/** How the admin lists an entry of a mixed collection; a file entry hidden by its row is not listed. */
export type MixedState = { state: "file" } | { state: "file, edited"; note?: typeof FILE_CHANGED } | { state: "admin" }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

/** JSON equality, keys in any order. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((item, at) => same(item, b[at]))
  if (!isRecord(a) || !isRecord(b)) return false
  const keys = Object.keys(a).filter((key) => a[key] !== undefined)
  return (
    keys.length === Object.keys(b).filter((key) => b[key] !== undefined).length &&
    keys.every((key) => Object.hasOwn(b, key) && same(a[key], b[key]))
  )
}

function overlay(
  collection: string,
  file: ContentEntry | undefined,
  { id, path, locale, data, body }: MixedRow,
): ContentEntry {
  const { [FILE_HASH]: _, ...fields } = data
  return {
    ...file,
    ...ownFields(fields),
    ...(path === undefined ? {} : { path }),
    ...(locale === undefined ? {} : { locale }),
    ...(body === undefined ? {} : { body }),
    id,
    collection,
  } as ContentEntry
}

/**
 * The file entries of `collection` with the rows over them: a row overrides the entry of its `id` field by field, `body` whole, and a hidden row
 * removes it. The entries of rows without a file follow the files, in the rows' order.
 */
export function mergeRows(
  collection: string,
  files: readonly ContentEntry[],
  rows: readonly MixedRow[],
): ContentEntry[] {
  const byId = new Map(rows.map((row) => [row.id, row]))
  const merged: ContentEntry[] = []
  for (const file of files) {
    const row = byId.get(file.id)
    if (!row) merged.push(file)
    else if (!row.hidden) merged.push(overlay(collection, file, row))
    byId.delete(file.id)
  }
  for (const row of byId.values()) if (!row.hidden) merged.push(overlay(collection, undefined, row))
  return merged
}

/** The SHA-256 of the file entry as the build wrote it, in hex. */
export async function fileHash(file: ContentEntry): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(file)))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/** What the build derives from a file or an entry keeps beside its data: no field of the admin's form. */
const DERIVED = new Set([
  "id",
  "collection",
  "path",
  "locale",
  "body",
  "stem",
  "extension",
  "excerpt",
  "headings",
  "toc",
])
/** What it derives for a page alone; a data entry, which never has a `toc`, may have a field of its own by that name. */
const PAGE_DERIVED = new Set(["navigationDirs", "readingTime"])

const isDerived = (entry: ContentEntry, field: string): boolean =>
  DERIVED.has(field) || (PAGE_DERIVED.has(field) && Object.hasOwn(entry, "toc"))

/** The fields of `entry` its form does not hold, which a save of the form keeps. */
export const derivedFields = (entry: ContentEntry): Record<string, unknown> =>
  Object.fromEntries(Object.entries(entry).filter(([field]) => isDerived(entry, field)))

/** The fields of `entry` its form holds, without those the edit `row` cleared, which are stored as `null`. */
export const formFields = (entry: ContentEntry, row?: MixedRow): Record<string, unknown> =>
  Object.fromEntries(Object.entries(entry).filter(([field]) => !isDerived(entry, field) && row?.data[field] !== null))

const OWN = new Set(["id", "path", "locale", "body"])

/** The row an edit of a file entry writes: the fields `edited` changes, `null` for one it drops, `body` when it changed, and the file's hash. */
export async function editedRow(file: ContentEntry, edited: ContentEntry): Promise<MixedWrite> {
  const before = file as unknown as Record<string, unknown>
  const after = edited as unknown as Record<string, unknown>
  const data: Record<string, unknown> = {}
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (OWN.has(key) || same(before[key], after[key])) continue
    data[key] = after[key] === undefined ? null : after[key]
  }
  data[FILE_HASH] = await fileHash(file)
  return {
    ...(typeof after.path === "string" ? { path: after.path } : {}),
    ...(typeof after.locale === "string" && after.locale !== "" ? { locale: after.locale } : {}),
    data,
    ...(same(before.body, after.body) ? {} : { body: after.body }),
    hidden: false,
  }
}

/** The row that deletes a file entry in the admin; the file is never touched. */
export async function hiddenRow(file: ContentEntry): Promise<MixedWrite> {
  const { path, locale } = file as unknown as Record<string, unknown>
  return {
    ...(typeof path === "string" ? { path } : {}),
    ...(typeof locale === "string" && locale !== "" ? { locale } : {}),
    data: { [FILE_HASH]: await fileHash(file) },
    hidden: true,
  }
}

/** How the admin lists the entry of `file`, `row` or both; `undefined` for a hidden one. */
export async function mixedState(
  file: ContentEntry | undefined,
  row: MixedRow | undefined,
): Promise<MixedState | undefined> {
  if (row?.hidden) return undefined
  if (!row) return file ? { state: "file" } : undefined
  if (!file) return { state: "admin" }
  return row.data[FILE_HASH] === (await fileHash(file))
    ? { state: "file, edited" }
    : { state: "file, edited", note: FILE_CHANGED }
}

/**
 * Refuses with 403 a write of the row `id` that adds a row to `collection` of `tenant` once it holds `maxRows`
 * (`cms.mixed.maxRows`); a write over a row it holds adds none.
 */
export async function checkMixedRows(
  database: Database,
  tenant: string,
  collection: string,
  id: string,
  maxRows: number,
): Promise<void> {
  const [found] = await database.sql<{
    count: number | string | bigint
    own: number | string | bigint | null
  }>`select count(*) as count, sum(case when id = ${id} then 1 else 0 end) as own from cms_entries where tenant_id = ${tenant} and collection = ${collection} and trashed_at is null`
  if (Number(found?.own ?? 0) === 0 && Number(found?.count ?? 0) >= maxRows)
    throw createError({
      status: 403,
      message: `${collection} holds at most ${maxRows} edited entries; drop some edits or move the collection to the database`,
    })
}
