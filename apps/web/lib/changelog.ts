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
  /** Markdown above the first heading. */
  summary: string
  /** Markdown between the summary and the groups: how to move an app to this version. */
  guide: string
  groups: { title: string; changes: Change[] }[]
  compare?: string
}

/** The name of a release in its address. A path that ends in `.0` is written as a file of that type, not as a page. */
export const releaseSlug = (version: string): string => version.replaceAll(".", "-")

export const releasePath = (version: string): string => `/changelog/${releaseSlug(version)}`

export const BREAKING = "Breaking Changes"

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
const ISSUES = /\s*\((?:\[#\d+\]\(\S+?\)(?:, )?)+\)$/
const AUTHOR = /\s+- by \[@[^\]]+\]\(\S+?\)$/

function change(line: string, scope?: string): Change {
  const commit = COMMIT.exec(line)
  const rest = line.replace(COMMIT, "")
  const pull = PULL.exec(rest)
  const ref = pull ?? commit
  return {
    ...(scope === undefined ? {} : { scope }),
    text: inline(rest.replace(PULL, "").replace(AUTHOR, "").replace(ISSUES, "")),
    ...(ref ? { ref: { label: ref[1]!, url: ref[2]! } } : {}),
  }
}

const GROUP = /^### [^\w\s]+\s+(.+)$/

function release(version: string, date: string, lines: string[]): Release {
  const at = (pattern: RegExp) => {
    const found = lines.findIndex((line) => pattern.test(line))
    return found < 0 ? lines.length : found
  }
  const [guide, groups] = [at(/^### /), at(GROUP)]
  const found: Release = {
    version,
    date,
    summary: lines.slice(0, guide).join("\n").trim(),
    guide: lines.slice(guide, groups).join("\n").trim(),
    groups: [],
  }
  let scope: string | undefined
  for (const line of lines.slice(groups)) {
    const group = GROUP.exec(line)
    const compare = /^##### \[[^\]]+\]\((\S+)\)$/.exec(line)
    const item = /^( *)- (?:\*\*([^*]+)\*\*:\s*)?(.*)$/.exec(line)
    if (group) found.groups.push({ title: group[1]!, changes: [] })
    else if (compare) found.compare = compare[1]!
    else if (item) {
      if (!item[1]) scope = item[2]
      if (item[3]) found.groups.at(-1)!.changes.push(change(item[3], scope))
    }
  }
  return found
}

export interface Changelog {
  /** Newest first. */
  releases: Release[]
  /** HTML. */
  earlier: string
}

const NOTHING_TO_SAY = /^Upgrade with /

/** What a release is about, in its first paragraph, as HTML. */
export function gist({ summary }: Release): string {
  const [first = ""] = summary.split("\n\n")
  return NOTHING_TO_SAY.test(first) ? "" : inline(first.replace(/:$/, "."))
}

export const isBreaking = ({ groups }: Release): boolean => groups.some(({ title }) => title === BREAKING)

/** What a breaking release asks of an app: the changes that say what to do by their first sentence, two at most, and how many more there are. */
export function asked({ groups }: Release): { first: string[]; more: number } {
  const changes = groups.find(({ title }) => title === BREAKING)?.changes ?? []
  const first = changes.flatMap(({ text }) => /^(.+?\.)\s(?=\S)/.exec(text)?.[1] ?? []).slice(0, 2)
  return { first, more: changes.length - first.length }
}

const WORDS: Record<string, [one: string, many: string]> = {
  [BREAKING]: ["breaking change", "breaking changes"],
  Features: ["feature", "features"],
  "Bug Fixes": ["fix", "fixes"],
  Performance: ["speed-up", "speed-ups"],
}

/** The changes of a release in numbers: "2 features, 1 fix". */
export const inNumbers = ({ groups }: Release): string =>
  groups
    .filter(({ title, changes }) => WORDS[title] && changes.length)
    .map(({ title, changes }) => `${changes.length} ${WORDS[title]![changes.length === 1 ? 0 : 1]}`)
    .join(", ")

export const longDate = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })

/** The versions of a `CHANGELOG.md`, newest first, and the text of its "Earlier releases" section as HTML. */
export function readChangelog(markdown: string): Changelog {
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
