import type { Database } from "@hamur/db"
import { settingsOf } from "./tenants.ts"

const part = (value: string) => encodeURIComponent(value)

/** A blob path of a tenant, `<tenant>/<part>/…`, each part percent-encoded, so no part adds a folder. */
export function tenantBlobPath(tenant: string, ...parts: string[]): string {
  return [tenant, ...parts].map(part).join("/")
}

/** A `subscribe` topic of a tenant, `cms:<tenant>:<part>:…`, each part percent-encoded as the cache tags are. */
export function tenantTopic(tenant: string, ...parts: string[]): string {
  return ["cms", tenant, ...parts].map(part).join(":")
}

/** A rate-limit key of a tenant, `<tenant>:<key>`, so one site's traffic never spends another's limit. */
export function tenantRateKey(tenant: string, key: string): string {
  return `${tenant}:${key}`
}

/** The sender of a tenant's mail: its `settings.mailFrom`, else `undefined`, the app's own sender. */
export async function tenantMailFrom(db: Database, tenant: string): Promise<string | undefined> {
  const row = await db.first<{ settings: unknown }>`select settings from cms_tenants where id = ${tenant}`
  const from = row ? settingsOf(row.settings).mailFrom : undefined
  return typeof from === "string" && from !== "" ? from : undefined
}
