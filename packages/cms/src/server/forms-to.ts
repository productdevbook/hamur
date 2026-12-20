import { createError, type HamurEvent } from "hamur/server"
import { BASE_TENANT } from "hamur/server/internal"
import { mayReadForms } from "./admin/access.ts"
import { addressOf, isMailAddress, knownUsers } from "./admin/invites.ts"
import type { AdminDeps } from "./admin/types.ts"
import { sharedOf } from "./shared.ts"

/** The `settings.formsTo` of a site, the address the messages of its forms are mailed to; `undefined` without one. */
export const formsToOf = ({ formsTo }: Readonly<Record<string, unknown>>): string | undefined =>
  isMailAddress(formsTo) ? formsTo : undefined

/** A `formsTo` as a save stores it, `""` for the `null` that asks for no mail, or the 422. */
export function checkFormsTo(value: unknown): string {
  if (value === null) return ""
  if (isMailAddress(value)) return value
  throw createError({
    status: 422,
    message: `settings.formsTo must be one address, such as "ada@example.com", or null (got ${JSON.stringify(value)})`,
  })
}

/**
 * Whether the forms of the request's site may mail `address`. With tenants a site is anyone's, who could send what they write to any mailbox
 * from the app's own sender, so it is the verified email of a member who may read the messages; without tenants it is any address.
 */
export async function takesFormMail(event: HamurEvent, deps: AdminDeps, address: string): Promise<boolean> {
  const tenant = deps.tenant(event)
  if (!deps.tenancy && tenant === BASE_TENANT) return true
  const members = await sharedOf(deps.db()).sql<{
    user_id: string
  }>`SELECT user_id FROM cms_memberships WHERE tenant_id = ${tenant}`
  const users = await knownUsers(
    deps,
    members.map(({ user_id }) => user_id),
  )
  for (const { id, email, emailVerified } of users.values())
    if (emailVerified === true && email !== undefined && addressOf(email) === addressOf(address))
      if (await mayReadForms(event, tenant, id)) return true
  return false
}

/** The 422 of a save of an address `takesFormMail` refuses. */
export async function refuseFormsTo(event: HamurEvent, deps: AdminDeps, address: string): Promise<void> {
  if (await takesFormMail(event, deps, address)) return
  throw createError({
    status: 422,
    message: `settings.formsTo must be the verified email of a member of this site who may read the messages of its forms (got ${JSON.stringify(address)})${deps.users ? "" : "; set cms.users in hamur.config.ts to a file that gives each user's email and emailVerified"}`,
  })
}
