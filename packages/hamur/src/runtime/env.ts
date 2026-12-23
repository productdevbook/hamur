import type { EnvEntry } from "../config/env.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { parse } from "../shared/parse.ts"
import { stringify } from "../shared/stringify.ts"
import { envTagId } from "../shared/app-id.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2004 } from "../shared/diagnostics/server/HAMUR_E2004.ts"

/** The variables of `app/env.ts` failed validation; the message lists every bad name. */
export class EnvError extends DiagnosticError {
  override name = "EnvError"
  lines = ""
}

function invalid(problems: readonly string[]): EnvError {
  const lines = problems.map((line) => `  ${line}`).join("\n")
  const error = new EnvError(HAMUR_E2004, { intro: "", lines })
  error.lines = lines
  return error
}

type Checked = { value: unknown } | { issue: string }

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

function check(entry: EnvEntry, value: string | undefined): Checked {
  const { schema } = entry
  if (schema === undefined) return value === undefined ? { issue: "" } : { value }
  if (typeof schema === "function") {
    try {
      return { value: schema(value) }
    } catch (error) {
      return { issue: messageOf(error) }
    }
  }
  const result = (schema as StandardSchemaV1)["~standard"].validate(value)
  if (result instanceof Promise)
    return { issue: "has a schema that validates asynchronously; an env schema must validate synchronously" }
  return result.issues ? { issue: result.issues[0]?.message ?? "is invalid" } : { value: result.value }
}

function got(entry: EnvEntry, value: string): string {
  if (entry.public) return `(got ${JSON.stringify(value)})`
  return `(got a value of ${value.length} character${value.length === 1 ? "" : "s"})`
}

/** A schema's message often repeats its input (`JSON.parse`, valibot's `Received "…"`); a private value never reaches the line. */
function redact(issue: string, entry: EnvEntry, value: string): string {
  if (entry.public || value === "") return issue
  return issue.replaceAll(JSON.stringify(value).slice(1, -1), "***").replaceAll(value, "***")
}

/**
 * Reads and validates `names` from `source`, `default` replacing an unset value. A private value is never
 * printed: a failure reports its length.
 */
export function readEnv(
  entries: Record<string, EnvEntry>,
  names: readonly string[],
  source: Record<string, string | undefined>,
): Record<string, unknown> {
  const values: Record<string, unknown> = {}
  const problems: string[] = []
  for (const name of names) {
    const entry = entries[name] ?? {}
    const raw = Object.hasOwn(source, name) ? source[name] : undefined
    const value = raw ?? entry.default
    const checked = check(entry, value)
    if ("value" in checked) values[name] = checked.value
    else if (value === undefined) problems.push(`${name} is required`)
    else problems.push(`${name} ${redact(checked.issue, entry, value)} ${got(entry, value)}`)
  }
  if (problems.length) throw invalid(problems)
  return values
}

let serverValues: Record<string, unknown> = {}

/** Set once by `#hamur/env/private` with every `app/env.ts` value, static ones included; an env reference reads from it. */
export function setEnvValues(values: Record<string, unknown>): void {
  serverValues = values
}

let reader: ((source: Record<string, string | undefined>) => Record<string, unknown>) | undefined

/** Set by `#hamur/env/private`: reads and validates its non-static entries from another source. */
export function setEnvReader(read: (source: Record<string, string | undefined>) => Record<string, unknown>): void {
  reader = read
}

/** A Workers runtime without `cloudflare:workers` reads the entries again from the first invocation's env. */
export function rereadEnv(source: Record<string, string | undefined>): void {
  if (reader) serverValues = { ...serverValues, ...reader(source) }
}

/** The value of the `app/env.ts` entry `name` read at server start; `undefined` before `#hamur/env/private` loaded. */
export function envValue(name: string): unknown {
  return Object.hasOwn(serverValues, name) ? serverValues[name] : undefined
}

function kindOf(value: unknown): string {
  if (typeof value === "object" && value !== null) return `a ${(value as object).constructor?.name ?? "class instance"}`
  return typeof value === "function" ? "a function" : `a ${typeof value}`
}

/** Each public value goes into every document, so one the payload serializer refuses stops the start, not each request. */
export function checkPublicEnv(values: Record<string, unknown>, names: readonly string[]): void {
  const problems: string[] = []
  for (const name of names) {
    try {
      stringify(values[name], `env.${name}`)
    } catch {
      problems.push(
        `${name}: a public value must be serializable by the payload serializer (got ${kindOf(values[name])})`,
      )
    }
  }
  if (problems.length) throw invalid(problems)
}

/** The public values the server wrote into the document; read once, when `#hamur/env/public` loads in the browser. */
export function documentEnv(): Record<string, unknown> {
  const text = globalThis.document?.getElementById(envTagId())?.textContent
  return text ? ((parse(text) as Record<string, unknown> | undefined) ?? {}) : {}
}
