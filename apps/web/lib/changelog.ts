import source from "../../../CHANGELOG.md?raw"
import { escapeHtml } from "./html.ts"

export interface Change {
  scope?: string
  /** HTML. */
  text: string
  /** The pull request, or the commit of a change that had none. */
  ref?: { label: string; url: string }
}

export interface Release {
  version: string
  date: string
  /** HTML paragraphs above the first group. */
  summary: string[]
  groups: { title: string; changes: Change[] }[]
  /** HTML paragraphs below the groups. */
  notes: string[]
  compare?: string
}

const inline = (text: string): string =>
  escapeHtml(text)
    .split(/(`[^`]+`)/)
    .map((part) =>
      part.startsWith("`")
        ? `<code>${part.slice(1, -1)}</code>`
        : part
            .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" rel="noreferrer">$1</a>')
            .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
            .replace(/(^|\s)(https:\/\/[^\s<]+[^\s<.,])/g, '$1<a href="$2" rel="noreferrer">$2</a>'),
    )
    .join("")

const COMMIT = /\s*\(\[([0-9a-f]{7,})\]\((\S+?)\)\)$/
const PULL = /\s+-(?: by (?:,? ?(?:and )?\[@[^\]]+\]\(\S+?\))+)? in \[(#\d+)\]\((\S+?)\)$/
const AUTHOR = /\s+- by \[@[^\]]+\]\(\S+?\)$/

function change(line: string, scope?: string): Change {
  const commit = COMMIT.exec(line)
  const rest = line.replace(COMMIT, "")
  const pull = PULL.exec(rest)
  const ref = pull ?? commit
  return {
    ...(scope === undefined ? {} : { scope }),
    text: inline(rest.replace(PULL, "").replace(AUTHOR, "")),
    ...(ref ? { ref: { label: ref[1]!, url: ref[2]! } } : {}),
  }
}

function release(version: string, date: string, lines: string[]): Release {
  const found: Release = { version, date, summary: [], groups: [], notes: [] }
  let scope: string | undefined
  for (const line of lines) {
    const group = /^### (?:[^\w\s]+\s+)?(.+)$/.exec(line)
    const compare = /^##### \[[^\]]+\]\((\S+)\)$/.exec(line)
    const item = /^( *)- (?:\*\*([^*]+)\*\*:\s*)?(.*)$/.exec(line)
    if (group) found.groups.push({ title: group[1]!, changes: [] })
    else if (compare) found.compare = compare[1]!
    else if (item && found.groups.length) {
      if (!item[1]) scope = item[2]
      if (item[3]) found.groups.at(-1)!.changes.push(change(item[3], scope))
    } else if (line.trim()) (found.groups.length ? found.notes : found.summary).push(inline(line.trim()))
  }
  return found
}

/** The versions of a `CHANGELOG.md`, newest first, and the text of its "Earlier releases" section as HTML. */
export function readChangelog(markdown: string): { releases: Release[]; earlier: string } {
  const releases: Release[] = []
  let earlier = ""
  for (const part of markdown.split(/^## /m).slice(1)) {
    const [heading = "", ...lines] = part.split("\n")
    const version = /^(\d+\.\d+\.\d+\S*) \((\d{4}-\d{2}-\d{2})\)$/.exec(heading)
    if (version) releases.push(release(version[1]!, version[2]!, lines))
    else earlier = inline(lines.join(" ").trim())
  }
  return { releases, earlier }
}

export const CHANGELOG = readChangelog(source)
