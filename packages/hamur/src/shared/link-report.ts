export interface LinkFinding {
  page: string
  rule: string
  level: "error" | "warning"
  link: string
  message: string
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`

/** The findings grouped by page in path order, one line each, under a count. */
export function formatLinkFindings(findings: readonly LinkFinding[]): string {
  const pages = new Map<string, LinkFinding[]>()
  for (const finding of findings) pages.set(finding.page, [...(pages.get(finding.page) ?? []), finding])
  const lines = [`link checker: ${plural(findings.length, "finding")} on ${plural(pages.size, "page")}`]
  for (const page of [...pages.keys()].sort()) {
    lines.push(`  ${page}`)
    for (const { level, rule, message } of pages.get(page)!)
      lines.push(`    ${level.padEnd(9)}${rule.padEnd(18)}${message}`)
  }
  return lines.join("\n")
}
