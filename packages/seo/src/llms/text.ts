export interface LlmsPage {
  title: string
  url: string
  description?: string
}

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim()

const linkText = (text: string): string => oneLine(text).replace(/[[\]]/g, "\\$&")

/** The llmstxt.org layout, for `content.llms`. */
export function llmsText(
  head: { title: string; description?: string | undefined },
  pages: readonly LlmsPage[],
): string {
  const lines = [`# ${oneLine(head.title)}`, ""]
  if (head.description) lines.push(`> ${oneLine(head.description)}`, "")
  lines.push("## Pages", "")
  for (const page of pages)
    lines.push(`- [${linkText(page.title)}](${page.url})${page.description ? `: ${oneLine(page.description)}` : ""}`)
  return `${lines.join("\n").trimEnd()}\n`
}

/** Every page's Markdown joined by a rule. */
export const llmsFullText = (sources: readonly string[]): string =>
  `${sources.map((source) => source.trimEnd()).join("\n\n---\n\n")}\n`
