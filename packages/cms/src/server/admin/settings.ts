import type { Database } from "@hamur/db"
import { createError, revalidateTag, useLogger } from "hamur/server"
import { settingsTag } from "../cache-tags.ts"
import type { Feed } from "../feeds.ts"
import { bindJson, statement } from "../publish.ts"
import { settingsOf } from "../tenants.ts"

/** The settings of a site the admin edits. */
export interface AdminSettings {
  /** `settings.feeds` as it is stored, `[]` when the site has none. */
  feeds: unknown[]
}

export async function readSettings(db: Database, tenant: string): Promise<AdminSettings> {
  const row = await db.first<{ settings: unknown }>`SELECT settings FROM cms_tenants WHERE id = ${tenant}`
  const feeds = row ? settingsOf(row.settings).feeds : undefined
  return { feeds: Array.isArray(feeds) ? feeds : [] }
}

/**
 * Saves `settings.feeds` of `tenant` and its audit row as one `db.batch`, leaving every other key of `settings` as it is, then
 * revalidates the site's settings, so the next request of a feed reads them. A site without a `cms_tenants` row is a 404.
 */
export async function saveFeeds(db: Database, tenant: string, user: string, feeds: Feed[]): Promise<AdminSettings> {
  const now = new Date()
  const update = statement((bind, dialect) => {
    const value = bindJson(bind, dialect, feeds)
    const settings =
      dialect === "postgres"
        ? `jsonb_set(settings, '{feeds}', ${value})`
        : dialect === "mysql"
          ? `JSON_SET(settings, '$.feeds', ${value})`
          : `json_set(settings, '$.feeds', json(${value}))`
    return `UPDATE cms_tenants SET settings = ${settings} WHERE id = ${bind(tenant)}`
  })
  const audit = statement((bind, dialect) => {
    const text = (value: string) => (dialect === "postgres" ? `CAST(${bind(value)} AS text)` : bind(value))
    const at = dialect === "postgres" ? `CAST(${bind(now)} AS timestamptz)` : bind(now)
    return `INSERT INTO cms_audit (tenant_id, at, id, user_id, action) SELECT id, ${at}, ${text(crypto.randomUUID())}, ${text(user)}, 'settings' FROM cms_tenants WHERE id = ${bind(tenant)}`
  })
  const [, written] = await db.batch([db.run`${update}`, db.run`${audit}`])
  if (written.changes === 0)
    throw createError({
      status: 404,
      message: `site ${JSON.stringify(tenant)} has no row in cms_tenants to keep settings in`,
    })
  try {
    await revalidateTag(settingsTag(tenant), { mode: "expire" })
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(error, `cms: the settings of ${tenant} were saved but not announced; its feeds change within 600 s`)
  }
  return { feeds }
}
