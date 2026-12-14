import { createError } from "../../app/error.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2246 } from "../../shared/diagnostics/server/HAMUR_E2246.ts"
import { HAMUR_E2247 } from "../../shared/diagnostics/server/HAMUR_E2247.ts"
import { HAMUR_E2248 } from "../../shared/diagnostics/server/HAMUR_E2248.ts"
import { HAMUR_E2250 } from "../../shared/diagnostics/server/HAMUR_E2250.ts"
import type { HamurEvent } from "../event.ts"
import { assertStaticRead, requestHeaders } from "../static-guard.ts"
import { readSecret, type Secret } from "../storage/secrets.ts"
import { digestEqual } from "./digest-equal.ts"

export type BearerTokenOptions =
  { token: Secret | Secret[] } | { verify(token: string, event: HamurEvent): boolean | Promise<boolean> }

/** RFC 6750 §2.1: `b64token`. */
const CREDENTIALS = /^bearer +([A-Za-z0-9\-._~+/]+=*)$/i
const SCHEME = /^bearer(?:\s|$)/i

function fail(event: HamurEvent, status: 400 | 401, challenge: string): never {
  event.response.headers.set("www-authenticate", challenge)
  throw createError({ status, message: status === 400 ? "Bad Request" : "Unauthorized" })
}

/** RFC 6750 §3: the bearer token of the request, compared with `options.token` (every entry, no early exit) or passed to `options.verify`. */
export async function requireBearerToken(event: HamurEvent, options: BearerTokenOptions): Promise<string> {
  const given = options as { token?: Secret | Secret[]; verify?: unknown }
  if (given.verify !== undefined) {
    if (typeof given.verify !== "function") throw new DiagnosticError(HAMUR_E2246, { name: "requireBearerToken" })
    if (given.token !== undefined)
      throw new DiagnosticError(HAMUR_E2247, { name: "requireBearerToken", given: "token" })
  } else if (given.token === undefined || (Array.isArray(given.token) && given.token.length === 0)) {
    throw new DiagnosticError(HAMUR_E2248, {
      name: "requireBearerToken",
      given: "token",
      rule: "a token list must not be empty",
    })
  }
  const expected =
    given.verify === undefined
      ? [given.token as Secret | Secret[]]
          .flat()
          .map((secret, index) => readSecret(secret, `requireBearerToken token[${index}]`))
      : undefined
  if (expected?.some((token) => token === "")) throw new DiagnosticError(HAMUR_E2250, { name: "requireBearerToken" })
  assertStaticRead(event, 'the header "authorization"')
  const header = requestHeaders(event.request).get("authorization")
  if (header === null || !SCHEME.test(header)) return fail(event, 401, "Bearer")
  const token = CREDENTIALS.exec(header)?.[1]
  if (token === undefined) return fail(event, 400, 'Bearer error="invalid_request"')
  let accepted = false
  if (expected) for (const entry of expected) accepted = (await digestEqual(token, entry)) || accepted
  else
    accepted =
      (await (options as { verify(token: string, event: HamurEvent): boolean | Promise<boolean> }).verify(
        token,
        event,
      )) === true
  if (!accepted) return fail(event, 401, 'Bearer error="invalid_token"')
  return token
}
