import { auditSite, formatAudit } from "../seo-audit.ts"
import { CliError, type Command } from "../types.ts"

/** `hamur seo audit` reads the prerendered HTML only; no module, no network. */
export const seo: Command = {
  name: "seo",
  summary: "Audit the prerendered HTML of a built site (hamur seo audit)",
  usage: "hamur seo audit [root] [--strict] [--json] [--debug]",
  positional: "root",
  positionals: 2,
  options: { strict: { type: "boolean" }, json: { type: "boolean" } },
  async run({ positionals, values, out }) {
    const [command = "", ...rest] = positionals
    if (command !== "audit")
      throw new CliError("HAMUR_E0073", `Unknown command "hamur seo${command ? ` ${command}` : ""}"; use audit`)
    const report = await auditSite(rest[0] ?? ".")
    if (!report) throw new CliError("HAMUR_E0074", "No prerendered HTML in .output/public; run hamur generate first")
    out(values.json === true ? JSON.stringify(report, null, 2) : formatAudit(report))
    return values.strict === true && report.findings.length > 0 ? 1 : 0
  },
}
