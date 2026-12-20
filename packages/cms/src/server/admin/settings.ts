import type { Database } from "@hamur/db"
import { createError, revalidateTag, useLogger } from "hamur/server"
import { settingsTag } from "../cache-tags.ts"
import { commentsOf, type CommentSettings } from "../comment-settings.ts"
import { isTimeZone } from "../../time-zone.ts"
import type { Feed } from "../feeds.ts"
import { formsToOf } from "../forms-to.ts"
import { bindAs, bindJson, statement } from "../publish.ts"
import { sharedOf } from "../shared.ts"
import { settingsOf } from "../tenants.ts"
import type { ShownUsage } from "../usage.ts"
import { shownWebhooks, webhooksOf, type ShownWebhook, type Webhook } from "../webhooks.ts"
import { siteExtensions } from "./extensions.ts"
import type { AdminConfig } from "./types.ts"

/** The settings of a site the admin edits. */
export interface AdminSettings {
  /** What a save is guarded by; 0 for a site that never saved its settings. */
  version: number
  /** `settings.feeds` as it is stored, `[]` when the site has none. */
  feeds: unknown[]
  /** The IANA name of the zone the admin reads and shows dates in; left out for a site that chose none, which has UTC. */
  timeZone?: string
  /** The address the messages of the forms are mailed to, for a member who may change it; left out for a site without one. */
  formsTo?: string
  /** Whether `.locale(l)` reads an entry without a translation in `l` in the default locale; left out in an app without `@hamur/i18n`. */
  localeFallback?: boolean
  /** Which collections take comments, and whether guests may send one; left out for a site where none does. */
  comments?: CommentSettings
  /** The theme the site chose, also one `themes` no longer lists; left out for a site that chose none. */
  theme?: string
  /** `cms.themes`; left out when it lists none. */
  themes?: string[]
  /** The names of the extensions that are on; left out in an app without extensions. */
  extensions?: string[]
  /** The names of every extension of the app. */
  installed?: string[]
  /** `settings.webhooks` without the secrets, for a member who may change them in an app with `@hamur/notifications`. */
  webhooks?: ShownWebhook[]
  /** What the site uses by metric, with the limit of its plan; left out of the answer of a save and while nothing is counted. */
  usage?: Record<string, ShownUsage>
}

/** The stored settings of `tenant`, their version and the site's plan, read together. */
export interface StoredSettings {
  version: number
  /** Unset for a site without a `cms_tenants` row. */
  plan?: string
  settings: Record<string, unknown>
}

export async function storedSettings(db: Database, tenant: string): Promise<StoredSettings> {
  const row = await sharedOf(db).first<{
    plan: string
    settings: unknown
    settings_version: number | string
  }>`SELECT plan, settings, settings_version FROM cms_tenants WHERE id = ${tenant}`
  return {
    version: Number(row?.settings_version ?? 0),
    ...(row ? { plan: row.plan } : {}),
    settings: settingsOf(row?.settings),
  }
}

/** The `settings.timeZone` of a site, `undefined` without one this server knows. */
export const timeZoneOf = ({ timeZone }: Record<string, unknown>): string | undefined =>
  isTimeZone(timeZone) ? timeZone : undefined

/** A `timeZone` as a save sends it, or the 422. */
export function checkTimeZone(value: unknown): string {
  if (!isTimeZone(value))
    throw createError({
      status: 422,
      message: `settings.timeZone must be the IANA name of a time zone, such as "Europe/Istanbul" (got ${JSON.stringify(value)})`,
    })
  return value
}

/** A `localeFallback` as a save sends it, or the 422. */
export function checkLocaleFallback(value: unknown): boolean {
  if (typeof value !== "boolean")
    throw createError({
      status: 422,
      message: `settings.localeFallback must be true or false (got ${JSON.stringify(value)})`,
    })
  return value
}

