import type { Database } from "@hamur/db"
import { authorize, can, canEach, createError, isHamurError, type EntityRef, type HamurEvent } from "hamur/server"
import { canAs } from "hamur/server/internal"
import { sharedOf } from "../shared.ts"
import type { AdminRole } from "./types.ts"

export type AdminAccess =
  { state: "signed-out" } | { state: "outsider"; user: string } | { state: "member"; user: string }

export const NOT_A_MEMBER = "You are not a member of this site."

/** Whether `user` may use the admin of `tenant`: a row of `cms_memberships`. What a member may do there is `allow`'s. */
export async function adminAccess(db: Database, tenant: string, user: string | undefined): Promise<AdminAccess> {
  if (user === undefined) return { state: "signed-out" }
  const row = await sharedOf(db)
    .first`SELECT user_id FROM cms_memberships WHERE tenant_id = ${tenant} AND user_id = ${user}`
  return row ? { state: "member", user } : { state: "outsider", user }
}

/** The actions asked on the site as a whole, which the shell's navigation follows. */
export const SITE_ACTIONS = [
  "Cms::media",
  "Cms::menus",
  "Cms::redirects",
  "Cms::collections",
  "Cms::users",
  "Cms::settings",
] as const

type SiteAction = (typeof SITE_ACTIONS)[number] | "Cms::read" | "Cms::create" | "Cms::view"

/** The actions of `cms.cedarschema`. */
export type CmsAction =
  | SiteAction
  | "Cms::readDrafts"
  | "Cms::update"
  | "Cms::publish"
  | "Cms::unpublish"
  | "Cms::schedule"
  | "Cms::trash"
  | "Cms::restore"
  | "Cms::delete"

/**
 * What an action is asked on: an entry with `collection` and `id`, else the site; `collection` alone is the one `Cms::create` adds to and `Cms::view` shows,
 * `role` the role `Cms::users` gives or takes, and `media` the id of a file `Cms::media` changes.
 */
export type CmsTarget =
  | { collection?: string; id?: undefined; role?: AdminRole; media?: undefined }
  | { collection: string; id: string; role?: undefined; media?: undefined }
  | { media: string; collection?: undefined; id?: undefined; role?: undefined }

const siteRef = (tenant: string): EntityRef<"Cms::Tenant"> => ({ type: "Cms::Tenant", id: tenant })

function resourceOf(
  tenant: string,
  { collection, id, media }: CmsTarget,
): EntityRef<"Cms::Tenant" | "Cms::Entry" | "Cms::Media"> {
  if (media !== undefined) return { type: "Cms::Media", id: media }
  return id === undefined ? siteRef(tenant) : { type: "Cms::Entry", id: `${collection}/${id}` }
}

/** The scopes of the request's access token, which every action gets as `context.scopes`; none for a session. */
export const scopesOf = (event: HamurEvent): { scopes?: string[] } => {
  const { accessToken } = event.context as { accessToken?: { scopes: string[] } }
  return accessToken ? { scopes: accessToken.scopes } : {}
}

const optionsOf = ({ collection, id, role }: CmsTarget, event?: HamurEvent) => ({
  context: {
    ...(event ? scopesOf(event) : {}),
    ...(collection !== undefined && id === undefined ? { collection } : {}),
    ...(role === undefined ? {} : { role }),
  },
})

/**
 * The one check of every admin route, asked once the body of a write is read, since a client may hold it back: returns when the policies let the request's user do `action` in `tenant`, the request's site,
 * else throws 401, 403, or 404 for an entry or a file that does not exist.
 */
export async function allow(
  event: HamurEvent,
  tenant: string,
  action: CmsAction,
  target: CmsTarget = {},
): Promise<void> {
  try {
    await authorize(event, action, resourceOf(tenant, target), optionsOf(target, event))
  } catch (error) {
    if (target.media !== undefined && isHamurError(error) && error.status === 404)
      throw createError({
        status: 404,
        message: `no file ${JSON.stringify(target.media)} in the media library of this site`,
      })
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
): Promise<boolean> => can(event, action, resourceOf(tenant, target), optionsOf(target, event))

/** `allows` on each of `entries`, in order. */
export const allowsEach = (
  event: HamurEvent,
  tenant: string,
  action: CmsAction,
  entries: ReadonlyArray<{ collection: string; id: string }>,
): Promise<boolean[]> =>
  canEach(
    event,
    action,
    entries.map((entry) => resourceOf(tenant, entry)),
    { context: scopesOf(event) },
  )

/** Whether `user`, who makes no request now, may still invite someone to `tenant` as `role`. */
export const mayInvite = (event: HamurEvent, tenant: string, user: string, role: AdminRole): Promise<boolean> =>
  canAs(event, { type: "Cms::User", id: user }, "Cms::users", siteRef(tenant), optionsOf({ role }))

/** Whether `user`, who makes no request now, may read the messages of the forms of `tenant`. */
export const mayReadForms = (event: HamurEvent, tenant: string, user: string): Promise<boolean> =>
  canAs(event, { type: "Cms::User", id: user }, "Cms::collections", siteRef(tenant), optionsOf({}))

/** `allows` for `user`, who makes no request now, on one entry. */
export const userMay = (
  event: HamurEvent,
  tenant: string,
  user: string,
  action: CmsAction,
  entry: { collection: string; id: string },
): Promise<boolean> =>
  canAs(event, { type: "Cms::User", id: user }, action, resourceOf(tenant, entry), optionsOf(entry))

/** The `SITE_ACTIONS` the request's user may do. */
export async function siteActions(event: HamurEvent, tenant: string): Promise<CmsAction[]> {
  const allowed = await Promise.all(SITE_ACTIONS.map((action) => allows(event, tenant, action)))
  return SITE_ACTIONS.filter((_, index) => allowed[index])
}
