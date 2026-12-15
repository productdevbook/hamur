import type { ResolvedBlobDriver, Secret } from "./types.ts"
import { DiagnosticError, isEnvRef } from "hamur/kit"
import { DRIVER_NAMES, DRIVERS, S3_SECRETS, type BlobDriverName } from "./table.ts"
import { HAMUR_E5201 } from "./diagnostics/HAMUR_E5201.ts"
import { HAMUR_E5224 } from "./diagnostics/HAMUR_E5224.ts"
import { HAMUR_E5225 } from "./diagnostics/HAMUR_E5225.ts"
import { HAMUR_E5226 } from "./diagnostics/HAMUR_E5226.ts"

export { DRIVERS }

const BINDING = /^[A-Za-z_][A-Za-z0-9_]*$/

export const DEFAULT_FS: Extract<ResolvedBlobDriver, { driver: "fs" }> = { driver: "fs", base: ".data/blob" }
export const DEFAULT_R2: Extract<ResolvedBlobDriver, { driver: "cloudflare-r2" }> = {
  driver: "cloudflare-r2",
  binding: "BLOB",
  base: "",
}

export interface ResolvedBlobOptions {
  /** The configured driver; undefined gives the preset's default. */
  driver?: ResolvedBlobDriver
  dev?: ResolvedBlobDriver
}

function shown(value: unknown): string {
  if (Array.isArray(value)) return "an array"
  if (typeof value === "function") return "a function"
  if (value === undefined) return "undefined"
  return JSON.stringify(value)
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const isSecret = (value: unknown): value is Secret => (typeof value === "string" && value !== "") || isEnvRef(value)

/** `"a", "b" or "c"`. */
const oneOf = (names: readonly string[]): string =>
  `${names
    .slice(0, -1)
    .map((name) => JSON.stringify(name))
    .join(", ")} or ${JSON.stringify(names.at(-1))}`

function resolveDriver(at: string, options: Record<string, unknown>): ResolvedBlobDriver {
  const driver = options.driver
  if (typeof driver !== "string" || !Object.hasOwn(DRIVERS, driver))
    throw new DiagnosticError(HAMUR_E5201, {
      subject: `${at}.driver`,
      expected: oneOf(DRIVER_NAMES),
      shown: shown(driver),
    })
  const { keys } = DRIVERS[driver as BlobDriverName]
  for (const key of Object.keys(options)) {
    if (key !== "driver" && key !== "dev" && !keys.includes(key))
      throw new DiagnosticError(HAMUR_E5224, {
        subject: at,
        name: `${JSON.stringify(key)} on the "${driver}" driver`,
        allowed: keys.join(", "),
      })
  }
  const base = options.base
  if (base !== undefined && typeof base !== "string")
    throw new DiagnosticError(HAMUR_E5201, { subject: `${at}.base`, expected: "a string", shown: shown(base) })
  if (driver === "fs") {
    if (base === "") throw new DiagnosticError(HAMUR_E5225, { subject: `${at}.base`, expected: 'a directory (got "")' })
    return { driver, base: (base as string | undefined) ?? DEFAULT_FS.base }
  }
  if (driver === "cloudflare-r2") {
    const binding = options.binding ?? DEFAULT_R2.binding
    if (typeof binding !== "string" || !BINDING.test(binding))
      throw new DiagnosticError(HAMUR_E5201, {
        subject: `${at}.binding`,
        expected: "a binding name",
        shown: shown(binding),
      })
    return { driver, binding, base: (base as string | undefined) ?? "" }
  }
  const resolved: ResolvedBlobDriver = { driver: "s3", base: (base as string | undefined) ?? "" }
  for (const key of S3_SECRETS) {
    const value = options[key]
    if (value === undefined) continue
    if (!isSecret(value))
      throw new DiagnosticError(HAMUR_E5201, {
        subject: `${at}.${key}`,
        expected: 'a string or env("NAME")',
        shown: shown(value),
      })
    resolved[key] = value
  }
  const hosted = options.virtualHostedStyle
  if (hosted !== undefined && typeof hosted !== "boolean")
    throw new DiagnosticError(HAMUR_E5201, {
      subject: `${at}.virtualHostedStyle`,
      expected: "a boolean",
      shown: shown(hosted),
    })
  if (hosted !== undefined) resolved.virtualHostedStyle = hosted
  return resolved
}

/** The checked options, or the build error of the first value that is wrong. */
export function resolveOptions(input: unknown): ResolvedBlobOptions {
  if (input === undefined) return {}
  if (!isObject(input))
    throw new DiagnosticError(HAMUR_E5201, { subject: "blob", expected: "an object", shown: shown(input) })
  const resolved: ResolvedBlobOptions = {}
  if (input.dev !== undefined) {
    if (!isObject(input.dev))
      throw new DiagnosticError(HAMUR_E5201, { subject: "blob.dev", expected: "an object", shown: shown(input.dev) })
    if (input.dev.dev !== undefined) throw new DiagnosticError(HAMUR_E5226, {})
    resolved.dev = resolveDriver("blob.dev", input.dev)
  }
  if (Object.keys(input).some((key) => key !== "dev")) resolved.driver = resolveDriver("blob", input)
  return resolved
}
