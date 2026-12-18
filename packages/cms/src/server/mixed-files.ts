import type { ContentEntry } from "@hamur/content"
import type { Database } from "@hamur/db"
import { entryGates } from "./entries.ts"

/** The file entries of the app's collections of files and rows. */
export interface MixedFiles {
  /** The names of those collections. */
  collections: readonly string[]
  files(collection: string): Promise<readonly ContentEntry[]>
}

const pathOf = (file: ContentEntry): string | null => {
  const { path } = file as { path?: unknown }
  return typeof path === "string" ? path : null
}

/** The row visitors read over the file entry `id`, a hidden one too. */
const rowOver = (db: Database, tenant: string, collection: string, id: string, now: Date) =>
  db.first<{
    path: string | null
    hidden: number | string
  }>`select path, hidden from cms_entries where ${entryGates(collection, { tenant, drafts: false, now }, true)} and id = ${id}`

/** The path visitors read a file entry at, its row merged over it; `null` when they read none. */
async function pathRead(db: Database, tenant: string, collection: string, file: ContentEntry, now: Date) {
  const row = await rowOver(db, tenant, collection, file.id, now)
  if (!row) return pathOf(file)
  return Number(row.hidden) === 1 ? null : (row.path ?? pathOf(file))
}

/** The file entry visitors read at one of `paths`, which no row of `cms_entries` says. */
export async function fileEntryAt(
  db: Database,
  tenant: string,
  mixed: MixedFiles,
  paths: readonly string[],
  now: Date,
): Promise<{ collection: string; id: string } | undefined> {
  for (const collection of mixed.collections)
    for (const file of await mixed.files(collection)) {
      if (!paths.includes(pathOf(file) ?? "")) continue
      const path = await pathRead(db, tenant, collection, file, now)
      if (path !== null && paths.includes(path)) return { collection, id: file.id }
    }
  return undefined
}

/** The path visitors read the entry `id` at when a file holds it, `null` when they read none; `undefined` for an entry without a file. */
export async function fileEntryPath(
  db: Database,
  tenant: string,
  mixed: MixedFiles,
  collection: string,
  id: string,
  now: Date,
): Promise<string | null | undefined> {
  if (!mixed.collections.includes(collection)) return undefined
  const file = (await mixed.files(collection)).find((entry) => entry.id === id)
  return file && pathRead(db, tenant, collection, file, now)
}
