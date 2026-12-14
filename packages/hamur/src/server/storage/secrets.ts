import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2222 } from "../../shared/diagnostics/server/HAMUR_E2222.ts"
import { HAMUR_E2223 } from "../../shared/diagnostics/server/HAMUR_E2223.ts"
import { HAMUR_E2224 } from "../../shared/diagnostics/server/HAMUR_E2224.ts"
import { envValue } from "../../runtime/env.ts"
import { isEnvRef, type EnvRef } from "../../shared/env-ref.ts"

export const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))

/** True when a mount config holds an `env("NAME")` option or `encrypt` (on a layer too), which the build mounts with `mountConfigured`. */
export function readsEnv(options: Record<string, unknown>): boolean {
  const holds = (value: unknown): boolean =>
    isEnvRef(value) ||
    (Array.isArray(value) ? value.some(holds) : isPlainObject(value) && Object.values(value).some(holds))
  return Object.hasOwn(options, "encrypt") || holds(options) || layerWithEncrypt(options) !== undefined
}

/** The id of the first overlay layer (`1`, `2.1`, …) whose config has `encrypt`, which belongs on the mount only. */
export function layerWithEncrypt(options: Record<string, unknown>, path = ""): string | undefined {
  const layers = options.layers
  if (!Array.isArray(layers)) return undefined
  for (const [index, layer] of layers.entries()) {
    if (!isPlainObject(layer)) continue
    const id = path ? `${path}.${index + 1}` : String(index + 1)
    if (Object.hasOwn(layer, "encrypt")) return id
    const below = layer.driver === "overlay" ? layerWithEncrypt(layer, id) : undefined
    if (below !== undefined) return below
  }
  return undefined
}

const typeOf = (value: unknown) =>
  Array.isArray(value) ? "an array" : typeof value === "object" ? "an object" : `a ${typeof value}`

/** 12 intro: an option that holds a secret takes the text or `env("NAME")`, read from the `app/env.ts` values of the server start. */
export type Secret = string | EnvRef<string>

/** A non-empty string from the `app/env.ts` entry `ref` names; `where` names the option that reads it in the error. */
export function readEnvSecret(ref: EnvRef, where: string): string {
  const name = ref["~env"]
  const read = envValue(name)
  if (read === undefined || read === null || read === "")
    throw new DiagnosticError(HAMUR_E2222, { where, name: JSON.stringify(name) })
  if (typeof read !== "string")
    throw new DiagnosticError(HAMUR_E2223, { where, name: JSON.stringify(name), type: typeOf(read) })
  return read
}

export function readSecret(secret: unknown, where: string): string {
  if (typeof secret === "string") return secret
  if (isEnvRef(secret)) return readEnvSecret(secret, where)
  throw new DiagnosticError(HAMUR_E2224, { where })
}
