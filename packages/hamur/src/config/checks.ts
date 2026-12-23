import { isEnvRef } from "../shared/env-ref.ts"
import { suggest } from "../shared/suggest.ts"

export function show(value: unknown): string {
  if (value === undefined) return "undefined"
  if (typeof value === "number") return String(value)
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value)
  if (typeof value === "function") return "a function"
  return Array.isArray(value) ? "an array" : typeof value === "object" ? "an object" : String(value)
}

/** A value as JSON where it is one (`{}`, `[]`), else as `show` writes it. */
export function showJson(value: unknown): string {
  if (!Array.isArray(value) && !isObject(value)) return show(value)
  try {
    return JSON.stringify(value) ?? show(value)
  } catch {
    return show(value)
  }
}

export function list(values: readonly (string | number)[]): string {
  const quoted = values.map((value) => JSON.stringify(value))
  return quoted.length > 1 ? `${quoted.slice(0, -1).join(", ")} or ${quoted.at(-1)}` : quoted.join("")
}

export const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
export const isInteger = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value)

export function checkBoolean(path: string, value: unknown, problems: string[]): void {
  if (value !== undefined && typeof value !== "boolean") problems.push(`${path} must be a boolean (got ${show(value)})`)
}

export const quoted = (values: readonly unknown[]): string => values.map((value) => JSON.stringify(value)).join(", ")

/** One problem per key of `value` outside `keys`, naming the key to write. */
export function unknownKeys(path: string, value: object, keys: readonly string[], problems: string[]): void {
  for (const [name, given] of Object.entries(value)) {
    if (given === undefined || keys.includes(name)) continue
    const near = suggest(name, keys)
    const written = keys.length > 1 ? `${keys.slice(0, -1).join(", ")} or ${keys.at(-1)}` : keys.join("")
    problems.push(
      `${path} has no key ${JSON.stringify(name)}; ${near === undefined ? `use ${written}` : `did you mean ${JSON.stringify(near)}?`}`,
    )
  }
}

/** The keys other tools set a redirect's status with, and what to write for each. */
const FOREIGN_STATUS: Record<string, (value: unknown) => string> = {
  permanent: () => "status: 308",
  statusCode: (value) => `status: ${show(value)}`,
}

/** `unknownKeys` of a redirect. */
export function redirectKeyProblems(
  path: string,
  { ...redirect }: Record<string, unknown>,
  keys: readonly string[],
  problems: string[],
): void {
  for (const [name, written] of Object.entries(FOREIGN_STATUS)) {
    if (!Object.hasOwn(redirect, name)) continue
    problems.push(`${path} has no key "${name}"; write ${written(redirect[name])}`)
    delete redirect[name]
  }
  unknownKeys(path, redirect, keys, problems)
}

/** The value at the dotted `path` of `root`; `undefined` where a step is not an object. */
export const valueAt = (root: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((value, key) => (isObject(value) ? value[key] : undefined), root)

export const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/
const HOST_NAME = /^\.?[a-z\d_-]+(?:\.[a-z\d_-]+)*$/i

export function originOf(value: unknown): string {
  try {
    const { origin } = new URL(String(value))
    if (origin !== "null") return origin
  } catch {}
  return "https://admin.example.com"
}

export const isOrigin = (value: unknown): boolean => typeof value === "string" && originOf(value) === value

export const isHttpUrl = (value: unknown): boolean => {
  if (typeof value !== "string") return false
  try {
    return ["http:", "https:"].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

/** A boolean or an object with only `keys`; the object is returned for its own checks. */
export function switchObject(
  path: string,
  value: unknown,
  keys: readonly string[],
  problems: string[],
): Record<string, unknown> | undefined {
  if (value === undefined || typeof value === "boolean") return undefined
  if (!isObject(value)) {
    problems.push(`${path} must be a boolean or { ${keys.map((key) => `${key}?`).join(", ")} } (got ${show(value)})`)
    return undefined
  }
  for (const key of Object.keys(value)) if (!keys.includes(key)) problems.push(`${path}.${key} is not an option`)
  return value
}

export function checkPath(path: string, value: unknown, problems: string[]): void {
  if (value !== undefined && !(typeof value === "string" && value.startsWith("/")))
    problems.push(`${path} must be a path starting with "/" (got ${show(value)})`)
}

/** `true` or a list of host names, a leading `.` matching every subdomain. */
export function allowedHostsProblems(path: string, value: unknown, problems: string[]): void {
  if (value === undefined || value === true) return
  if (!(Array.isArray(value) && value.every((entry) => typeof entry === "string" && entry.length > 0)))
    return void problems.push(`${path} must be true or an array of host names (got ${show(value)})`)
  for (const entry of value)
    if (!HOST_NAME.test(entry))
      problems.push(`${path} entry ${show(entry)} must be a host name, such as "a.example.com" or ".example.com"`)
}

/** The form an option took before `env("NAME")`: an object whose one key is `runtimeConfig`, holding a string. */
export const isRemovedSecret = (value: unknown): boolean =>
  isObject(value) && Object.keys(value).length === 1 && typeof value.runtimeConfig === "string"

/** A secret option: the text, or `env("NAME")`; the removed `{ runtimeConfig }` form is reported once by `removedSecretProblems`. */
export const isSecretOption = (value: unknown): boolean =>
  isEnvRef(value) || isRemovedSecret(value) || (typeof value === "string" && value !== "")
