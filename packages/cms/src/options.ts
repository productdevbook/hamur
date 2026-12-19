import { DiagnosticError, isEnvRef } from "hamur/kit"
import type { CmsIsolation, CmsOptions, CmsPlan, ResolvedCmsOptions } from "./types.ts"
import { HAMUR_E7101 } from "./diagnostics/HAMUR_E7101.ts"
import { HAMUR_E7103 } from "./diagnostics/HAMUR_E7103.ts"
import { HAMUR_E7104 } from "./diagnostics/HAMUR_E7104.ts"
import { HAMUR_E7105 } from "./diagnostics/HAMUR_E7105.ts"
import { HAMUR_E7106 } from "./diagnostics/HAMUR_E7106.ts"
import { HAMUR_E7107 } from "./diagnostics/HAMUR_E7107.ts"
import { HAMUR_E7108 } from "./diagnostics/HAMUR_E7108.ts"
import { HAMUR_E7109 } from "./diagnostics/HAMUR_E7109.ts"
import { HAMUR_E7111 } from "./diagnostics/HAMUR_E7111.ts"
import { HAMUR_E7112 } from "./diagnostics/HAMUR_E7112.ts"

const KEYS = [
  "connection",
  "admin",
  "users",
  "rebuildHook",
  "tenancy",
  "mixed",
  "search",
  "plans",
  "extensions",
  "themes",
  "retentionDays",
]
const ADMIN_KEYS = ["path", "deployment"]
const TENANCY_KEYS = ["baseDomain", "isolation", "dataDir", "signup", "graceDays", "dnsResolver"]
const MIXED_KEYS = ["maxRows"]
const SEARCH_KEYS = ["collections", "maxBytes"]
const LIMIT_KEYS = ["entries", "mediaBytes", "users", "locales", "requests"] as const
const PLAN_KEYS = [...LIMIT_KEYS, "isolation"]

const HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/

function shown(value: unknown): string {
  if (Array.isArray(value)) return "an array"
  if (typeof value === "function") return "a function"
  if (value === undefined) return "undefined"
  return JSON.stringify(value) ?? String(value)
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const isHttps = (value: unknown): value is string => {
  if (typeof value !== "string") return false
  try {
    return new URL(value).protocol === "https:"
  } catch {
    return false
  }
}

function invalid(subject: string, expected: string, value: unknown): DiagnosticError {
  return new DiagnosticError(HAMUR_E7112, { subject, expected, shown: shown(value) })
}

/** The value at `key` of `input` as an object, `{}` when it is not set; a key of `input` outside `allowed` is a build error. */
function section(
  input: Record<string, unknown>,
  key: string,
  allowed: readonly string[],
  at: string,
): Record<string, unknown> {
  const value = input[key]
  if (value === undefined) return {}
  if (!isObject(value)) throw invalid(`cms.${at}`, "an object", value)
  known(value, allowed, at)
  return value
}

function known(input: Record<string, unknown>, allowed: readonly string[], at = ""): void {
  for (const key of Object.keys(input)) {
    if (!allowed.includes(key)) throw new DiagnosticError(HAMUR_E7101, { key: at ? `${at}.${key}` : key })
  }
}

function positive(subject: string, value: unknown, fallback: number): number
function positive(subject: string, value: unknown): number | undefined
function positive(subject: string, value: unknown, fallback?: number): number | undefined {
  if (value === undefined) return fallback
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1)
    throw new DiagnosticError(HAMUR_E7109, { subject, shown: shown(value) })
  return value
}

/** Ten years; the end of the grace stays a date a database and `Date` can hold. */
const GRACE_MAX = 3650

function graceDays(value: unknown): number {
  const days = positive("cms.tenancy.graceDays", value, 30)
  if (days > GRACE_MAX) throw invalid("cms.tenancy.graceDays", `at most ${GRACE_MAX}`, value)
  return days
}

function strings(subject: string, value: unknown): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string"))
    throw invalid(subject, "an array of strings", value)
  return [...value]
}

function isolation(subject: string, value: unknown): CmsIsolation | undefined {
  if (value === undefined) return undefined
  if (value !== "rows" && value !== "database") throw new DiagnosticError(HAMUR_E7108, { subject, shown: shown(value) })
  return value
}

