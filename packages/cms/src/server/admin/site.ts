import { getRequestURL, useSiteConfig, type HamurEvent } from "hamur/server"
import { listedRequestHost } from "hamur/server/internal"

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
