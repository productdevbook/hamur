import type { ResolvedBlobDriver, Secret } from "./types.ts"
import { DiagnosticError, isEnvRef } from "hamur/kit"

/** Each driver and the presets it runs on (`static` runs the server only at build, on Bun). */
export const DRIVERS: Record<ResolvedBlobDriver["driver"], { presets: string[]; keys: string[] }> = {
  fs: { presets: ["bun", "node", "static"], keys: ["base"] },
  s3: {
    presets: ["bun", "node", "static", "cloudflare", "vercel", "netlify"],
    keys: [
      "bucket",
      "region",
      "endpoint",
      "accessKeyId",
      "secretAccessKey",
      "sessionToken",
      "virtualHostedStyle",
      "base",
    ],
  },
  "cloudflare-r2": { presets: ["cloudflare"], keys: ["binding", "base"] },
}

const SECRETS = ["bucket", "region", "endpoint", "accessKeyId", "secretAccessKey", "sessionToken"] as const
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

function fail(message: string): never {
  throw new DiagnosticError("HAMUR_E5201", message)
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

function resolveDriver(at: string, options: Record<string, unknown>): ResolvedBlobDriver {
  const driver = options.driver
  if (typeof driver !== "string" || !Object.hasOwn(DRIVERS, driver))
    fail(`${at}.driver must be "fs", "s3" or "cloudflare-r2" (got ${shown(driver)})`)
  const { keys } = DRIVERS[driver as ResolvedBlobDriver["driver"]]
  for (const key of Object.keys(options)) {
    if (key !== "driver" && key !== "dev" && !keys.includes(key))
      fail(`${at} has no ${JSON.stringify(key)} on the "${driver}" driver (it takes: ${keys.join(", ")})`)
  }
  const base = options.base
  if (base !== undefined && typeof base !== "string") fail(`${at}.base must be a string (got ${shown(base)})`)
  if (driver === "fs") {
    if (base === "") fail(`${at}.base must be a directory (got "")`)
    return { driver, base: (base as string | undefined) ?? DEFAULT_FS.base }
  }
  if (driver === "cloudflare-r2") {
    const binding = options.binding ?? DEFAULT_R2.binding
    if (typeof binding !== "string" || !BINDING.test(binding))
      fail(`${at}.binding must be a binding name (got ${shown(binding)})`)
    return { driver, binding, base: (base as string | undefined) ?? "" }
  }
  const resolved: ResolvedBlobDriver = { driver: "s3", base: (base as string | undefined) ?? "" }
  for (const key of SECRETS) {
    const value = options[key]
    if (value === undefined) continue
    if (!isSecret(value)) fail(`${at}.${key} must be a string or env("NAME") (got ${shown(value)})`)
    resolved[key] = value
  }
  const hosted = options.virtualHostedStyle
  if (hosted !== undefined && typeof hosted !== "boolean")
    fail(`${at}.virtualHostedStyle must be a boolean (got ${shown(hosted)})`)
  if (hosted !== undefined) resolved.virtualHostedStyle = hosted
  return resolved
}

/** The checked options, or the build error of the first value that is wrong. */
export function resolveOptions(input: unknown): ResolvedBlobOptions {
  if (input === undefined) return {}
  if (!isObject(input)) fail(`blob must be an object (got ${shown(input)})`)
  const resolved: ResolvedBlobOptions = {}
  if (input.dev !== undefined) {
    if (!isObject(input.dev)) fail(`blob.dev must be an object (got ${shown(input.dev)})`)
    if (input.dev.dev !== undefined) fail("blob.dev cannot hold a dev of its own")
    resolved.dev = resolveDriver("blob.dev", input.dev)
  }
  if (Object.keys(input).some((key) => key !== "dev")) resolved.driver = resolveDriver("blob", input)
  return resolved
}
