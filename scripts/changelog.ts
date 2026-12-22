import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { basename, join, resolve } from "node:path"
import { packageDirs, readPackageJson } from "./lib/source.ts"

/** The server packages (`v*` tags) and the UI libraries (`ui-v*` tags, `packages/ui-*`) are released and noted apart. */
export type Line = "server" | "ui"

export const lineOf = (tag: string): Line => (tag.startsWith("ui-v") ? "ui" : "server")

const UI_PATHS = ["packages/ui", "packages/ui-*", "apps/ui", "apps/ui-*", "tests/ui", "tests/ui-*", "scripts/ui"]
const pathspec = (line: Line) =>
  line === "ui"
    ? UI_PATHS.map((path) => `:(glob)${path}/**`)
    : [".", ...UI_PATHS.map((path) => `:(glob,exclude)${path}/**`)]
const isUi = (dir: string) => dir === "ui" || dir.startsWith("ui-")

export interface ChangelogOptions {
  root: string
  from?: string
  to: string
  tag?: string
  version: string
  date: string
  repo?: string
  token?: string
  line?: Line
  /** What to add to the breaking changes of each package, by its name. */
  declarations?: ReadonlyMap<string, readonly string[]>
}

export interface Commit {
  hash: string
  subject: string
  type: string
  scope: string
  description: string
  pr?: number
  issues: number[]
  breaking: string[]
  changed: Record<string, number>
}

export interface RenderOptions {
  repo?: string
  packages?: Record<string, string>
  logins?: ReadonlyMap<string, string>
  compare?: { from: string; to: string }
  line?: Line
  declarations?: ReadonlyMap<string, readonly string[]>
}

