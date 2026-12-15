/// <reference path="../env.d.ts" />
import { singleUse } from "#hamur/auth/single-use"
import { createError, useStorage, type HamurEvent } from "hamur/server"
import { sealFor, storageMountDriver, unsealFor, DiagnosticError } from "hamur/server/internal"
import { singleUseProblem } from "../single-use.ts"
import { HAMUR_E5110 } from "../diagnostics/HAMUR_E5110.ts"

const DEFAULT_TTL = 900
// the seal purpose is at most 128 characters, 17 of them "hamur-auth-token:"
const PURPOSE = /^[\x21-\x7e]{1,111}$/
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export interface AuthTokenOptions {
  /** What the token is for, such as `"verify-email"` or `"magic-link"`: 1 to 111 visible ASCII characters; only `consumeAuthToken` with the same purpose opens it. */
  purpose: string
  /** What `consumeAuthToken` returns, such as `{ userId, email }`; sealed, so it cannot be read or changed without the app key. */
  data: unknown
  /** Seconds the token stays valid, a positive integer; default 900 (15 minutes). */
  ttl?: number
}

interface Sealed {
  id: string
  ttl: number
  data: unknown
}

const shown = (value: unknown): string => (typeof value === "string" ? JSON.stringify(value) : String(value))

const spent = () => createError({ status: 400, message: "Token expired or already used" })

function sealPurpose(purpose: unknown, name: string): `hamur-auth-token:${string}` {
  if (typeof purpose !== "string" || !PURPOSE.test(purpose))
    throw new DiagnosticError(HAMUR_E5110, {
      subject: `${name} purpose`,
      expected: "1 to 111 visible ASCII characters",
      shown: shown(purpose),
    })
  return `hamur-auth-token:${purpose}` as const
}

const isSealed = (value: unknown): value is Sealed =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as Sealed).id === "string" &&
  ID.test((value as Sealed).id) &&
  Number.isSafeInteger((value as Sealed).ttl) &&
  (value as Sealed).ttl > 0

let singleUseChecked = false

/** At the first call the `session` mount must give an atomic increment. */
async function checkSingleUse(): Promise<void> {
  if (singleUseChecked) return
  const problem = singleUseProblem(DiagnosticError, await storageMountDriver("session"), {
    name: "consumeAuthToken",
    preset: singleUse.preset,
    dev: Boolean(import.meta.dev),
  })
  if (problem) throw problem
  singleUseChecked = true
}

/** A sealed token for one `purpose` that `consumeAuthToken` opens once, within `ttl` seconds; mail it yourself. */
export async function createAuthToken(event: HamurEvent, options: AuthTokenOptions): Promise<string> {
  const purpose = sealPurpose(options?.purpose, "createAuthToken")
  const ttl = options.ttl ?? DEFAULT_TTL
  if (!Number.isSafeInteger(ttl) || ttl <= 0)
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "createAuthToken ttl",
      expected: "a positive integer of seconds",
      shown: shown(ttl),
    })
  const value: Sealed = { id: crypto.randomUUID(), ttl, data: options.data }
  return sealFor(value, { purpose, ttl })
}

/**
 * The `data` of a token `createAuthToken` made for `purpose`, once; a malformed, expired, used or other-purpose token
 * throws 400 `Token expired or already used`. The token is spent before this returns, so call it only when the request is ready to
 * finish (a POST, not the GET a mailed link opens: mail scanners fetch links). Single use counts on the `session` mount (`auth-token:<id>`).
 */
export async function consumeAuthToken<T = unknown>(event: HamurEvent, token: string, purpose: string): Promise<T> {
  const sealedFor = sealPurpose(purpose, "consumeAuthToken")
  await checkSingleUse()
  const sealed = typeof token === "string" ? await unsealFor(token, { purpose: sealedFor }) : undefined
  if (!isSealed(sealed)) throw spent()
  if ((await useStorage("session").increment(`auth-token:${sealed.id}`, 1, { ttl: sealed.ttl })) !== 1) throw spent()
  return sealed.data as T
}
