import {
  consumeAuthToken,
  createAuthToken,
  getUserSession,
  replaceUserSession,
  requireUserSession,
} from "@hamur/auth/server"
import type { User } from "@hamur/auth"
import { createError, isHamurError, siteOfTenant, useSiteConfig, type HamurEvent } from "hamur/server"
import { BASE_TENANT, ownRequestURL } from "hamur/server/internal"

/** The purpose of the one-time token that signs a user in to a tenant's admin from the base host. */
export const HANDOFF = "cms-handoff"
const TTL = 60

const used = () =>
  createError({
    status: 400,
    message: "This sign-in link is used or expired. Open the site's admin again from your account.",
  })

/**
 * `referer` is of a page on `host`, a host and port. Under the scheme of `referer`, since behind a proxy that ends TLS the server
 * sees `http:` with `example.com:443`, which a browser writes `https://example.com`.
 */
function openedFrom(referer: string | null, host: unknown): boolean {
  if (referer === null || typeof host !== "string" || !URL.canParse(referer)) return false
  const page = new URL(referer)
  return /^https?:$/.test(page.protocol) && new URL(`${page.protocol}//${host}`).origin === page.origin
}

/**
 * The address on `tenant`'s own host that signs the session's user in to its admin: `<origin><admin>/handoff?token=…`, with a
 * token of 60 seconds that opens once, from a page of the host that asked for it. Only on the base host: a site's admin controls
 * the DNS of its domain and can take a session there, which must open no other site. `admin` is the admin's path with
 * `app.baseURL` before it.
 */
export async function handoffURL(event: HamurEvent, tenant: string, admin: string): Promise<string> {
  if (useSiteConfig(event).tenant !== BASE_TENANT)
    throw createError({ status: 403, message: "A link that opens a site's admin is made on the base host only" })
  const { user } = await requireUserSession(event)
  const site = tenant === BASE_TENANT ? undefined : await siteOfTenant(tenant)
  if (!site?.url) throw createError({ status: 404 })
  const data = { tenant, user, from: ownRequestURL(event).host }
  const token = await createAuthToken(event, { purpose: HANDOFF, data, ttl: TTL })
  return `${new URL(site.url).origin}${admin}/handoff?token=${encodeURIComponent(token)}`
}

/**
 * `<admin>/handoff?token=…`: spends the token and makes this tenant's session for its user, then sends the browser to the admin. A
 * used or expired token, or one made for another tenant, answers 400; a link that no page of the base host opened, 403, since anyone can send
 * a link to a site of their own. A session this tenant refuses is cleared first, so the link still signs in.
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
  const { tenant, user, from } = (typeof data === "object" && data !== null ? data : {}) as {
    tenant?: unknown
    user?: unknown
    from?: unknown
  }
  if (tenant !== useSiteConfig(event).tenant || typeof user !== "object" || user === null) throw used()
  if (!openedFrom(event.request.headers.get("referer"), from))
    throw createError({
      status: 403,
      message:
        "This link was not opened from your list of sites. Open the site's admin from there, or sign in on this site.",
    })
  await replaceUserSession(event, { user: user as User })
  return new Response(null, { status: 303, headers: { location: admin, "cache-control": "no-store" } })
}
