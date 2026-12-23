/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { admin, themes } from "#hamur/cms/tenancy"
import { QueryError, readGrant } from "@hamur/content/db"
import { queryCollection } from "@hamur/content/server"
import { useDatabase } from "@hamur/db/server"
import type { HamurEvent } from "hamur/server"
import type { CmsCommentList } from "../comments.ts"
import type { CmsMedia, CmsMenuItem, CmsTenant } from "../types.ts"
import type { CommentsQuery } from "./comment-reader.ts"
import type { CmsEntryWriter } from "./entry-writer.ts"
import { handoffURL as urlOfHandoff } from "./handoff.ts"
import { mediaReader } from "./media-app.ts"
import { database } from "./site-databases.ts"
import { createMenuReader, type EntryPaths } from "./menus.ts"
import { createTenantReader } from "./tenants.ts"

export type { CmsComment, CmsCommentList, CommentNode } from "../comments.ts"
export type { CmsMenuItem, CmsUser, CmsUsers } from "../types.ts"
export type { CommentsQuery } from "./comment-reader.ts"
export type { CmsEntryInput, CmsEntryWriter } from "./entry-writer.ts"

/** An item may name a collection the app no longer has: its entries are gone. A menu is one answer for every visitor, so one that not everyone reads gives none. */
const entries: EntryPaths = async (event, collection, ids) => {
  if (typeof (await readGrant(event, collection, "anyone")) === "string") return []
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
const readTenant = createTenantReader({ database: () => useDatabase(connection), themes })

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

/**
 * The approved comments of an entry of the request's site, the newest thread first, with the form that sends one, as `CmsComments` draws
 * them. None for an entry the request may not read and for a collection that is not in `settings.comments`.
 */
export async function useComments(
  event: HamurEvent,
  entry: { collection: string; id: string },
  options?: CommentsQuery,
): Promise<CmsCommentList> {
  return (await import("./site-comments.ts")).readComments(event, entry, options)
}

/**
 * The address on the host of site `tenant` that signs the session's user in to its admin, with a token of 60 seconds that opens
 * once, on that host only, from a page of the base host. Call it in a `POST` of the base host, never in a `GET`, which any page can
 * send a visitor to. 403 on a site's host, 401 without a session, 404 for the base site and a site that does not exist.
 */
export function handoffURL(event: HamurEvent, tenant: string): Promise<string> {
  return urlOfHandoff(event, tenant, admin)
}

/** The request's site as its `cms_tenants` row holds it, `undefined` for a site without one. `settings.theme` is one of `cms.themes`, or not set; without `cms.themes` it is what is stored. */
export function useTenant(
  event: HamurEvent,
): Promise<Pick<CmsTenant, "id" | "plan" | "status" | "settings"> | undefined> {
  return readTenant(event)
}

/**
 * The changes of the entries of `collection` on the request's site, as `/api/_cms/<collection>` makes them: for the user of the session, or of
 * the access token under `requireAccessToken`, with the same checks. A refusal is thrown as a `HamurError`; a 422 has its `issues` in `data`.
 */
export function cmsEntry(event: HamurEvent, collection: string): CmsEntryWriter {
  const writer = async () => (await import("./site-content.ts")).entryWriter(event, collection)
  return {
    create: async (entry) => (await writer()).create(entry),
    update: async (id, change) => (await writer()).update(id, change),
    publish: async (id, options) => (await writer()).publish(id, options),
    unpublish: async (id, options) => (await writer()).unpublish(id, options),
    schedule: async (id, options) => (await writer()).schedule(id, options),
    review: async (id, options) => (await writer()).review(id, options),
    delete: async (id: string, options: any): Promise<any> => (await writer()).delete(id, options),
    restore: async (id, options) => (await writer()).restore(id, options),
  }
}
