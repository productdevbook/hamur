import { getRequestURL, siteOfTenant, useSiteConfig, type HamurEvent } from "hamur/server"
import { BASE_TENANT, listedRequestHost, publicOrigin } from "hamur/server/internal"

/**
 * The request's site as an invite names and links it. Its origin is the one of `site.url`, of a tenant or of `app.origin`, or a host
 * `server.allowedHosts` names: a link that holds a token never goes to whatever host a request names.
 */
export function inviteSite(event: HamurEvent): { origin?: string; name: string } {
  const { url, name } = useSiteConfig(event)
  const own = url === undefined ? getRequestURL(event) : new URL(url)
  const known = url !== undefined || import.meta.dev || listedRequestHost(event, own.hostname)
  return { ...(known ? { origin: own.origin } : {}), name: name ?? own.host }
}

/** The site of `id` as the list of the user's sites names and links it; the base site is at the public origin when it has no `url`. */
export async function siteById(event: HamurEvent, id: string): Promise<{ name?: string; url?: string } | undefined> {
  const site = await siteOfTenant(id)
  if (!site) return undefined
  const url = site.url ?? (id === BASE_TENANT ? publicOrigin(event) : undefined)
  return { ...(site.name === undefined ? {} : { name: site.name }), ...(url === undefined ? {} : { url }) }
}
