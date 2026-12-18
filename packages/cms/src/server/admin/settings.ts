import type { Database } from "@hamur/db"
import { createError, revalidateTag, useLogger } from "hamur/server"
import { settingsTag } from "../cache-tags.ts"
import type { Feed } from "../feeds.ts"
import { bindJson, statement } from "../publish.ts"
import { settingsOf } from "../tenants.ts"
import { shownWebhooks, webhooksOf, type ShownWebhook, type Webhook } from "../webhooks.ts"

/** The settings of a site the admin edits. */
export interface AdminSettings {
  /** `settings.feeds` as it is stored, `[]` when the site has none. */
  feeds: unknown[]
  /** `settings.webhooks` without the secrets, for a member who may change them in an app with `@hamur/notifications`. */
  webhooks?: ShownWebhook[]
}

const storedSettings = async (db: Database, tenant: string) =>
  settingsOf((await db.first<{ settings: unknown }>`SELECT settings FROM cms_tenants WHERE id = ${tenant}`)?.settings)

/** The webhooks of `tenant` with their sealed secrets, which no answer holds. */
export const storedWebhooks = async (db: Database, tenant: string): Promise<Webhook[]> =>
  webhooksOf(await storedSettings(db, tenant))

export async function readSettings(
  db: Database,
  tenant: string,
  { webhooks = false }: { webhooks?: boolean } = {},
): Promise<AdminSettings> {
  const settings = await storedSettings(db, tenant)
  return {
    feeds: Array.isArray(settings.feeds) ? settings.feeds : [],
    ...(webhooks ? { webhooks: shownWebhooks(webhooksOf(settings)) } : {}),
  }
}

/** The keys of `settings` one save writes. */
export interface SettingsChange {
  feeds?: Feed[]
  webhooks?: Webhook[]
}

/**
 * Saves the keys of `change` in the `settings` of `tenant` and their audit row as one `db.batch`, leaving every other key as it is, then
 * revalidates the site's settings, so the next request of a feed or of `useTenant` reads them. A site without a `cms_tenants` row is a 404.
 */
export async function saveSettings(db: Database, tenant: string, user: string, change: SettingsChange): Promise<void> {
  const now = new Date()
  const update = statement((bind, dialect) => {
    let settings = "settings"
    for (const key of ["feeds", "webhooks"] as const) {
      if (change[key] === undefined) continue
      const value = bindJson(bind, dialect, change[key])
      settings =
        dialect === "postgres"
          ? `jsonb_set(${settings}, '{${key}}', ${value})`
          : dialect === "mysql"
            ? `JSON_SET(${settings}, '$.${key}', ${value})`
            : `json_set(${settings}, '$.${key}', json(${value}))`
    }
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
      .error(
        error,
        `cms: the settings of ${tenant} were saved but not announced; cached answers that read them change within 600 s`,
      )
  }
}
