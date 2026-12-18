import type { Database } from "@hamur/db"
import { authorize, can, createError, isHamurError, type HamurEvent } from "hamur/server"
import type { AdminRole } from "./types.ts"

export type AdminAccess =
  { state: "signed-out" } | { state: "outsider"; user: string } | { state: "member"; user: string }

export const NOT_A_MEMBER = "You are not a member of this site."

/** Whether `user` may use the admin of `tenant`: a row of `cms_memberships`. What a member may do there is `allow`'s. */
export async function adminAccess(db: Database, tenant: string, user: string | undefined): Promise<AdminAccess> {
  if (user === undefined) return { state: "signed-out" }
  const row = await db.first`SELECT user_id FROM cms_memberships WHERE tenant_id = ${tenant} AND user_id = ${user}`
  return row ? { state: "member", user } : { state: "outsider", user }
}

/** The actions asked on the site as a whole, which the shell's navigation follows. */
export const SITE_ACTIONS = ["cms:menus", "cms:redirects", "cms:collections", "cms:users", "cms:settings"] as const

/** The actions of `cms.cedarschema`. */
export type CmsAction =
  | (typeof SITE_ACTIONS)[number]
  | "cms:read"
  | "cms:readDrafts"
  | "cms:create"
  | "cms:update"
  | "cms:publish"
  | "cms:unpublish"
  | "cms:schedule"
  | "cms:trash"
  | "cms:restore"
  | "cms:delete"

/**
 * What an action is asked on: an entry with `collection` and `id`, a collection of the site with `collection`, else the site;
 * `role` is the role `cms:users` gives.
 */
export type CmsTarget =
  { collection?: string; id?: undefined; role?: AdminRole } | { collection: string; id: string; role?: undefined }

const IN_COLLECTION = new Set<CmsAction>(["cms:read", "cms:readDrafts", "cms:create"])

const resourceOf = (tenant: string, { collection, id }: CmsTarget) =>
  id === undefined ? { type: "Tenant", id: tenant } : { type: "Entry", id: `${collection}/${id}` }

const optionsOf = (action: CmsAction, { collection, role }: CmsTarget) => ({
  context: {
    ...(collection !== undefined && IN_COLLECTION.has(action) ? { collection } : {}),
    ...(role === undefined ? {} : { role }),
  },
})

/**
 * The one check of every admin route, asked once the body of a write is read, since a client may hold it back: returns when the policies let the request's user do `action` in `tenant`, the request's site,
 * else throws 401, 403, or 404 for an entry that does not exist.
 */
export async function allow(
  event: HamurEvent,
  tenant: string,
  action: CmsAction,
  target: CmsTarget = {},
): Promise<void> {
  try {
    await authorize(event, action, resourceOf(tenant, target), optionsOf(action, target))
  } catch (error) {
    if (target.id !== undefined && isHamurError(error) && error.status === 404)
      throw createError({ status: 404, message: `${target.collection}/${target.id} does not exist` })
    throw error
  }
}

/** `allow` as an answer. */
export const allows = (
  event: HamurEvent,
  tenant: string,
  action: CmsAction,
  target: CmsTarget = {},
): Promise<boolean> => can(event, action, resourceOf(tenant, target), optionsOf(action, target))

/** The `SITE_ACTIONS` the request's user may do. */
export async function siteActions(event: HamurEvent, tenant: string): Promise<CmsAction[]> {
  const allowed = await Promise.all(SITE_ACTIONS.map((action) => allows(event, tenant, action)))
  return SITE_ACTIONS.filter((_, index) => allowed[index])
}
