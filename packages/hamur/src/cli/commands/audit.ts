import { codedDiagnostic } from "../diagnostic.ts"
import { auditSite, formatAudit } from "../audit/index.ts"
import { defineCommand } from "../types.ts"

/** Reads the output of the last build only: no module and no config; a request with `--network` alone. */
export const audit = defineCommand({
  name: "audit",
  summary: "Audit the prerendered pages of a built site: search engines, accessibility and loading",
  usage: "hamur audit [root] [--rules <list>] [--network] [--strict] [--debug]",
  positional: "root",
  options: { rules: { type: "string" }, network: { type: "boolean" }, strict: { type: "boolean" } },
  async run({ root, values, out }) {
    const report = await auditSite(root, { rules: values.rules, network: values.network })
    for (const finding of report.findings)
      out.diagnostic(codedDiagnostic(finding.code, finding.message, finding.file, root))
    out.result({ pages: report.pages, rules: report.rules, urls: report.urls })
    out.summary(`${report.pages} page${report.pages === 1 ? "" : "s"}`)
    out.detail(formatAudit(report))
    return values.strict === true && report.findings.length > 0 ? 1 : 0
  },
})