function resolveTenancy(input: Record<string, unknown>): ResolvedCmsOptions["tenancy"] {
  const value = input.tenancy
  if (value === undefined || value === false) return false
  if (!isObject(value)) throw invalid("cms.tenancy", "false or an object with baseDomain", value)
  known(value, TENANCY_KEYS, "tenancy")
  const { baseDomain } = value
  if (typeof baseDomain !== "string" || !HOST.test(baseDomain))
    throw new DiagnosticError(HAMUR_E7107, { shown: shown(baseDomain) })
  const { dataDir, signup, dnsResolver } = value
  if (dataDir !== undefined && (typeof dataDir !== "string" || dataDir === ""))
    throw invalid("cms.tenancy.dataDir", "a path", dataDir)
  if (signup !== undefined && typeof signup !== "boolean") throw invalid("cms.tenancy.signup", "a boolean", signup)
  if (dnsResolver !== undefined && !isHttps(dnsResolver))
    throw invalid("cms.tenancy.dnsResolver", "an https URL", dnsResolver)
  return {
    baseDomain,
    isolation: isolation("cms.tenancy.isolation", value.isolation) ?? "rows",
    dataDir: (dataDir as string | undefined) ?? ".data/tenants",
    signup: (signup as boolean | undefined) ?? true,
    graceDays: graceDays(value.graceDays),
    ...(dnsResolver === undefined ? {} : { dnsResolver: dnsResolver as string }),
  }
}

function resolvePlans(input: Record<string, unknown>): Record<string, CmsPlan> {
  const value = input.plans
  if (value === undefined) return { free: {} }
  if (!isObject(value)) throw invalid("cms.plans", "an object of plans", value)
  const names = Object.keys(value)
  if (!names.length) throw new DiagnosticError(HAMUR_E7111, {})
  const plans: Record<string, CmsPlan> = {}
  for (const name of names) {
    const plan = value[name]
    const at = `plans.${name}`
    if (!isObject(plan)) throw invalid(`cms.${at}`, "an object of limits", plan)
    known(plan, PLAN_KEYS, at)
    const resolved: CmsPlan = {}
    for (const key of LIMIT_KEYS) {
      const limit = positive(`cms.${at}.${key}`, plan[key])
      if (limit !== undefined) resolved[key] = limit
    }
    const planIsolation = isolation(`cms.${at}.isolation`, plan.isolation)
    if (planIsolation !== undefined) resolved.isolation = planIsolation
    plans[name] = resolved
  }
  return plans
}

/** The checked options with their defaults, or the build error of the first value that is wrong. */
export function resolveOptions(input: CmsOptions | undefined): ResolvedCmsOptions {
  const options = (input ?? {}) as unknown
  if (!isObject(options)) throw invalid("cms", "an object of options", options)
  known(options, KEYS)

  const connection = options.connection ?? "default"
  if (typeof connection !== "string" || connection === "")
    throw invalid("cms.connection", "the name of a connection", connection)

  const admin = section(options, "admin", ADMIN_KEYS, "admin")
  const path = admin.path ?? "/admin"
  if (typeof path !== "string" || !path.startsWith("/") || path.endsWith("/"))
    throw new DiagnosticError(HAMUR_E7103, { shown: shown(path) })
  const deployment = admin.deployment ?? "same"
  if (deployment !== "same" && deployment !== "separate")
    throw new DiagnosticError(HAMUR_E7104, { shown: shown(deployment) })

  const { users } = options
  if (users !== undefined && (typeof users !== "string" || users === "")) throw invalid("cms.users", "a path", users)

  const { rebuildHook } = options
  if (rebuildHook !== undefined) {
    if (!isEnvRef(rebuildHook) && !isHttps(rebuildHook))
      throw new DiagnosticError(HAMUR_E7105, { shown: shown(rebuildHook) })
    if (deployment === "same") throw new DiagnosticError(HAMUR_E7106, {})
  }

  const tenancy = resolveTenancy(options)
  const mixed = section(options, "mixed", MIXED_KEYS, "mixed")
  const search = section(options, "search", SEARCH_KEYS, "search")
  const maxRows = positive("cms.mixed.maxRows", mixed.maxRows, 5000)
  const maxBytes = positive("cms.search.maxBytes", search.maxBytes, 8 * 1024 * 1024)
  const collections = strings("cms.search.collections", search.collections)
  const plans = resolvePlans(options)
  const extensions = strings("cms.extensions", options.extensions)
  const themes = strings("cms.themes", options.themes)
  const retentionDays = positive("cms.retentionDays", options.retentionDays, 30)

  return {
    connection,
    admin: { path, deployment },
    ...(users === undefined ? {} : { users: users as string }),
    ...(rebuildHook === undefined ? {} : { rebuildHook: rebuildHook as ResolvedCmsOptions["rebuildHook"] }),
    tenancy,
    mixed: { maxRows },
    search: { collections, maxBytes },
    plans,
    extensions,
    themes,
    retentionDays,
  }
}
