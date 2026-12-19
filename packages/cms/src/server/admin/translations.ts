import type { HamurEvent } from "hamur/server"
import { localeOf } from "../locales.ts"
import { statement, type EntryStatus } from "../publish.ts"
import { allowsEach } from "./access.ts"
import type { AdminDeps } from "./types.ts"

/** An entry in one locale, as the editor of any entry of its group lists it. */
export interface AdminTranslation {
  /** The code of the locale. */
  locale: string
  /** `missing` without an entry in the locale. */
  state: EntryStatus | "missing"
  /** The entry in it; left out for one the member may not read. */
  id?: string
  /** Set for the entry the others are translations of. */
  source?: true
  /** Set for a translation whose source says something new since it was last saved. */
  outdated?: true
  /** Set for a locale `i18n.locales` no longer has. */
  removed?: true
}

/** Whether a row of `cms_entries` is a translation of one whose fields or body changed after its own last save, as 1 or 0. */
export const OUTDATED =
  "CASE WHEN EXISTS (SELECT 1 FROM cms_entries s WHERE s.tenant_id = cms_entries.tenant_id AND s.collection = cms_entries.collection AND s.id = cms_entries.translation_of AND s.trashed_at IS NULL AND s.hidden = 0 AND s.content_at > cms_entries.content_at) THEN 1 ELSE 0 END"

/** The entry `id` in each locale of the app, then in those the config no longer has; `undefined` without `@hamur/i18n`. */
export async function translationsOf(
  event: HamurEvent,
  { db: database, locales, mixed }: AdminDeps,
  { tenant, collection, id }: { tenant: string; collection: string; id: string },
): Promise<AdminTranslation[] | undefined> {
  if (!locales) return undefined
  const db = database()
  const own = await db.first<{
    translation_of: string | null
  }>`SELECT translation_of FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
  const root = own?.translation_of ?? id
  const rows = await db.sql<{
    id: string
    locale: string
    status: EntryStatus
    hidden: number | string
    outdated: number | string
  }>`${statement(
    (bind) =>
      `SELECT id, locale, status, hidden, ${OUTDATED} AS outdated FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND (id = ${bind(root)} OR translation_of = ${bind(root)}) AND trashed_at IS NULL ORDER BY id`,
  )}`
  const held = rows
    .filter(({ hidden }) => Number(hidden) !== 1)
    .map((row) => ({
      id: row.id,
      locale: localeOf(row.locale, locales.defaultLocale),
      state: row.status,
      outdated: Number(row.outdated) === 1,
    }))
  if (mixed?.collections.includes(collection) && !rows.some((row) => row.id === root)) {
    const file = (await mixed.files(collection)).find((entry) => entry.id === root) as unknown as
      { locale?: string } | undefined
    if (file)
      held.unshift({
        id: root,
        locale: localeOf(file.locale, locales.defaultLocale),
        state: "published",
        outdated: false,
      })
  }
  const readable = await allowsEach(
    event,
    tenant,
    "Cms::readDrafts",
    held.map((entry) => ({ collection, id: entry.id })),
  )
  const open = new Set(held.filter((_, index) => readable[index]).map((entry) => entry.id))
  const listed = locales.list.map(({ code }) => code)
  const removed = [...new Set(held.map(({ locale }) => locale))].filter((code) => !listed.includes(code))
  return [...listed, ...removed].map((locale): AdminTranslation => {
    const entry = held.find((one) => one.locale === locale)
    return {
      locale,
      state: entry?.state ?? "missing",
      ...(entry && open.has(entry.id) ? { id: entry.id } : {}),
      ...(entry?.id === root ? { source: true } : {}),
      ...(entry?.outdated ? { outdated: true } : {}),
      ...(listed.includes(locale) ? {} : { removed: true }),
    }
  })
}
