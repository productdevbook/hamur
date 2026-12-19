import { createError, verifySignedURL, type HamurEvent } from "hamur/server"
import { askExport, exportFile, exportPurpose, exportsOf, isExportName, type ListedExports } from "../export.ts"
import { graceEnd, removalOf } from "../purge.ts"
import { onBaseHost } from "./platform.ts"
import { urlOf } from "./shell.ts"
import type { AdminDeps } from "./types.ts"

/** A site the user administered that was deleted and not removed yet, as the page of the user's sites lists it. */
export interface DeletedSite {
  id: string
  name: string
  /** When its rows and media go. */
  removesAt: string
  /** The signed link to the export made at the delete; unset until it is there. */
  exportURL?: string
}

const apiOf = ({ admin }: AdminDeps) => urlOf(admin.baseURL, `${admin.path}/api`)

/** The archives of the request's site. */
export const listExports = (event: HamurEvent, deps: AdminDeps): Promise<ListedExports> =>
  exportsOf(deps.exports!, deps.tenant(event), apiOf(deps))

/** Asks for an archive of the request's site, one at a time. */
export async function makeExport(event: HamurEvent, deps: AdminDeps): Promise<{ name: string }> {
  const { pending } = await listExports(event, deps)
  if (pending !== undefined)
    throw createError({ status: 409, message: "An export of this site is being made; it is listed once it is done" })
  return { name: await askExport(deps.exports!, deps.tenant(event)) }
}

/** The bytes of an archive to whoever holds its link: on the host of its site, or on the base host, where a deleted site has its own. */
export async function answerExport(
  event: HamurEvent,
  deps: AdminDeps,
  tenant: string,
  name: string,
): Promise<Response> {
  if (!deps.exports || !isExportName(name) || !(tenant === deps.tenant(event) || onBaseHost(event, deps)))
    throw createError({ status: 404, message: "Not Found" })
  await verifySignedURL(event, { purpose: exportPurpose(tenant) })
  const response = await deps.exports
    .store()
    .serve(event, exportFile({ tenant, name }), { cacheControl: "private, no-store" })
  response.headers.set("content-disposition", `attachment; filename="${encodeURIComponent(tenant)}-${name}"`)
  return response
}

/** The deleted sites `user` is an admin of, until their days of grace are over, each with the link to its export. */
export async function deletedSites(deps: AdminDeps, user: string): Promise<DeletedSite[]> {
  const { exports, tenancy } = deps
  if (!exports || !tenancy) return []
  const end = graceEnd(tenancy.graceDays, new Date())
  const rows = await deps.db().sql<{
    id: string
    name: string
    deleted_at: unknown
  }>`SELECT t.id, t.name, t.deleted_at FROM cms_memberships m JOIN cms_tenants t ON t.id = m.tenant_id
    WHERE m.user_id = ${user} AND m.role = 'admin' AND t.status = 'deleting' AND t.deleted_at > ${end} ORDER BY t.id`
  return Promise.all(
    rows.map(async ({ id, name, deleted_at }) => {
      const [newest] = (await exportsOf(exports, id, apiOf(deps))).items
      return {
        id,
        name,
        removesAt: removalOf(deleted_at, tenancy.graceDays),
        ...(newest ? { exportURL: newest.url } : {}),
      }
    }),
  )
}
