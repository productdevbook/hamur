import type { HamurEvent } from "hamur/server"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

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
): Promise<string | undefined> {
  if (customerFile) {
    const customer = (await customerFile(event)) as { id?: unknown } | null | undefined
    return customer ? customerId("the id that polar.customer returns", customer.id) : undefined
  }
  // A request with an access token has no session: its user is on the context.
  const { accessToken, user: tokenUser } = event.context as { accessToken?: unknown; user?: unknown }
  const user = (accessToken ? tokenUser : await sessionUser?.(event)) as { id?: unknown } | null | undefined
  return user ? customerId("the id of the signed-in user", user.id) : undefined
}
