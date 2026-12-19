import type { Database } from "@hamur/db"
import { live } from "./live.ts"
import type { Pages } from "./locales.ts"
import { fileEntryAt, type MixedFiles, type StoredPlace } from "./mixed-files.ts"
import { statement } from "./publish.ts"

/**
 * The live entry whose page is at one of `paths`, the forms of one path a visitor asks for. A page in a locale with a domain of its own is
 * there only for a request of that domain, unless `anywhere`.
 */
export async function entryAt(
  {
    db,
    tenant,
    files,
    pages,
    now,
  }: { db: Database; tenant: string; files?: MixedFiles | undefined; pages: Pages; now: Date },
  paths: readonly string[],
  { anywhere = false }: { anywhere?: boolean } = {},
): Promise<{ collection: string; id: string } | undefined> {
  const stored = [...new Set((await Promise.all(paths.map((path) => pages.storedFor(path)))).flat())]
  const isAsked = async ({ path, locale }: StoredPlace) => {
    const page = await pages.at(path, locale)
    return page !== undefined && paths.includes(page.path) && (anywhere || page.origin === "")
  }
  const rows = await db.sql<{ collection: string; id: string } & StoredPlace>`${statement(
    (bind) =>
      `SELECT e.collection, e.id, e.path, e.locale FROM cms_entries e WHERE e.tenant_id = ${bind(tenant)} AND e.path IN (${stored.map((path) => bind(path)).join(", ")}) AND ${live(bind, "e", now)} ORDER BY e.collection, e.id`,
  )}`
  for (const { collection, id, path, locale } of rows) if (await isAsked({ path, locale })) return { collection, id }
  return files && fileEntryAt(db, tenant, files, stored, now, isAsked)
}
