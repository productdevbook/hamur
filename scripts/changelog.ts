import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"

export interface ChangelogOptions {
  root: string
  from?: string
  to: string
  version: string
  date: string
  repo?: string
}

export interface Commit {
  hash: string
  type: string
  scope: string
  description: string
  issues: number[]
  breaking: string[]
}

const REPO = "productdevbook/hamur"
const HEADER = /^([a-z]+)(?:\(([^)]*)\))?(!)?: (.+)$/
const BREAKING = /^BREAKING[ -]CHANGE: (.+)$/
const TRAILER = /^(?:Refs|Closes|Fixes|Resolves) (#\d+(?:, #\d+)*)\s*$/
const GROUPS: [string, string][] = [
  ["feat", "Features"],
  ["fix", "Bug fixes"],
  ["perf", "Performance"],
  ["refactor", "Refactoring"],
  ["docs", "Documentation"],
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

export function parseCommit(hash: string, subject: string, body: string): Commit | undefined {
  const match = HEADER.exec(subject.trim())
  if (!match) return undefined
  const [, type, scope = "", bang, description] = match
  const issues = new Set<number>()
  const breaking: string[] = []
  for (const m of description!.matchAll(/#(\d+)/g)) issues.add(Number(m[1]))
  for (const line of body.split("\n")) {
    const note = BREAKING.exec(line.trim())
    if (note) breaking.push(note[1]!)
    const trailer = TRAILER.exec(line.trim())
    if (trailer) for (const m of trailer[1]!.matchAll(/#(\d+)/g)) issues.add(Number(m[1]))
  }
  if (bang && !breaking.length) breaking.push(description!)
  return { hash, type: type!, scope, description: description!, issues: [...issues], breaking }
}

async function commitsBetween(root: string, from: string | undefined, to: string): Promise<Commit[]> {
  const range = from ? `${from}..${to}` : to
  const raw = await git(["log", "--format=%H%x1f%s%x1f%b%x1e", range], root)
  return raw
    .split("\x1e")
    .map((record) => record.replace(/^\n/, ""))
    .filter(Boolean)
    .flatMap((record) => {
      const [hash, subject, body = ""] = record.split("\x1f")
      const commit = parseCommit(hash!, subject!, body)
      return commit ? [commit] : []
    })
}

const commitLink = (hash: string, repo: string) => `([${hash.slice(0, 7)}](https://github.com/${repo}/commit/${hash}))`

function entry(commit: Commit, repo: string): string {
  const link = (n: number) => `[#${n}](https://github.com/${repo}/issues/${n})`
  const text = commit.description.replace(/#(\d+)/g, (_, n) => link(Number(n)))
  const inText = new Set([...commit.description.matchAll(/#(\d+)/g)].map((m) => Number(m[1])))
  const extra = commit.issues.filter((n) => !inText.has(n)).map(link)
  const scope = commit.scope ? `**${commit.scope}:** ` : ""
  const refs = extra.length ? ` (${extra.join(", ")})` : ""
  return `- ${scope}${text}${refs} ${commitLink(commit.hash, repo)}`
}

export function renderNotes(commits: Commit[], repo = REPO): string {
  const sections: string[] = []
  const breaking = commits.filter((commit) => commit.breaking.length)
  if (breaking.length) {
    const lines = breaking.flatMap((commit) =>
      commit.breaking.map(
        (note) => `- ${commit.scope ? `**${commit.scope}:** ` : ""}${note} ${commitLink(commit.hash, repo)}`,
      ),
    )
    sections.push(`### Breaking changes\n\n${lines.join("\n")}`)
  }
  for (const [type, title] of GROUPS) {
    const group = commits.filter((commit) => commit.type === type)
    if (group.length) sections.push(`### ${title}\n\n${group.map((commit) => entry(commit, repo)).join("\n")}`)
  }
  return sections.length ? `${sections.join("\n\n")}\n` : "No notable changes.\n"
}

export async function changelog(options: ChangelogOptions): Promise<{ section: string; notes: string }> {
  const commits = await commitsBetween(options.root, options.from, options.to)
  const notes = renderNotes(commits, options.repo)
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

export async function previousTag(root: string, excluding: string): Promise<string | undefined> {
  const tags = (await git(["tag", "--merged", "HEAD", "--list", "v*", "--sort=-v:refname"], root))
    .split("\n")
    .filter(Boolean)
  return tags.find((tag) => tag !== excluding)
}

if (import.meta.main) {
  const [from, to] = process.argv.slice(2).filter((arg) => !arg.startsWith("--"))
  if (!from || !to) {
    console.error("Usage: bun scripts/changelog.ts <from> <to>")
    process.exit(2)
  }
  try {
    const { notes } = await changelog({
      root: resolve(import.meta.dir, ".."),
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
