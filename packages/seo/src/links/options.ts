import type { LinkCheckerConfig, LinkRuleId } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6401 } from "../diagnostics/HAMUR_E6401.ts"
import { HAMUR_E6419 } from "../diagnostics/HAMUR_E6419.ts"
import { HAMUR_E6420 } from "../diagnostics/HAMUR_E6420.ts"
import { HAMUR_E6421 } from "../diagnostics/HAMUR_E6421.ts"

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
  "broken-asset": "error",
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

/** `seo.linkChecker`, `true` when unset; `undefined` when it is `false`. */
export function resolveLinkChecker(input: unknown): ResolvedLinkChecker | undefined {
  const base: ResolvedLinkChecker = { failOnError: false, external: false, report: [], exclude: [], rules: {} }
  if (input === undefined || input === true) return base
  if (input === false) return undefined
  if (typeof input !== "object" || input === null || Array.isArray(input))
    throw new DiagnosticError(HAMUR_E6401, {
      subject: "seo.linkChecker",
      expected: "a boolean or an object",
      shown: show(input),
    })
  for (const key of Object.keys(input))
    if (!KEYS.includes(key)) throw new DiagnosticError(HAMUR_E6419, { subject: `seo.linkChecker.${key}` })
  const { failOnError = false, external = false, report = [], exclude = [], rules = {} } = input as LinkCheckerConfig
  if (typeof failOnError !== "boolean")
    throw new DiagnosticError(HAMUR_E6401, {
      subject: "seo.linkChecker.failOnError",
      expected: "a boolean",
      shown: show(failOnError),
    })
  if (typeof external !== "boolean")
    throw new DiagnosticError(HAMUR_E6401, {
      subject: "seo.linkChecker.external",
      expected: "a boolean",
      shown: show(external),
    })
  if (!Array.isArray(report))
    throw new DiagnosticError(HAMUR_E6401, {
      subject: "seo.linkChecker.report",
      expected: 'an array of "json", "markdown" or "html"',
      shown: show(report),
    })
  report.forEach((format, index) => {
    if (!FORMATS.includes(format))
      throw new DiagnosticError(HAMUR_E6401, {
        subject: `seo.linkChecker.report[${index}]`,
        expected: '"json", "markdown" or "html"',
        shown: show(format),
      })
  })
  if (!Array.isArray(exclude))
    throw new DiagnosticError(HAMUR_E6401, {
      subject: "seo.linkChecker.exclude",
      expected: "an array of route rule patterns",
      shown: show(exclude),
    })
  exclude.forEach((pattern, index) => {
    if (typeof pattern !== "string" || !pattern.startsWith("/"))
      throw new DiagnosticError(HAMUR_E6420, {
        subject: `seo.linkChecker.exclude[${index}]`,
        expected: 'a route rule pattern starting with "/"',
      })
  })
  if (typeof rules !== "object" || rules === null || Array.isArray(rules))
    throw new DiagnosticError(HAMUR_E6401, {
      subject: "seo.linkChecker.rules",
      expected: "an object",
      shown: show(rules),
    })
  for (const [id, level] of Object.entries(rules)) {
    if (!Object.hasOwn(LINK_RULES, id))
      throw new DiagnosticError(HAMUR_E6421, { id, LINK_RULES: Object.keys(LINK_RULES).join(", ") })
    if (level !== "error" && level !== "warning" && level !== false)
      throw new DiagnosticError(HAMUR_E6401, {
        subject: `seo.linkChecker.rules.${id}`,
        expected: '"error", "warning" or false',
        shown: show(level),
      })
  }
  return { failOnError, external, report: [...report], exclude: [...exclude], rules: { ...rules } }
}
