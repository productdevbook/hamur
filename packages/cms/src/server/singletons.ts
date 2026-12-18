import type { Database } from "@hamur/db"

/** The id of the one entry of a singleton. */
export const SINGLETON_ID = "main"

/** Whether `collection` is a singleton of `tenant`: its row in `cms_collections` says so. */
export async function isSingleton(db: Database, tenant: string, collection: string): Promise<boolean> {
  const row = await db.first<{
    singleton: number | string
  }>`SELECT singleton FROM cms_collections WHERE tenant_id = ${tenant} AND name = ${collection}`
  return Number(row?.singleton ?? 0) === 1
}
