import type { LinkCheckerConfig, LinkRuleId } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6401 } from "../diagnostics/HAMUR_E6401.ts"

export type LinkLevel = "error" | "warning"

export const LINK_RULES: Record<LinkRuleId, LinkLevel> = {
  broken: "error",
  "missing-anchor": "warning",
  redirect: "warning",
  "trailing-slash": "warning",
  "absolute-site-url": "warning",
  "javascript-href": "error",
  "empty-text": "warning",
  "double-slash": "warning",
  uppercase: "warning",
  whitespace: "warning",
  "external-broken": "warning",
}

export interface ResolvedLinkChecker {
  failOnError: boolean
  external: boolean
  report: Array<"json" | "markdown" | "html">
  exclude: string[]
  rules: Partial<Record<LinkRuleId, LinkLevel | false>>
}

const KEYS = ["failOnError", "external", "report", "exclude", "rules"]
const FORMATS = ["json", "markdown", "html"]

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E6401, { text: message })
}

/** `seo.linkChecker`, `true` when unset; `undefined` when it is `false`. */
export function resolveLinkChecker(input: unknown): ResolvedLinkChecker | undefined {
  const base: ResolvedLinkChecker = { failOnError: false, external: false, report: [], exclude: [], rules: {} }
  if (input === undefined || input === true) return base
  if (input === false) return undefined
  if (typeof input !== "object" || input === null || Array.isArray(input))
    fail(`seo.linkChecker must be a boolean or an object (got ${show(input)})`)
  for (const key of Object.keys(input)) if (!KEYS.includes(key)) fail(`seo.linkChecker.${key} is not an option`)
  const { failOnError = false, external = false, report = [], exclude = [], rules = {} } = input as LinkCheckerConfig
  if (typeof failOnError !== "boolean") fail(`seo.linkChecker.failOnError must be a boolean (got ${show(failOnError)})`)
  if (typeof external !== "boolean") fail(`seo.linkChecker.external must be a boolean (got ${show(external)})`)
  if (!Array.isArray(report))
    fail(`seo.linkChecker.report must be an array of "json", "markdown" or "html" (got ${show(report)})`)
  report.forEach((format, index) => {
    if (!FORMATS.includes(format))
      fail(`seo.linkChecker.report[${index}] must be "json", "markdown" or "html" (got ${show(format)})`)
  })
  if (!Array.isArray(exclude))
    fail(`seo.linkChecker.exclude must be an array of route rule patterns (got ${show(exclude)})`)
  exclude.forEach((pattern, index) => {
    if (typeof pattern !== "string" || !pattern.startsWith("/"))
      fail(`seo.linkChecker.exclude[${index}] must be a route rule pattern starting with "/"`)
  })
  if (typeof rules !== "object" || rules === null || Array.isArray(rules))
    fail(`seo.linkChecker.rules must be an object (got ${show(rules)})`)
  for (const [id, level] of Object.entries(rules)) {
    if (!Object.hasOwn(LINK_RULES, id))
      fail(`seo.linkChecker.rules.${id} is not a link rule (have: ${Object.keys(LINK_RULES).join(", ")})`)
    if (level !== "error" && level !== "warning" && level !== false)
      fail(`seo.linkChecker.rules.${id} must be "error", "warning" or false (got ${show(level)})`)
  }
  return { failOnError, external, report: [...report], exclude: [...exclude], rules: { ...rules } }
}
