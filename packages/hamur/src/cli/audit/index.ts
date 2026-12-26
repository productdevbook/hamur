import { readdir } from "node:fs/promises"
import { join, relative } from "node:path"
import type { BuildReport } from "../../build/route-report.ts"
import type { RoutesManifest } from "../../build/routes-manifest.ts"
import { createRouter, expandOptional } from "../../router/index.ts"
import {
  auditRules,
  PERF_RULES,
  SEO_RULES,
  selectAuditRules,
  unknownAuditRule,
  type AuditRule,
} from "../../shared/audit-rules.ts"
import { diagnostic, type DiagnosticCode } from "../../shared/diagnostics/index.ts"
import { CliError } from "../types.ts"
import { perfFindings } from "./perf.ts"
import { scan, type Page } from "./scan.ts"
import { seoFindings } from "./seo.ts"

export interface AuditFinding {
  rule: AuditRule
  code: DiagnosticCode
  /** The page's path, or a route's pattern. */
  path: string
  message: string
  /** The page's source file from `.hamur/routes.json`, relative to the root; none without the manifest or a match. */
  file?: string
}

export type AddFinding = (rule: AuditRule, code: DiagnosticCode, path: string, message: string) => void

export interface AuditReport {
  pages: number
  findings: AuditFinding[]
  /** The rules that ran, in the order their findings are listed. */
  rules: AuditRule[]
  /** The third-party URLs read. */
  urls: number
  /** The third-party URLs the pages name and, without `network`, nothing read. */
  unread: number
}

export interface AuditOptions {
  /** The value of `--rules`; without it `audit.rules` of the build decides, else every rule runs. */
  rules?: string
  network?: boolean
}

function pagePath(file: string): string {
  const path = `/${file.replace(/\.html$/, "")}`
  return path === "/index" ? "/" : path.endsWith("/index") ? path.slice(0, -"/index".length) : path
}

/** The files below `dir` relative to it with `/` separators, sorted; none when it does not exist. */
async function filesBelow(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  return entries
    .filter((entry) => !entry.isDirectory())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).replaceAll("\\", "/"))
    .sort()
}

/** The source file of a route's pattern, or of the page whose pattern matches a path, as the router matches; none for a path no page matches. */
async function pageSources(root: string): Promise<(path: string) => string | undefined> {
  const manifest = (await Bun.file(join(root, ".hamur/routes.json"))
    .json()
    .catch(() => undefined)) as RoutesManifest | undefined
  if (!Array.isArray(manifest?.pages)) return () => undefined
  const patterns = new Map<string, string>()
  const router = createRouter<string>()
  for (const { path, file } of manifest.pages) {
    patterns.set(path, file)
    try {
      for (const pattern of expandOptional(path)) router.insert(pattern, file)
    } catch {}
  }
  return (path) => patterns.get(path) ?? router.match(path)?.data
}

/** The rules `--rules` names; throws for a name that is neither a group nor a rule. */
function flagRules(value: string): Set<AuditRule> {
  const entries = value.split(",").map((entry) => entry.trim())
  for (const entry of entries) {
    const name = unknownAuditRule(entry)
    if (name !== undefined)
      throw new CliError(
        "HAMUR_E0282",
        diagnostic("HAMUR_E0282", { subject: "--rules", name, rules: auditRules().join(", ") }),
      )
  }
  return selectAuditRules(entries)
}

async function buildReport(root: string): Promise<BuildReport> {
  const refuse = (problem: string) => new CliError("HAMUR_E0284", diagnostic("HAMUR_E0284", { problem }))
  const file = Bun.file(join(root, ".output/report.json"))
  if (!(await file.exists())) throw refuse("is missing")
  const report = (await file.json().catch(() => undefined)) as Partial<BuildReport> | undefined
  if (!report) throw refuse("is not valid JSON")
  if (!report.audit || !report.routes) throw refuse("was written by an earlier version of Hamur")
  return report as BuildReport
}

/** `app.baseURL` of the build, which the paths of a sitemap start with and a page's path does not; `/` without a report. */
async function builtBaseURL(root: string): Promise<string> {
  const file = Bun.file(join(root, ".output/report.json"))
  const report = (await file.json().catch(() => undefined)) as Partial<BuildReport> | undefined
  return report?.audit?.baseURL ?? "/"
}

/** The selected rules over every prerendered page of `<root>/.output/public`; reads files only, and with `network` asks the third-party URLs the pages name. */
export async function auditSite(root: string, options: AuditOptions = {}): Promise<AuditReport> {
  const named = options.rules === undefined ? undefined : flagRules(options.rules)
  const publicDir = join(root, ".output/public")
  const files = await filesBelow(publicDir)
  const pages: Page[] = []
  for (const file of files) {
    if (!file.endsWith(".html") || file === "200.html" || file === "404.html") continue
    const page = scan(pagePath(file), await Bun.file(join(publicDir, file)).text())
    if (!page.redirect) pages.push(page)
  }
  if (!pages.length) throw new CliError("HAMUR_E0074", diagnostic("HAMUR_E0074", {}))
  const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
  pages.sort((a, b) => compare(a.path, b.path))

  const perf = (rules: ReadonlySet<AuditRule>) => PERF_RULES.some((rule) => rules.has(rule))
  const report = named === undefined || perf(named) ? await buildReport(root) : undefined
  const rules = named ?? selectAuditRules(report!.audit.rules ?? [])
  const network = options.network === true

  const findings: AuditFinding[] = []
  const add: AddFinding = (rule, code, path, message) => {
    if (rules.has(rule)) findings.push({ rule, code, path, message })
  }
  if (SEO_RULES.some((rule) => rules.has(rule))) await seoFindings(pages, publicDir, await builtBaseURL(root), add)
  const read =
    report && perf(rules)
      ? await perfFindings({ pages, publicDir, files: new Set(files), report, rules, network }, add)
      : { urls: 0, unread: 0 }

  const order = auditRules()
  findings.sort((a, b) => compare(a.path, b.path) || order.indexOf(a.rule) - order.indexOf(b.rule))
  const fileOf = await pageSources(root)
  for (const finding of findings) {
    const file = fileOf(finding.path)
    if (file !== undefined) finding.file = file
  }
  const ran = (rule: AuditRule): boolean =>
    rules.has(rule) &&
    (network || !rule.startsWith("third-party-")) &&
    (rule !== "first-load-js" || report?.audit.firstLoad !== undefined)
  return { pages: pages.length, findings, rules: order.filter(ran), ...read }
}

export function formatAudit({ pages, findings, unread }: AuditReport): string {
  return [
    `hamur audit: ${pages} page${pages === 1 ? "" : "s"}, ${findings.length} finding${findings.length === 1 ? "" : "s"}`,
    ...findings.map((finding) => finding.message),
    ...(unread === 0
      ? []
      : [
          unread === 1
            ? "1 third-party URL not read; --network reads its cache lifetime"
            : `${unread} third-party URLs not read; --network reads their cache lifetimes`,
        ]),
  ].join("\n")
}
