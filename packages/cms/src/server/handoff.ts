import {
  consumeAuthToken,
  createAuthToken,
  getUserSession,
  replaceUserSession,
  requireUserSession,
} from "@hamur/auth/server"
import type { User } from "@hamur/auth"
import { createError, isHamurError, siteOfTenant, useSiteConfig, type HamurEvent } from "hamur/server"

/** The purpose of the one-time token that signs a user in to a tenant's admin from the base host. */
export const HANDOFF = "cms-handoff"
const TTL = 60

const used = () =>
  createError({
    status: 400,
    message: "This sign-in link is used or expired. Open the site's admin again from your account.",
  })

/**
 * The address on `tenant`'s own host that signs the session's user in to its admin: `<origin><admin>/handoff?token=…`, with a
 * token of 60 seconds that opens once. `admin` is the admin's path with `app.baseURL` before it.
 */
export async function handoffURL(event: HamurEvent, tenant: string, admin: string): Promise<string> {
  const { user } = await requireUserSession(event)
  const site = await siteOfTenant(tenant)
  if (!site?.url) throw createError({ status: 404 })
  const token = await createAuthToken(event, { purpose: HANDOFF, data: { tenant, user }, ttl: TTL })
  return `${new URL(site.url).origin}${admin}/handoff?token=${encodeURIComponent(token)}`
}

/**
 * `<admin>/handoff?token=…`: spends the token and makes this tenant's session for its user, then sends the browser to the admin. A
 * used or expired token, or one made for another tenant, answers 400. A session this tenant refuses is cleared first, so the link
 * still signs in.
 */
export async function answerHandoff(event: HamurEvent, admin: string): Promise<Response> {
  await getUserSession(event).catch((error: unknown) => {
    if (!isHamurError(error) || error.status !== 401) throw error
  })
  let data: unknown
  try {
    data = await consumeAuthToken(event, event.url.searchParams.get("token") ?? "", HANDOFF)
  } catch (error) {
    if (isHamurError(error) && error.status === 400) throw used()
    throw error
  }
  const { tenant, user } = (typeof data === "object" && data !== null ? data : {}) as {
    tenant?: unknown
    user?: unknown
  }
  if (tenant !== useSiteConfig(event).tenant || typeof user !== "object" || user === null) throw used()
  await replaceUserSession(event, { user: user as User })
  return new Response(null, { status: 303, headers: { location: admin, "cache-control": "no-store" } })
}
