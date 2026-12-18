import type { Database } from "@hamur/db"
import { createError, revalidateTag, useLogger } from "hamur/server"
import { settingsTag } from "../cache-tags.ts"
import type { Feed } from "../feeds.ts"
import { bindJson, statement, type Bind, type Dialect } from "../publish.ts"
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

/** The `settings` column as text, which two reads give alike when nothing wrote it between them. */
const settingsText = (dialect: Dialect) =>
  dialect === "postgres"
    ? "CAST(settings AS text)"
    : dialect === "mysql"
      ? "CAST(settings AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_bin"
      : "settings"

/** What a save is checked against: the webhooks with their sealed secrets, which no answer holds, and the text of `settings` they were read from. */
export interface SettingsRead {
  webhooks: Webhook[]
  text: string | undefined
}

export async function settingsForSave(db: Database, tenant: string): Promise<SettingsRead> {
  const read = statement(
    (bind, dialect) => `SELECT ${settingsText(dialect)} AS text FROM cms_tenants WHERE id = ${bind(tenant)}`,
  )
  const text = (await db.first<{ text: string }>`${read}`)?.text
  return { webhooks: webhooksOf(settingsOf(text)), text }
}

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

export const SETTINGS_CHANGED = "The settings of this site changed while they were saved. Save them again."

/** The keys of `settings` one save writes. */
export interface SettingsChange {
  feeds?: Feed[]
  webhooks?: Webhook[]
}

/**
 * Saves the keys of `change` in the `settings` of `tenant` and their audit row as one `db.batch`, leaving every other key as it is, then
 * revalidates the site's settings, so the next request of a feed or of `useTenant` reads them. A site without a `cms_tenants` row is a 404;
 * settings written since they were `read` are a 409, or a webhook whose secret `change` keeps would bring back one replaced meanwhile.
 */
export async function saveSettings(
  db: Database,
  tenant: string,
  user: string,
  change: SettingsChange,
  read: Pick<SettingsRead, "text">,
): Promise<void> {
  const now = new Date()
  const unchanged = (bind: Bind, dialect: Dialect) =>
    `id = ${bind(tenant)} AND ${settingsText(dialect)} = ${bind(read.text ?? "")}`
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
    return `UPDATE cms_tenants SET settings = ${settings} WHERE ${unchanged(bind, dialect)}`
  })
  const audit = statement((bind, dialect) => {
    const text = (value: string) => (dialect === "postgres" ? `CAST(${bind(value)} AS text)` : bind(value))
    const at = dialect === "postgres" ? `CAST(${bind(now)} AS timestamptz)` : bind(now)
    return `INSERT INTO cms_audit (tenant_id, at, id, user_id, action) SELECT id, ${at}, ${text(crypto.randomUUID())}, ${text(user)}, 'settings' FROM cms_tenants WHERE ${unchanged(bind, dialect)}${dialect === "sqlite" ? "" : " FOR UPDATE"}`
  })
  // the audit row first: its SELECT locks the row it reads, and after the update the text is another
  const [written] = await db.batch([db.run`${audit}`, db.run`${update}`])
  if (written.changes === 0) {
    const row = await db.first`SELECT id FROM cms_tenants WHERE id = ${tenant}`
    if (row) throw createError({ status: 409, message: SETTINGS_CHANGED })
    throw createError({
      status: 404,
      message: `site ${JSON.stringify(tenant)} has no row in cms_tenants to keep settings in`,
    })
  }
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
