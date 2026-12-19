import { createError, isHamurError, type HamurEvent } from "hamur/server"
import { BASE_TENANT, listedTenantId } from "hamur/server/internal"
import { isPlatform, offersPlatform } from "./platform.ts"
import type { AdminDeps, AdminRole } from "./types.ts"

/** A site of the signed-in user, as the account menu lists it. */
export interface AdminSite {
  id: string
  name: string
  /** The host its admin opens on. */
  host: string
  role: AdminRole
  /** The site of the request. */
  current: boolean
}

/** The sites `user` is a member of, by id; one that has no address now is left out. */
export async function listSites(event: HamurEvent, deps: AdminDeps, user: string): Promise<AdminSite[]> {
  const rows = await deps.db().sql<{
    tenant_id: string
    role: AdminRole
    name: string | null
    host: string | null
  }>`SELECT m.tenant_id, m.role, t.name, d.host FROM cms_memberships m
    LEFT JOIN cms_tenants t ON t.id = m.tenant_id AND t.status IN ('active', 'suspended')
    LEFT JOIN cms_domains d ON d.tenant_id = t.id AND d.is_primary = 1 AND d.verified_at IS NOT NULL
    WHERE m.user_id = ${user} ORDER BY m.tenant_id`
  const current = deps.tenant(event)
  const sites = await Promise.all(
    rows.map(async ({ tenant_id: id, role, name, host }): Promise<AdminSite | undefined> => {
      const own = { id, role, current: id === current }
      if (id !== BASE_TENANT && !listedTenantId(id))
        return host === null ? undefined : { ...own, name: name ?? id, host }
      const site = await deps.siteOf?.(id)
      return site?.url ? { ...own, name: site.name ?? id, host: new URL(site.url).host } : undefined
    }),
  )
  return sites.filter((site) => site !== undefined)
}

/**
 * The link that signs the request's user in to the admin of site `id`: one of the user's own or, for the platform role on the base host,
 * any. A site that is not there and one the user may not open are the same 404.
 */
export async function openSite(event: HamurEvent, deps: AdminDeps, user: string, id: string): Promise<{ url: string }> {
  const none = () => createError({ status: 404, message: `no site ${JSON.stringify(id)} that you may open` })
  const member = await deps.db().first`SELECT role FROM cms_memberships WHERE tenant_id = ${id} AND user_id = ${user}`
  if (!member && !(offersPlatform(event, deps) && (await isPlatform(deps, user)))) throw none()
  try {
    return { url: await deps.handoff!(event, id) }
  } catch (error) {
    throw isHamurError(error) && error.status === 404 ? none() : error
  }
}
