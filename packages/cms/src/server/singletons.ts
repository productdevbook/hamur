import type { Database } from "@hamur/db"

/** The id of the one entry of a singleton. */
export const SINGLETON_ID = "main"

/**
 * Whether `collection` is a singleton of `tenant` as a write reads it, from its row of `cms_collections`; never one of `app`, the names of
 * `content.config.ts`, which win over a row of the same name.
 */
export async function isSingleton(
  db: Database,
  tenant: string,
  collection: string,
  app: readonly string[] = [],
): Promise<boolean> {
  if (app.includes(collection)) return false
  const row = await db.first<{
    singleton: number | string
  }>`SELECT singleton FROM cms_collections WHERE tenant_id = ${tenant} AND name = ${collection}`
  return Number(row?.singleton ?? 0) === 1
}
