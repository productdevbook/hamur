/** The `session` mount as the single-use check sees it; `undefined` when there is none. */
export type SingleUseMount = { driver: string; encrypt: boolean } | undefined

const ATOMIC = ["redis", "db", "sqlite"]
const IN_PROCESS = ["memory", "fs"]
const ONE_PROCESS_PRESETS = ["bun", "node"]
const FIX = "mount storage.session on redis, db or sqlite"

/** The `@hamur/auth/server` names whose single use counts on the `session` mount: the passkey handlers' challenges, the tokens and the TOTP codes. */
export const SINGLE_USE_NAMES = ["webAuthnRegister", "webAuthnAuthenticate", "consumeAuthToken", "verifyTotp"] as const
export type SingleUseName = (typeof SINGLE_USE_NAMES)[number]

const WHAT: Record<SingleUseName, string> = {
  webAuthnRegister: "challenges",
  webAuthnAuthenticate: "challenges",
  consumeAuthToken: "tokens",
  verifyTotp: "TOTP codes",
}

/** Why `name`'s single-use challenges, tokens or TOTP codes cannot count on `mount`, or `undefined` when they can. */
export function singleUseProblem(
  mount: SingleUseMount,
  at: { name: SingleUseName; preset: string; dev: boolean },
): string | undefined {
  const what = WHAT[at.name]
  if (!mount)
    return `@hamur/auth: ${at.name} needs the session storage mount for single-use ${what}; set storage.session`
  if (mount.encrypt)
    return `@hamur/auth: single-use ${what} need an atomic increment; the "session" mount has encrypt, whose increment is not atomic; ${FIX}`
  if (ATOMIC.includes(mount.driver)) return undefined
  if (IN_PROCESS.includes(mount.driver) && (at.dev || ONE_PROCESS_PRESETS.includes(at.preset))) return undefined
  return `@hamur/auth: single-use ${what} need an atomic increment; the "session" mount uses ${mount.driver} on the ${at.preset} preset; ${FIX}`
}

/** The driver of a `session` mount that counts single use in one process only, for the warning at start. */
export function inProcessDriver(mount: SingleUseMount): string | undefined {
  return mount && !mount.encrypt && IN_PROCESS.includes(mount.driver) ? mount.driver : undefined
}

export const inProcessWarning = (driver: string): string =>
  `@hamur/auth: single-use tokens and challenges count on the "session" mount (${driver}) in this process only; run one process, or ${FIX}`
