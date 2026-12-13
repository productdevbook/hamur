import type { DiagnosticError } from "hamur/kit"
import { HAMUR_E5103 } from "hamur/diagnostics/auth/HAMUR_E5103"
import { HAMUR_E5122 } from "hamur/diagnostics/auth/HAMUR_E5122"

/** The `session` mount as the single-use check sees it; `undefined` when there is none. */
export type SingleUseMount = { driver: string; encrypt: boolean } | undefined

const ATOMIC = ["redis", "db", "sqlite"]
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

/** The refusal of `name`'s single-use challenges, tokens or TOTP codes on `mount`, made with the `Fail` class of the caller's entry, or `undefined` when `mount` can count them. */
export function singleUseProblem(
  Fail: typeof DiagnosticError,
  mount: SingleUseMount,
  at: { name: SingleUseName; preset: string; dev: boolean },
): DiagnosticError | undefined {
  const what = WHAT[at.name]
  if (!mount) return new Fail(HAMUR_E5122, { name: at.name, what })
  if (mount.encrypt) return new Fail(HAMUR_E5103, { what, reason: "has encrypt, whose increment is not atomic" })
  if (ATOMIC.includes(mount.driver)) return undefined
  if (IN_PROCESS.includes(mount.driver) && (at.dev || ONE_PROCESS_PRESETS.includes(at.preset))) return undefined
  return new Fail(HAMUR_E5103, { what, reason: `uses ${mount.driver} on the ${at.preset} preset` })
}

/** The driver of a `session` mount that counts single use in one process only, for the warning at start. */
export function inProcessDriver(mount: SingleUseMount): string | undefined {
  return mount && !mount.encrypt && IN_PROCESS.includes(mount.driver) ? mount.driver : undefined
}