/** Stored settings as the admin answers them; `formsTo` and `webhooks` when the member may change them, `locales` in an app with `@hamur/i18n`, `admin` for its themes and extensions. */
export const shownSettings = (
  { version, settings }: StoredSettings,
  {
    formsTo = false,
    webhooks = false,
    locales = false,
    admin = {},
  }: {
    formsTo?: boolean
    webhooks?: boolean
    locales?: boolean
    admin?: Pick<AdminConfig, "extensions" | "themes">
  } = {},
): AdminSettings => ({
  version,
  feeds: Array.isArray(settings.feeds) ? settings.feeds : [],
  ...(timeZoneOf(settings) === undefined ? {} : { timeZone: timeZoneOf(settings)! }),
  ...(formsTo && formsToOf(settings) !== undefined ? { formsTo: formsToOf(settings)! } : {}),
  ...(commentsOf(settings).collections.length ? { comments: commentsOf(settings) } : {}),
  ...(locales ? { localeFallback: settings.localeFallback === true } : {}),
  ...(admin.themes ? { themes: admin.themes } : {}),
  ...(admin.themes && typeof settings.theme === "string" && settings.theme !== "" ? { theme: settings.theme } : {}),
  ...(admin.extensions
    ? {
        extensions: siteExtensions(admin, settings).map(({ name }) => name),
        installed: admin.extensions.list.map(({ name }) => name),
      }
    : {}),
  ...(webhooks ? { webhooks: shownWebhooks(webhooksOf(settings)) } : {}),
})

/** The 409 of a save from another version than the one stored. */
export const settingsChanged = (from: number, now: number) =>
  createError({
    status: 409,
    message: `These settings changed since you opened them (version ${from}, now ${now}). Reload to see the changes.`,
  })

/** The keys of `settings` one save writes. */
export interface SettingsChange {
  feeds?: Feed[]
  timeZone?: string
  /** `""` for no mail. */
  formsTo?: string
  localeFallback?: boolean
  comments?: CommentSettings
  /** `""` for none. */
  theme?: string
  extensions?: string[]
  webhooks?: Webhook[]
}

/**
 * Saves the keys of `change` in the `settings` of `tenant`, their next version and their audit row as one `db.batch`, leaving every other
 * key as it is, then revalidates the site's settings, so the next request of a feed or of `useTenant` reads them. Settings that are no
 * longer at `version` are a 409, so a secret `change` keeps is never one that was replaced meanwhile; a site without a `cms_tenants` row
 * is a 404. Resolves the settings as this save left them, which a later save may have changed since.
 */
export async function saveSettings(
  db: Database,
  tenant: string,
  user: string,
  change: SettingsChange,
  { version, settings: before }: StoredSettings,
): Promise<StoredSettings> {
  const common = sharedOf(db)
  const now = new Date()
  const writeId = crypto.randomUUID()
  const update = statement((bind, dialect) => {
    let settings = "settings"
    for (const key of [
      "feeds",
      "timeZone",
      "localeFallback",
      "formsTo",
      "comments",
      "theme",
      "extensions",
      "webhooks",
    ] as const) {
      if (change[key] === undefined) continue
      const value = bindJson(bind, dialect, change[key])
      settings =
        dialect === "postgres"
          ? `jsonb_set(${settings}, '{${key}}', ${value})`
          : dialect === "mysql"
            ? `JSON_SET(${settings}, '$.${key}', ${value})`
            : `json_set(${settings}, '$.${key}', json(${value}))`
    }
    return `UPDATE cms_tenants SET settings = ${settings}, settings_version = settings_version + 1, settings_write_id = ${bind(writeId)} WHERE id = ${bind(tenant)} AND settings_version = ${bind(version)}`
  })
  const audit = statement(
    (bind, dialect) =>
      `INSERT INTO cms_audit (tenant_id, at, id, user_id, action) SELECT id, ${bindAs(bind, dialect, now, "timestamptz")}, ${bindAs(bind, dialect, crypto.randomUUID(), "text")}, ${bindAs(bind, dialect, user, "text")}, 'settings' FROM cms_tenants WHERE id = ${bind(tenant)} AND settings_write_id = ${bind(writeId)}`,
  )
  const [, written] = await common.batch([common.run`${update}`, common.run`${audit}`])
  if (written.changes === 0) {
    const row = await common.first<{
      settings_version: number | string
    }>`SELECT settings_version FROM cms_tenants WHERE id = ${tenant}`
    if (row) throw settingsChanged(version, Number(row.settings_version))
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
  return { version: version + 1, settings: { ...before, ...change } }
}
