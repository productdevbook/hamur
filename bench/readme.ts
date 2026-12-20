import { readFile, writeFile } from "node:fs/promises"
import { arch, cpus, platform } from "node:os"
import { join } from "node:path"

export const SECTIONS = [
  "frameworks",
  "graphql",
  "observability",
  "react-rounds",
  "i18n",
  "asynccontext",
  "build-scale",
  "client-bytes",
  "large-app-react",
  "large-app-vue",
] as const

export type SectionName = (typeof SECTIONS)[number]

export interface Section {
  name: SectionName
  body: string
  exitCode: 0 | 1 | 2
}

const TITLES: Record<SectionName, string> = {
  frameworks: "Frameworks",
  graphql: "GraphQL",
  observability: "Observability overhead",
  "react-rounds": "React rounds",
  i18n: "i18n overhead",
  asynccontext: "Request context overhead",
  "build-scale": "Build scale",
  "client-bytes": "Client bytes",
  "large-app-react": "Large app, React",
  "large-app-vue": "Large app, Vue",
}

export function failedSection(name: SectionName, startedAt: Date): Section {
  const date = startedAt.toISOString().slice(0, 10)
  return {
    name,
    body: `## ${TITLES[name]}\n\n_Failed in the run of ${date}: the scenario threw before it had a table, so there are no figures. The error is in that run's log._`,
    exitCode: 1,
  }
}

export const README = join(import.meta.dir, "README.md")

export const NAV_ROUNDS = 11
export const NAV_FIRST = "Navigation to `/posts`, first visit, "
export const NAV_HOVER = "Navigation to `/posts`, first visit after 400 ms of hover, "
export const NAV_SECOND = "Navigation to `/posts`, second visit, "
const REPO = join(import.meta.dir, "..")

export const READ_AS_RELATIVE =
  "Read the figures as relative: `oha` and the server share one machine, a figure moves with its load (recorded before every run), and a difference inside a row's own range is noise."

export function replaceSection(text: string, name: SectionName, body: string): string {
  const start = `<!-- ${name}:start -->`
  const end = `<!-- ${name}:end -->`
  const from = text.indexOf(start)
  const to = text.indexOf(end)
  if (from === -1 || to === -1 || to < from || text.indexOf(start, from + 1) !== -1 || text.indexOf(end, to + 1) !== -1)
    throw new Error(`bench/README.md: section "${name}" needs ${start} and ${end}, once each, in that order`)
  return `${text.slice(0, from + start.length)}\n\n${body.trim()}\n\n${text.slice(to)}`
}

export async function writeSection(section: Section): Promise<void> {
  const text = await readFile(README, "utf8")
  await writeFile(README, replaceSection(text, section.name, section.body))
}

export function machine(env: Record<string, string | undefined> = process.env): string {
  return env.BENCH_MACHINE || `${cpus().length} logical CPUs, ${platform()} ${arch()}`
}

export function commitOfRun(): string {
  const git = (...args: string[]) =>
    Bun.spawnSync(["git", ...args], { cwd: REPO })
      .stdout.toString()
      .trim()
  const dirty = git("status", "--porcelain", "--untracked-files=no", "--", ".", ":!bench/README.md") !== ""
  return `${git("rev-parse", "--short", "HEAD")}${dirty ? "-dirty" : ""}`
}

export function machineLine(
  span: { startedAt: Date; loadAtStart: string; loadAtEnd: string },
  versions: readonly string[] = [],
): string {
  const tools = [`Bun ${Bun.version}`, ...versions, `Hamur at commit ${commitOfRun()} (workspace, not published)`]
  return `Machine: ${machine()}. Load average (1, 5, 15 min) at start of this scenario: ${span.loadAtStart}; at end: ${span.loadAtEnd}. Run on ${span.startedAt.toISOString().slice(0, 10)}. ${tools.join(", ")}.`
}
