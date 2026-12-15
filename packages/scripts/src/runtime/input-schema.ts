import type { StandardSchemaV1 } from "hamur/server"
import type { ScriptRegistryEntry } from "../types.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6318 } from "../diagnostics/HAMUR_E6318.ts"
import { HAMUR_E6319 } from "../diagnostics/HAMUR_E6319.ts"
import { HAMUR_E6330 } from "../diagnostics/HAMUR_E6330.ts"

/** One key of a registry input: `check` returns what is wrong after the key's name (`"UA-1" is not …`), or nothing. */
export interface InputField {
  required?: boolean
  check(value: unknown): string | undefined
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype

export const shown = (value: unknown): string =>
  typeof value === "string"
    ? JSON.stringify(value)
    : Array.isArray(value)
      ? "an array"
      : value === null
        ? "null"
        : typeof value === "object"
          ? "an object"
          : String(value)

export const text = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? undefined : `must be a non-empty string (got ${shown(value)})`

export const matching = (value: unknown, pattern: RegExp, what: string): string | undefined =>
  text(value) ?? (pattern.test(value as string) ? undefined : `${shown(value)} is not ${what}`)

export const flag = (value: unknown): string | undefined =>
  typeof value === "boolean" ? undefined : `must be a boolean (got ${shown(value)})`

export const record = (value: unknown): string | undefined =>
  isPlainObject(value) ? undefined : `must be an object (got ${shown(value)})`

export const texts = (value: unknown): string | undefined =>
  Array.isArray(value) && value.every((item) => typeof item === "string" && item !== "")
    ? undefined
    : `must be a list of non-empty strings (got ${shown(value)})`

export const httpURL = (value: unknown): string | undefined =>
  text(value) ??
  (/^https?:\/\/[^/]/i.test(value as string) && URL.canParse(value as string)
    ? undefined
    : `${shown(value)} must be an absolute http or https URL`)

export const numericId = (value: unknown): string | undefined =>
  (typeof value === "number" && Number.isSafeInteger(value) && value > 0) ||
  (typeof value === "string" && /^\d+$/.test(value))
    ? undefined
    : `${shown(value)} is not a numeric id`

/** The page's globals, which a vendor's bootstrap reads and writes by name. */
export const globals = (window: Window): Record<string, any> => window as unknown as Record<string, any>

/** `base` with each set value as a query parameter, in order. */
export function withQuery(base: string, params: Record<string, string | undefined>): string {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(params)) if (value !== undefined) query.append(name, value)
  const search = query.toString()
  const joiner = base.includes("?") ? "&" : "?"
  return search ? base + joiner + search : base
}

/** A dataLayer name: an identifier that is no `Object.prototype` key and, in the browser, nothing on `window` but an array. */
export const layerName = (value: unknown): string | undefined => {
  if (!/^[A-Za-z_$][\w$]*$/.test(value as string)) return `${shown(value)} is not a JavaScript identifier`
  const page = typeof window === "undefined" ? undefined : (window as unknown as Record<string, unknown>)
  if (
    (value as string) in Object.prototype ||
    (page !== undefined && (value as string) in page && !Array.isArray(page[value as string]))
  )
    return `${shown(value)} is already on window and is not an array`
  return undefined
}

export const oneOf = (value: unknown, allowed: readonly string[]): string | undefined =>
  allowed.includes(value as string)
    ? undefined
    : `${shown(value)} is not ${allowed
        .map((name) => JSON.stringify(name))
        .join(", ")
        .replace(/, ([^,]*)$/, " or $1")}`

/** A Standard Schema for a registry input, written by Hamur: a plain object of the listed keys. */
export function inputSchema<I>(fields: Record<string, InputField>): StandardSchemaV1<unknown, I> {
  return {
    "~standard": {
      version: 1,
      vendor: "hamur",
      validate(value) {
        if (!isPlainObject(value)) return { issues: [{ message: `must be an object (got ${shown(value)})` }] }
        const names = Object.keys(fields)
        const issues: StandardSchemaV1.Issue[] = []
        for (const key of Object.keys(value)) {
          if (!Object.hasOwn(fields, key))
            issues.push({
              message: names.length
                ? new DiagnosticError(HAMUR_E6330, { subject: key, allowed: names.join(", ") }).text
                : `${key} is not an option; this entry takes none`,
              path: [key],
            })
        }
        for (const [key, field] of Object.entries(fields)) {
          const item = value[key]
          if (item === undefined) {
            if (field.required) issues.push({ message: `${key} is required`, path: [key] })
            continue
          }
          const problem = field.check(item)
          if (problem !== undefined) issues.push({ message: `${key} ${problem}`, path: [key] })
        }
        return issues.length ? { issues } : { value: value as I }
      },
    },
  }
}

/**
 * The input once `entry.schema` accepted it, else the first issue as an `Error` after `label`
 * (`scripts: googleAnalytics.id "UA-1" is not …`, `scripts.registry.plausibleAnalytics.domain is required`).
 */
export function checkEntryInput<I>(entry: ScriptRegistryEntry<I>, input: unknown, label: string): I {
  const result = entry.schema["~standard"].validate(input)
  if (result instanceof Promise) throw new DiagnosticError(HAMUR_E6318, { label })
  const issue = result.issues?.[0]
  if (issue)
    throw new DiagnosticError(HAMUR_E6319, { label, path: issue.path?.length ? "." : " ", message: issue.message })
  return (result as StandardSchemaV1.SuccessResult<I>).value
}
