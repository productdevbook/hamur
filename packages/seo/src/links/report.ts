import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { escapeXml, type LinkFinding } from "hamur/server/internal"

export type ReportFormat = "json" | "markdown" | "html"

const FILES: Record<ReportFormat, string> = {
  json: "link-checker.json",
  markdown: "link-checker.md",
  html: "link-checker.html",
}

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\n/g, " ")

function markdown(findings: LinkFinding[]): string {
  const rows = findings.map(
    ({ page, level, rule, link, message }) => `| ${[page, level, rule, link, message].map(cell).join(" | ")} |`,
  )
  return ["| Page | Level | Rule | Link | Message |", "|---|---|---|---|---|", ...rows, ""].join("\n")
}

function html(pages: number, findings: LinkFinding[]): string {
  const rows = findings.map(
    ({ page, level, rule, link, message }) =>
      `<tr><td>${[page, level, rule, link, message].map(escapeXml).join("</td><td>")}</td></tr>`,
  )
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>Link checker</title><style>body{font:14px system-ui,sans-serif;margin:2rem}table{border-collapse:collapse}td,th{border:1px solid #888;padding:.25rem .5rem;text-align:left}</style></head><body><h1>Link checker</h1><p>${pages} pages, ${findings.length} findings</p><table><thead><tr><th>Page</th><th>Level</th><th>Rule</th><th>Link</th><th>Message</th></tr></thead><tbody>${rows.join("")}</tbody></table></body></html>\n`
}

/** The files of `seo.linkChecker.report` under `<buildDir>/reports/`, never in `.output/`. */
export async function writeReports(
  buildDir: string,
  formats: ReportFormat[],
  pages: number,
  findings: LinkFinding[],
): Promise<void> {
  if (!formats.length) return
  const dir = join(buildDir, "reports")
  await mkdir(dir, { recursive: true })
  for (const format of new Set(formats)) {
    const body =
      format === "json"
        ? `${JSON.stringify({ pages, findings }, null, 2)}\n`
        : format === "markdown"
          ? markdown(findings)
          : html(pages, findings)
    await writeFile(join(dir, FILES[format]), body)
  }
}
