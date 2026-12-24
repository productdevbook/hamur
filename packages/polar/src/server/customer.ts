import type { Link } from "./links.ts"
import type { HamurEvent } from "hamur/server"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

/** Who pays, as the app knows them; all but `id` is what the source has there. */
export interface Customer {
  /** The external ID in Polar. */
  id: string
  /** The link, for a user who has the customer of another app of the organization. */
  linked?: Link
  member?: { id: string; email?: unknown; emailVerified?: unknown }
  pays?: boolean
  email?: unknown
  /** `false` for an address that may be another's; left out, the app vouches for it. */
  emailVerified?: unknown
  name?: unknown
}

export interface CustomerSources {
  /** The function of the file in `polar.customer`. */
  customerFile: ((event: HamurEvent) => Promise<unknown>) | undefined
  /** The `user` of the session of `@hamur/auth`, asked where there is no file. */
  sessionUser: ((event: HamurEvent) => Promise<unknown>) | undefined
}

/** The external ID a customer has in Polar. The error does not repeat a wrong one, which may be an email address. */
export function customerId(subject: string, value: unknown): string {
  if (typeof value === "string" && value !== "") return value
  if (Number.isSafeInteger(value)) return String(value)
  throw new DiagnosticError(HAMUR_E7201, {
    subject,
    expected: "a non-empty string or an integer",
    shown: value === "" ? "an empty string" : value === null ? "null" : typeof value,
  })
}

/** Who pays for the request of `event`; `undefined` for a visitor nobody knows. */
export async function requestCustomer(
  event: HamurEvent,
  { customerFile, sessionUser }: CustomerSources,
): Promise<Customer | undefined> {
  const customerOf = (subject: string, found: unknown): Customer | undefined => {
    if (!found) return undefined
    const { id, email, emailVerified, name } = found as Record<string, unknown>
    const buyer: Customer = { id: customerId(subject, id), email, emailVerified, name }
    if (customerFile && typeof found === "object" && "member" in found && found.member !== undefined) {
      const { member, pays } = found as Record<string, unknown>
      if (typeof pays !== "boolean")
        throw new DiagnosticError(HAMUR_E7201, {
          subject: "the pays that polar.customer returns",
          expected: "true or false beside member",
          shown: typeof pays,
        })
      const person = (member ?? {}) as Record<string, unknown>
      buyer.member = {
        id: customerId("the member.id that polar.customer returns", person.id),
        email: person.email,
        emailVerified: person.emailVerified,
      }
      buyer.pays = pays
    }
    return buyer
  }
  if (customerFile) return customerOf("the id that polar.customer returns", await customerFile(event))
  // A request with an access token has no session: its user is on the context.
  const { accessToken, user: tokenUser } = event.context as { accessToken?: unknown; user?: unknown }
  return customerOf("the id of the signed-in user", accessToken ? tokenUser : await sessionUser?.(event))
}
