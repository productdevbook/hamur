/** The one spelling an address is stored, looked up and limited by. */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase()

/** The address a sign-up or a login sends, before its input is checked. */
export const emailOf = (input: unknown): string =>
  normalizeEmail(String((input as { email?: unknown } | undefined)?.email ?? ""))
