/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { QueryError } from "@hamur/content/db"
import { queryCollection } from "@hamur/content/server"
import { useDatabase } from "@hamur/db/server"
import type { HamurEvent } from "hamur/server"
import type { CmsMedia, CmsMenuItem, CmsTenant } from "../types.ts"
import { mediaReader } from "./media-app.ts"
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
 * The file `id` of the media library of the request's site, `null` for an empty field and for one that is not there, is in the trash or is
 * another site's. The calls of one request that do not wait for each other make one query.
 */
export function useMedia(event: HamurEvent, id: string | null | undefined): Promise<CmsMedia | null> {
  return mediaReader.one(event, id)
}

/** The request's site as its `cms_tenants` row holds it, `undefined` for a site without one. */
export function useTenant(
  event: HamurEvent,
): Promise<Pick<CmsTenant, "id" | "plan" | "status" | "settings"> | undefined> {
  return readTenant(event)
}
