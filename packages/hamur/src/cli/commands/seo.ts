import { codedDiagnostic } from "../diagnostic.ts"
import { auditSite, formatAudit } from "../seo-audit.ts"
import { CliError, defineCommand } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

/** `hamur seo audit` reads the prerendered HTML only; no module, no network. */
export const seo = defineCommand({
  name: "seo",
  summary: "Audit the prerendered HTML of a built site (hamur seo audit)",
  usage: "hamur seo audit [root] [--strict] [--debug]",
  positional: "root",
  positionals: 2,
  subcommands: ["audit"],
  rootOf: (positionals) => positionals[1],
  options: { strict: { type: "boolean" } },
  async run({ positionals, values, out }) {
    const [command = "", ...rest] = positionals
    if (command !== "audit")
      throw new CliError(
        "HAMUR_E0073",
        diagnostic("HAMUR_E0073", { group: "seo", sub: command ? ` ${command}` : "", commands: "audit" }),
      )
    const root = rest[0] ?? "."
    const report = await auditSite(root)
    if (!report) throw new CliError("HAMUR_E0074", diagnostic("HAMUR_E0074", {}))
    for (const finding of report.findings)
      out.diagnostic(codedDiagnostic(finding.code, finding.message, finding.file, root))
    out.result({ pages: report.pages })
    out.summary(`${report.pages} page${report.pages === 1 ? "" : "s"}`)
    out.detail(formatAudit(report))
    return values.strict === true && report.findings.length > 0 ? 1 : 0
  },
})
