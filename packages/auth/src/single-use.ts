import type { DiagnosticError } from "hamur/kit"
import { HAMUR_E5103 } from "./diagnostics/HAMUR_E5103.ts"
import { HAMUR_E5122 } from "./diagnostics/HAMUR_E5122.ts"

/** The `session` mount as the single-use check sees it; `undefined` when there is none. */
export type SingleUseMount = { driver: string; encrypt: boolean; evicts?: boolean } | undefined

const ATOMIC = ["redis", "db", "sqlite", "planetscale"]
const IN_PROCESS = ["memory", "fs"]
const ONE_PROCESS_PRESETS = ["bun", "node"]

/** The `@hamur/auth/server` names whose single use counts on the `session` mount: the passkey handlers' challenges, the tokens and the TOTP codes. */
export const SINGLE_USE_NAMES = ["webAuthnRegister", "webAuthnAuthenticate", "consumeAuthToken", "verifyTotp"] as const
export type SingleUseName = (typeof SINGLE_USE_NAMES)[number]

const WHAT: Record<SingleUseName, string> = {
  webAuthnRegister: "challenges",
  webAuthnAuthenticate: "challenges",
  consumeAuthToken: "tokens",
  verifyTotp: "TOTP codes",
}

/** The refusal of `name`'s single-use challenges, tokens or TOTP codes on `mount`, where any other `name` is a module's option that spends tokens, made with the `Fail` class of the caller's entry, or `undefined` when `mount` can count them. */
export function singleUseProblem(
  Fail: typeof DiagnosticError,
  mount: SingleUseMount,
  at: { name: string; preset: string; dev: boolean },
): DiagnosticError | undefined {
  const { name } = at
  const what = Object.hasOwn(WHAT, name) ? WHAT[name as SingleUseName] : "tokens"
  if (!mount) return new Fail(HAMUR_E5122, { name, what })
  if (mount.encrypt) return new Fail(HAMUR_E5103, { name, what, reason: "has encrypt, whose increment is not atomic" })
  if (mount.evicts)
    return new Fail(HAMUR_E5103, {
      name,
      what,
      reason: `uses ${mount.driver} with max or maxBytes, which can drop a count before its ttl`,
    })
  if (ATOMIC.includes(mount.driver)) return undefined
  if (IN_PROCESS.includes(mount.driver) && (at.dev || ONE_PROCESS_PRESETS.includes(at.preset))) return undefined
  return new Fail(HAMUR_E5103, { name, what, reason: `uses ${mount.driver} on the ${at.preset} preset` })
}

/** The driver of a `session` mount that counts single use in one process only, for the warning at start. */
export function inProcessDriver(mount: SingleUseMount): string | undefined {
  return mount && !mount.encrypt && IN_PROCESS.includes(mount.driver) ? mount.driver : undefined
}
