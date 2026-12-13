import { createError } from "../../app/error.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2403 } from "../../shared/diagnostics/server/HAMUR_E2403.ts"
import { HAMUR_E2404 } from "../../shared/diagnostics/server/HAMUR_E2404.ts"
import { HAMUR_E2405 } from "../../shared/diagnostics/server/HAMUR_E2405.ts"
import { HAMUR_E2406 } from "../../shared/diagnostics/server/HAMUR_E2406.ts"
import { HAMUR_E2407 } from "../../shared/diagnostics/server/HAMUR_E2407.ts"
import type { ServerStep } from "../../app/server-function.ts"
import type { HamurEvent } from "../event.ts"
import { assertStaticRead, requestHeaders } from "../static-guard.ts"
import { readSecret, type Secret } from "../storage/secrets.ts"
import { fromBase64Url, toBase64Url } from "./base64url.ts"
import { digestEqual } from "./digest-equal.ts"

type BasicVerify = (username: string, password: string, event: HamurEvent) => boolean | Promise<boolean>

export type BasicAuthOptions = ({ username: string; password: Secret } | { verify: BasicVerify }) & { realm?: string }

const CONTROL = /[\u0000-\u001f\u007f]/

/** RFC 7617 §2: the realm is a quoted string, which has no room for `"` or `\`; a header value holds only Latin-1. */
export function realmProblem(realm: unknown): string | undefined {
  if (typeof realm !== "string") return "must be a string"
  return /["\\]|[^\u0020-\u007e\u00a0-\u00ff]/.test(realm)
    ? 'must not contain ", \\, a control character or a character above U+00FF'
    : undefined
}

function checkOptions(options: BasicAuthOptions, name: string): string {
  const { realm = "Hamur" } = options
  const problem = realmProblem(realm)
  if (problem) throw new DiagnosticError(HAMUR_E2403, { name, problem })
  const given = options as { username?: unknown; password?: unknown; verify?: unknown }
  if (given.verify !== undefined) {
    if (typeof given.verify !== "function") throw new DiagnosticError(HAMUR_E2404, { name })
    if (given.username !== undefined || given.password !== undefined)
      throw new DiagnosticError(HAMUR_E2405, { name, given: "username, password" })
  } else if (
    typeof given.username !== "string" ||
    given.username === "" ||
    given.password === undefined ||
    given.password === ""
  ) {
    throw new DiagnosticError(HAMUR_E2406, { name, given: "username, password", rule: "neither may be empty" })
  } else if (given.username.includes(":")) throw new DiagnosticError(HAMUR_E2407, { name })
  return realm
}

/** RFC 7617 §2: `username:password` from a `Basic` header, decoded as UTF-8 and split at the first colon; `undefined` for anything else. */
function credentialsOf(header: string | null): { username: string; password: string } | undefined {
  const match = /^basic +([A-Za-z0-9+/]+={0,2})$/i.exec(header ?? "")
  if (!match || match[1]!.length % 4 !== 0) return undefined
  const unpadded = match[1]!.replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_")
  const bytes = fromBase64Url(unpadded)
  if (!bytes || toBase64Url(bytes) !== unpadded) return undefined
  let text: string
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    return undefined
  }
  const colon = text.indexOf(":")
  if (colon === -1 || CONTROL.test(text)) return undefined
  return { username: text.slice(0, colon), password: text.slice(colon + 1) }
}

function challenge(event: HamurEvent, realm: string): never {
  event.response.headers.set("www-authenticate", `Basic realm="${realm}", charset="UTF-8"`)
  throw createError({ status: 401, message: "Unauthorized" })
}

/** RFC 7617: HTTP Basic auth. Sets `event.context.basicAuth` and returns it, or throws a 401 with the challenge. */
export async function requireBasicAuth(event: HamurEvent, options: BasicAuthOptions): Promise<{ username: string }> {
  const realm = checkOptions(options, "requireBasicAuth")
  const expected =
    "verify" in options
      ? undefined
      : { username: options.username, password: readSecret(options.password, "requireBasicAuth password") }
  assertStaticRead(event, 'the header "authorization"')
  const given = credentialsOf(requestHeaders(event.request).get("authorization"))
  if (!given) return challenge(event, realm)
  let accepted: boolean
  if (expected) {
    const user = await digestEqual(given.username.normalize("NFC"), expected.username.normalize("NFC"))
    const password = await digestEqual(given.password.normalize("NFC"), expected.password.normalize("NFC"))
    accepted = user && password
  } else accepted = (await (options as { verify: BasicVerify }).verify(given.username, given.password, event)) === true
  if (!accepted) return challenge(event, realm)
  return (event.context.basicAuth = { username: given.username })
}

/** `requireBasicAuth` as a request step, for `defineServer({ middleware })` and `defineMiddleware({ server })`. */
export function basicAuth(options: BasicAuthOptions): ServerStep {
  checkOptions(options, "basicAuth")
  return async ({ event }) => {
    await requireBasicAuth(event, options)
  }
}
