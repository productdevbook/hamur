import type { Database } from "@hamur/db"
import { useLogger } from "hamur/server"

/** An entry an output is made of. */
export interface OutputEntry {
  tenant: string
  collection: string
  id: string
}

/** Logs that `output` has no part of an entry, once per output and entry version. */
export type LeaveOut = (entry: OutputEntry, output: string, error: unknown) => Promise<void>

/** The lines logged; emptied when it grows past this. */
const LOGGED_MAX = 10_000

export function createLeaveOut(
  database: (tenant: string) => Database,
  warn: (line: string, tenant: string) => void = (line, tenant) =>
    useLogger().child({ name: "cms", tenant }).warn(line),
): LeaveOut {
  const logged = new Set<string>()
  return async ({ tenant, collection, id }, output, error) => {
    const row = await database(tenant).first<{
      version: number | string
    }>`select version from cms_entries where tenant_id = ${tenant} and collection = ${collection} and id = ${id}`
    const line = `cms: entry ${JSON.stringify(`${collection}/${id}`)} is left out of ${output}: ${error instanceof Error ? error.message : String(error)}`
    const key = JSON.stringify([tenant, Number(row?.version ?? 0), line])
    if (logged.has(key)) return
    if (logged.size >= LOGGED_MAX) logged.clear()
    logged.add(key)
    warn(line, tenant)
  }
}

/** What `make` gives for one entry of `output`; when it throws the entry is left out and the rest of the output is served. */
export async function entryPart<T>(
  leaveOut: LeaveOut,
  entry: OutputEntry,
  output: string,
  make: () => T,
): Promise<T | undefined> {
  try {
    return make()
  } catch (error) {
    await leaveOut(entry, output, error)
    return undefined
  }
}
