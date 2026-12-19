/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { admin } from "#hamur/cms/tenancy"
import { QueryError } from "@hamur/content/db"
import { queryCollection } from "@hamur/content/server"
import { useDatabase } from "@hamur/db/server"
import type { HamurEvent } from "hamur/server"
import type { CmsMenuItem, CmsTenant } from "../types.ts"
import { handoffURL as urlOfHandoff } from "./handoff.ts"
import { createMenuReader, type EntryPaths } from "./menus.ts"
import { createTenantReader } from "./tenants.ts"

export type { CmsUser, CmsUsers } from "../types.ts"

const database = () => useDatabase(connection)

/** An item may name a collection the app no longer has: its entries are gone. */
const entries: EntryPaths = async (event, collection, ids) => {
  try {
    return await queryCollection<{ id: string; path?: string }>(event, collection as never)
      .where("id", "IN", ids)
      .select("id", "path")
      .all()
  } catch (error) {
    if (error instanceof QueryError) return []
    throw error
  }
}

const readMenu = createMenuReader({ database, entries })
const readTenant = createTenantReader({ database })

/** The items of the menu `name` of the request's site, each `entry` with its current path as `url`; `[]` without such a menu. */
export function useMenu(event: HamurEvent, name: string): Promise<CmsMenuItem[]> {
  return readMenu(event, name)
}

/**
 * The address on the host of site `tenant` that signs the session's user in to its admin, with a token of 60 seconds that opens
 * once, on that host only, from a page of the base host. Call it in a `POST` of the base host, never in a `GET`, which any page can
 * send a visitor to. 403 on a site's host, 401 without a session, 404 for the base site and a site that does not exist.
 */
export function handoffURL(event: HamurEvent, tenant: string): Promise<string> {
  return urlOfHandoff(event, tenant, admin)
}

/** The request's site as its `cms_tenants` row holds it, `undefined` for a site without one. */
export function useTenant(
  event: HamurEvent,
): Promise<Pick<CmsTenant, "id" | "plan" | "status" | "settings"> | undefined> {
  return readTenant(event)
}
