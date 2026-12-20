import type { ContentEntry } from "@hamur/content"
import { appGrant } from "@hamur/content/db"
import type { Database } from "@hamur/db"
import { entryGates } from "./entries.ts"

/** The file entries of the app's collections of files and rows. */
export interface MixedFiles {
  /** The names of those collections. */
  collections: readonly string[]
  files(collection: string): Promise<readonly ContentEntry[]>
}

/** Where an entry is stored to be read, in its locale. */
export interface StoredPlace {
  path: string
  locale: string
}

function placeOf(file: ContentEntry): StoredPlace | null {
  const { path, locale } = file as { path?: unknown; locale?: unknown }
  return typeof path === "string" ? { path, locale: typeof locale === "string" ? locale : "" } : null
}

/** The row visitors read over the file entry `id`, a hidden one too. */
const rowOver = (db: Database, tenant: string, collection: string, id: string, now: Date) =>
  db.first<{
    path: string | null
    locale: string
    hidden: number | string
  }>`select path, locale, hidden from cms_entries where ${entryGates(appGrant(collection), { tenant, drafts: false, now }, true)} and id = ${id}`

/** Where visitors read a file entry, its row merged over it; `null` when they read none. */
async function placeRead(
  db: Database,
  tenant: string,
  collection: string,
  file: ContentEntry,
  now: Date,
): Promise<StoredPlace | null> {
  const own = placeOf(file)
  const row = await rowOver(db, tenant, collection, file.id, now)
  if (!row) return own
  if (Number(row.hidden) === 1) return null
  const path = row.path ?? own?.path
  return path === undefined ? null : { path, locale: row.locale || (own?.locale ?? "") }
}

/** The file entry visitors read at one of the stored `paths` whose page `isAsked` says is the one asked for; no row of `cms_entries` says it. */
export async function fileEntryAt(
  db: Database,
  tenant: string,
  mixed: MixedFiles,
  paths: readonly string[],
  now: Date,
  isAsked: (place: StoredPlace) => Promise<boolean>,
): Promise<{ collection: string; id: string } | undefined> {
  for (const collection of mixed.collections)
    for (const file of await mixed.files(collection)) {
      if (!paths.includes(placeOf(file)?.path ?? "")) continue
      const place = await placeRead(db, tenant, collection, file, now)
      if (place && paths.includes(place.path) && (await isAsked(place))) return { collection, id: file.id }
    }
  return undefined
}

/** Where visitors read the entry `id` when a file holds it, `null` when they read none; `undefined` for an entry without a file. */
export async function fileEntryPlace(
  db: Database,
  tenant: string,
  mixed: MixedFiles,
  collection: string,
  id: string,
  now: Date,
): Promise<StoredPlace | null | undefined> {
  if (!mixed.collections.includes(collection)) return undefined
  const file = (await mixed.files(collection)).find((entry) => entry.id === id)
  return file && placeRead(db, tenant, collection, file, now)
}