const REPO = "productdevbook/hamur"
const HEADER = /^([a-z]+)(?:\(([^)]*)\))?(!)?: (.+)$/
const BREAKING = /^BREAKING[ -]CHANGE: (.+)$/
const TRAILER = /^(?:Refs|Closes|Fixes|Resolves) (#\d+(?:, #\d+)*)\s*$/
const FOOTER = /^[A-Za-z][A-Za-z-]*: /
const SQUASH = /\s+\(#(\d+)\)$/
const TEST_FILE = /(?:\.test\.[cm]?[jt]sx?$|(?:^|\/)(?:test|tests|__tests__)\/)/
const RELEASE = /^release (?:v|hamur ui )\d+\.\d+\.\d+\S*$/
const UI_RELEASE = /^release hamur ui (\S+)$/
const GROUPS: [string, string][] = [
  ["feat", "🚀 Features"],
  ["fix", "🐞 Bug Fixes"],
  ["perf", "🏎 Performance"],
  ["refactor", "💅 Refactors"],
  ["docs", "📖 Documentation"],
]

async function git(args: string[], cwd: string): Promise<string> {
  const proc = Bun.spawn(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (code !== 0) throw new Error(`git ${args.join(" ")} exited with ${code}\n${out}${err}`)
  return out
}

export function parseCommit(
  hash: string,
  subject: string,
  body: string,
  changed: Record<string, number> = {},
): Commit | undefined {
  const match = HEADER.exec(subject.trim())
  if (!match) return undefined
  const [, type, scope = "", bang, rest] = match
  const squash = SQUASH.exec(rest!)
  const description = squash ? rest!.slice(0, squash.index) : rest!
  const pr = squash ? Number(squash[1]) : undefined
  const issues = new Set<number>()
  const breaking: string[] = []
  for (const m of description.matchAll(/#(\d+)/g)) issues.add(Number(m[1]))
  const lines = body.split("\n")
  for (const [index, line] of lines.entries()) {
    const note = BREAKING.exec(line.trim())
    if (note) {
      const rest = lines.slice(index + 1).map((next) => next.trim())
      const end = rest.findIndex((next) => !next || FOOTER.test(next) || TRAILER.test(next) || BREAKING.test(next))
      breaking.push([note[1]!, ...rest.slice(0, end === -1 ? undefined : end)].join(" "))
    }
    const trailer = TRAILER.exec(line.trim())
    if (trailer) for (const m of trailer[1]!.matchAll(/#(\d+)/g)) issues.add(Number(m[1]))
  }
  if (bang && !breaking.length) breaking.push(description)
  if (pr !== undefined) issues.delete(pr)
  return { hash, subject: subject.trim(), type: type!, scope, description, pr, issues: [...issues], breaking, changed }
}

export function changedPackages(numstat: string): Record<string, number> {
  const changed: Record<string, number> = {}
  for (const line of numstat.split("\n")) {
    const [added, removed, path] = line.split("\t")
    const dir = /^packages\/([^/]+)\/(.+)$/.exec(path ?? "")
    if (!dir || TEST_FILE.test(dir[2]!)) continue
    changed[dir[1]!] = (changed[dir[1]!] ?? 0) + (Number(added) || 0) + (Number(removed) || 0)
  }
  return changed
}

export async function commitsBetween(
  root: string,
  from: string | undefined,
  to: string,
  line: Line = "server",
): Promise<Commit[]> {
  const range = from ? `${from}..${to}` : to
  const raw = await git(
    ["log", "--no-renames", "--numstat", "--format=%x1e%H%x1f%s%x1f%b%x1d", range, "--", ...pathspec(line)],
    root,
  )
  return raw
    .split("\x1e")
    .filter((record) => record.trim())
    .flatMap((record) => {
      const [head = "", numstat = ""] = record.split("\x1d")
      const [hash, subject, body = ""] = head.split("\x1f")
      const commit = parseCommit(hash!, subject!, body, changedPackages(numstat))
      return commit && (line === "ui" || !isUi(commit.scope)) ? [commit] : []
    })
}

export function publishedPackages(root: string, line: Line = "server"): Record<string, string> {
  const packages: Record<string, string> = {}
  const dirs =
    line === "ui"
      ? readdirSync(join(root, "packages"))
          .filter(isUi)
          .map((dir) => join(root, "packages", dir))
      : packageDirs(root)
  for (const dir of dirs) {
    const pkg = readPackageJson(dir)
    if (typeof pkg?.name === "string" && pkg.private !== true) packages[basename(dir)] = pkg.name
  }
  return packages
}

export function packageOf(commit: Commit, packages: Record<string, string>): string | undefined {
  const scope = commit.scope.trim()
  if (scope) {
    for (const [dir, name] of Object.entries(packages)) {
      if (scope === name || scope === dir || `@hamur/${scope}` === name) return name
    }
  }
  let best: string | undefined
  let most = 0
  for (const [dir, lines] of Object.entries(commit.changed)) {
    if (packages[dir] && lines > most) {
      best = packages[dir]
      most = lines
    }
  }
  return best
}

export async function fetchLogins(
  hashes: string[],
  repo: string,
  token: string | undefined,
  request: typeof fetch = fetch,
): Promise<Map<string, string>> {
  const logins = new Map<string, string>()
  if (!token) return logins
  const queue = [...hashes]
  const worker = async () => {
    for (let hash = queue.shift(); hash; hash = queue.shift()) {
      try {
        const response = await request(`https://api.github.com/repos/${repo}/commits/${hash}`, {
          headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
          signal: AbortSignal.timeout(10_000),
        })
        if (!response.ok) continue
        const login = ((await response.json()) as { author?: { login?: unknown } | null }).author?.login
        if (typeof login === "string" && login) logins.set(hash, login)
      } catch {}
    }
  }
  await Promise.all(Array.from({ length: Math.min(8, queue.length) }, worker))
  return logins
}

const commitLink = (hash: string, repo: string) => `([${hash.slice(0, 7)}](https://github.com/${repo}/commit/${hash}))`
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function line(commit: Commit, text: string, options: RenderOptions, extra: boolean): string {
  const repo = options.repo ?? REPO
  const link = (n: number) => `[#${n}](https://github.com/${repo}/issues/${n})`
  let out = capitalise(text.replace(/#(\d+)/g, (_, n) => link(Number(n))))
  if (extra) {
    const inText = new Set([...text.matchAll(/#(\d+)/g)].map((m) => Number(m[1])))
    const more = commit.issues.filter((n) => !inText.has(n)).map(link)
    if (more.length) out += ` (${more.join(", ")})`
  }
  const login = options.logins?.get(commit.hash)
  const credit = [
    login ? `by [@${login}](https://github.com/${login})` : "",
    commit.pr !== undefined ? `in [#${commit.pr}](https://github.com/${repo}/pull/${commit.pr})` : "",
  ].filter(Boolean)
  if (credit.length) out += ` - ${credit.join(" ")}`
  return `${out} ${commitLink(commit.hash, repo)}`
}

function section(
  title: string,
  entries: { commit: Commit; text: string; extra: boolean }[],
  options: RenderOptions,
  added: ReadonlyMap<string, readonly string[]> = new Map(),
) {
  const packages = options.packages ?? {}
  const loose: string[] = []
  const grouped = new Map<string, string[]>()
  for (const { commit, text, extra } of entries) {
    const rendered = line(commit, text, options, extra)
    const name = packageOf(commit, packages)
    if (!name) loose.push(`- ${commit.scope ? `**${commit.scope}:** ` : ""}${rendered}`)
    else grouped.set(name, [...(grouped.get(name) ?? []), rendered])
  }
  for (const [name, items] of added) grouped.set(name, [...(grouped.get(name) ?? []), ...items])
  const names = [...grouped.keys()].sort((a, b) => (a === "hamur" ? -1 : b === "hamur" ? 1 : a.localeCompare(b)))
  const lines = [...loose]
  for (const name of names) {
    const items = grouped.get(name)!
    if (items.length === 1) lines.push(`- **${name}**: ${items[0]}`)
    else lines.push(`- **${name}**:`, ...items.map((item) => `  - ${item}`))
  }
  return `### ${title}\n\n${lines.join("\n")}`
}

/** The breaking section holds a text once, at the oldest commit with it: the squash of a pull request that was stacked on another repeats that one's footers. */
export function renderNotes(all: Commit[], options: RenderOptions = {}): string {
  const repo = options.repo ?? REPO
  const commits = all.filter((commit) => !RELEASE.test(commit.description))
  const sections: string[] = []
  const firstBreaks = new Map<string, Commit>()
  for (const commit of commits)
    for (const text of commit.breaking) {
      firstBreaks.delete(text)
      firstBreaks.set(text, commit)
    }
  const breaking = [...firstBreaks].map(([text, commit]) => ({ commit, text, extra: false }))
  if (breaking.length || options.declarations?.size)
    sections.push(section("🚨 Breaking Changes", breaking, options, options.declarations))
  for (const [type, title] of GROUPS) {
    const entries = commits
      .filter((commit) => commit.type === type)
      .map((commit) => ({ commit, text: commit.description, extra: true }))
    if (entries.length) sections.push(section(title, entries, options))
  }
  if (!sections.length) sections.push("No notable changes.")
  const ui = options.line === "ui" ? [] : all.flatMap((commit) => UI_RELEASE.exec(commit.description)?.[1] ?? [])
  if (ui.length) {
    const links = ui.map((version) => `[UI v${version}](https://github.com/${repo}/releases/tag/ui-v${version})`)
    sections.push(`The UI libraries have their own release notes: ${links.join(", ")}.`)
  }
  if (options.compare) {
    const { from, to } = options.compare
    sections.push(`##### [View changes on GitHub](https://github.com/${repo}/compare/${from}...${to})`)
  }
  return `${sections.join("\n\n")}\n`
}

export async function changelog(options: ChangelogOptions): Promise<{ section: string; notes: string }> {
  const repo = options.repo ?? REPO
  const line = options.line ?? lineOf(options.tag ?? options.to)
  const commits = await commitsBetween(options.root, options.from, options.to, line)
  const logins = await fetchLogins(
    commits.map((commit) => commit.hash),
    repo,
    options.token ?? process.env.GH_TOKEN,
  )
  const target = options.tag ?? options.to
  const notes = renderNotes(commits, {
    repo,
    packages: publishedPackages(options.root, line),
    logins,
    line,
    declarations: options.declarations,
    compare: options.from && target !== "HEAD" ? { from: options.from, to: target } : undefined,
  })
  return { section: `## ${options.version} (${options.date})\n\n${notes}`, notes }
}

const TITLE = "# Changelog\n\n"

export function prependSection(root: string, section: string): string {
  const file = join(root, "CHANGELOG.md")
  const existing = existsSync(file) ? readFileSync(file, "utf8") : ""
  const rest = existing.startsWith(TITLE) ? existing.slice(TITLE.length) : existing
  writeFileSync(file, `${TITLE}${section}${rest ? `\n${rest}` : ""}`)
  return file
}

export async function previousTag(root: string, excluding: string, ref = "HEAD"): Promise<string | undefined> {
  const pattern = lineOf(excluding) === "ui" ? "ui-v*" : "v*"
  const tags = (await git(["tag", "--merged", ref, "--list", pattern, "--sort=-v:refname"], root))
    .split("\n")
    .filter(Boolean)
  return tags.find((tag) => tag !== excluding)
}

/** What CHANGELOG.md says under the heading of `version`. */
export function sectionOf(markdown: string, version: string): string | undefined {
  const lines = markdown.split("\n")
  const start = lines.findIndex((text) => text === `## ${version}` || text.startsWith(`## ${version} `))
  if (start === -1) return undefined
  const end = lines.findIndex((text, index) => index > start && text.startsWith("## "))
  return (
    lines
      .slice(start + 1, end === -1 ? undefined : end)
      .join("\n")
      .trim() || undefined
  )
}

/** The notes of a tag's GitHub release: the server's section of CHANGELOG.md, edits included; for the UI, its packages' summary above the commits. */
async function releaseNotes(root: string, from: string | undefined, tag: string): Promise<string> {
  const ui = lineOf(tag) === "ui"
  const version = tag.replace(/^(?:ui-)?v/, "")
  const file = ui ? "packages/ui-core/CHANGELOG.md" : "CHANGELOG.md"
  const written = sectionOf(await git(["show", `${tag}:${file}`], root).catch(() => ""), version)
  if (written && !ui) return `${written}\n`
  const { notes } = await changelog({ root, from, to: tag, version, date: new Date().toISOString().slice(0, 10) })
  return written ? `${written}\n\n${notes}` : notes
}

if (import.meta.main) {
  const args = process.argv.slice(2).filter((arg) => !arg.startsWith("--"))
  const to = args.at(-1)
  if (!to || args.length > 2) {
    console.error("Usage: bun scripts/changelog.ts [from] <to>")
    process.exit(2)
  }
  try {
    const root = resolve(import.meta.dir, "..")
    const from = args.length === 2 ? args[0] : await previousTag(root, to, to)
    process.stdout.write(await releaseNotes(root, from, to))
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
