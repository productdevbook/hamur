import { createError } from "hamur/server"
import { isMailAddress } from "./admin/invites.ts"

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
