import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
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
  /** The packages the release published and those it left, with their versions; read from Git when `to` is a tag. */
  released?: RenderOptions["released"]
  line?: Line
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
  released?: { published: [name: string, version: string][]; unchanged: [name: string, version: string][] }
}

const REPO = "productdevbook/hamur"
const HEADER = /^([a-z]+)(?:\(([^)]*)\))?(!)?: (.+)$/
const BREAKING = /^BREAKING[ -]CHANGE: (.+)$/
const TRAILER = /^(?:Refs|Closes|Fixes|Resolves) (#\d+(?:, #\d+)*)\s*$/
const SQUASH = /\s+\(#(\d+)\)$/
const TEST_FILE = /(?:\.test\.[cm]?[jt]sx?$|(?:^|\/)(?:test|tests|__tests__)\/)/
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
  for (const line of body.split("\n")) {
    const note = BREAKING.exec(line.trim())
    if (note) breaking.push(note[1]!)
    const trailer = TRAILER.exec(line.trim())
    if (trailer) for (const m of trailer[1]!.matchAll(/#(\d+)/g)) issues.add(Number(m[1]))
  }
  if (bang && !breaking.length) breaking.push(description)
  if (pr !== undefined) issues.delete(pr)
  return { hash, subject: subject.trim(), type: type!, scope, description, pr, issues: [...issues], breaking, changed }
}

function changedPackages(numstat: string): Record<string, number> {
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
    if (typeof pkg?.name === "string" && pkg.private !== true) packages[dir.slice(dir.lastIndexOf("/") + 1)] = pkg.name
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

function section(title: string, entries: { commit: Commit; text: string; extra: boolean }[], options: RenderOptions) {
  const packages = options.packages ?? {}
  const loose: string[] = []
  const grouped = new Map<string, string[]>()
  for (const { commit, text, extra } of entries) {
    const rendered = line(commit, text, options, extra)
    const name = packageOf(commit, packages)
    if (!name) loose.push(`- ${commit.scope ? `**${commit.scope}:** ` : ""}${rendered}`)
    else grouped.set(name, [...(grouped.get(name) ?? []), rendered])
  }
  const names = [...grouped.keys()].sort((a, b) => (a === "hamur" ? -1 : b === "hamur" ? 1 : a.localeCompare(b)))
  const lines = [...loose]
  for (const name of names) {
    const items = grouped.get(name)!
    if (items.length === 1) lines.push(`- **${name}**: ${items[0]}`)
    else lines.push(`- **${name}**:`, ...items.map((item) => `  - ${item}`))
  }
  return `### ${title}\n\n${lines.join("\n")}`
}

const byName = ([a]: [string, string], [b]: [string, string]) =>
  a === "hamur" ? -1 : b === "hamur" ? 1 : a.localeCompare(b)

function packagesSection({ published, unchanged }: NonNullable<RenderOptions["released"]>): string {
  const rows = [["Package", "Version"], ...[...published].sort(byName)]
  const widths = [0, 1].map((column) => Math.max(...rows.map((row) => row[column]!.length)))
  const row = (cells: string[]) => `| ${cells.map((cell, column) => cell.padEnd(widths[column]!)).join(" | ")} |`
  const table = [row(rows[0]!), row(widths.map((width) => "-".repeat(width))), ...rows.slice(1).map(row)].join("\n")
  const rest = [...unchanged].sort(byName).map(([name, version]) => `${name} ${version}`)
  const summary = `<details>\n<summary>Packages (${published.length})</summary>\n\n${table}\n\n</details>`
  return `${summary}${rest.length ? `\n\nUnchanged, and still the versions to install with it: ${rest.join(", ")}.` : ""}`
}

export function renderNotes(commits: Commit[], options: RenderOptions = {}): string {
  const repo = options.repo ?? REPO
  const sections: string[] = []
  if (options.released?.published.length) sections.push(packagesSection(options.released))
  const breaking = commits.flatMap((commit) => commit.breaking.map((text) => ({ commit, text, extra: false })))
  if (breaking.length) sections.push(section("🚨 Breaking Changes", breaking, options))
  for (const [type, title] of GROUPS) {
    const entries = commits
      .filter((commit) => commit.type === type)
      .map((commit) => ({ commit, text: commit.description, extra: true }))
    if (entries.length) sections.push(section(title, entries, options))
  }
  if (sections.length === (options.released?.published.length ? 1 : 0)) sections.push("No notable changes.")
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
    released: options.released ?? (await releasedLists(options.root, options.to)),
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

export interface PackageAt {
  dir: string
  name: string
  version: string
}

/** The packages of `packages/` at `ref`, as `git show <ref>:packages/<dir>/package.json` reads them. */
export async function packagesAt(root: string, ref: string, line: Line = "server"): Promise<PackageAt[]> {
  const listing = await git(["ls-tree", "--name-only", `${ref}:packages`], root).catch(() => "")
  const dirs = listing
    .split("\n")
    .filter((dir) => dir && isUi(dir) === (line === "ui"))
    .sort()
  const found: PackageAt[] = []
  for (const dir of dirs) {
    const text = await git(["show", `${ref}:packages/${dir}/package.json`], root).catch(() => undefined)
    if (text === undefined) continue
    const { name, version, private: hidden } = JSON.parse(text) as Record<string, unknown>
    if (typeof name === "string" && typeof version === "string" && hidden !== true) found.push({ dir, name, version })
  }
  return found
}

/** The packages whose `version` at `ref` (the tag by default) differs from the one at the tag before `tag`; a package new since then counts, and every one when there is no tag before. */
export async function releasedAt(root: string, tag: string, ref = tag): Promise<PackageAt[]> {
  const line = lineOf(tag)
  const now = await packagesAt(root, ref, line)
  const before = await previousTag(root, tag, ref)
  if (!before) return now
  const then = new Map((await packagesAt(root, before, line)).map((item) => [item.dir, item.version]))
  return now.filter((item) => then.get(item.dir) !== item.version)
}

async function releasedLists(root: string, to: string): Promise<RenderOptions["released"]> {
  if (!(await git(["tag", "--list", to], root)).trim()) return undefined
  const released = await releasedAt(root, to)
  const names = new Set(released.map((item) => item.dir))
  const pair = (item: PackageAt): [string, string] => [item.name, item.version]
  return {
    published: released.map(pair),
    unchanged: (await packagesAt(root, to, lineOf(to))).filter((item) => !names.has(item.dir)).map(pair),
  }
}

export async function previousTag(root: string, excluding: string, ref = "HEAD"): Promise<string | undefined> {
  const pattern = lineOf(excluding) === "ui" ? "ui-v*" : "v*"
  const tags = (await git(["tag", "--merged", ref, "--list", pattern, "--sort=-v:refname"], root))
    .split("\n")
    .filter(Boolean)
  return tags.find((tag) => tag !== excluding)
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
    const { notes } = await changelog({
      root,
      from,
      to,
      version: to,
      date: new Date().toISOString().slice(0, 10),
    })
    process.stdout.write(notes)
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
