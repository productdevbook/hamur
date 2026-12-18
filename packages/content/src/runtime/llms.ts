/** A page as `llms.txt` lists it. */
export interface LlmsEntry {
  path: string
  title?: string | undefined
  description?: string | undefined
}

/** A section of `llms.txt`: its heading and the pages it lists, in order. */
export interface LlmsSection {
  title: string
  entries: readonly LlmsEntry[]
}

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim()

const linkText = (text: string): string => oneLine(text).replace(/[[\]]/g, "\\$&")

/** An absolute URL of a page: `site.url`, `app.baseURL` and the entry's path. */
export const pageUrl = (origin: string, baseURL: string, path: string): string =>
  `${origin}${baseURL.replace(/\/$/, "")}${path}`

/** The llmstxt.org file. */
export function llmsText(
  llms: { title: string; description?: string | undefined },
  sections: readonly LlmsSection[],
  origin: string,
  baseURL: string,
): string {
  const lines = [`# ${oneLine(llms.title)}`, ""]
  if (llms.description) lines.push(`> ${oneLine(llms.description)}`, "")
  for (const section of sections) {
    lines.push(`## ${oneLine(section.title)}`, "")
    for (const entry of section.entries) {
      const description = entry.description ? `: ${oneLine(entry.description)}` : ""
      lines.push(`- [${linkText(entry.title ?? entry.path)}](${pageUrl(origin, baseURL, entry.path)})${description}`)
    }
    lines.push("")
  }
  return `${lines.join("\n").trimEnd()}\n`
}

/** Every listed page's source joined by a rule. */
export const llmsFullText = (sources: readonly string[]): string => `${sources.join("\n\n---\n\n")}\n`
