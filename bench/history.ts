// Keeps the frameworks tables of every run for hamur.dev/benchmarks. .github/workflows/bench-daily.yml runs it.
//   bun bench/history.ts <README.md of a run> [--readme]   --readme also copies its section into bench/README.md
import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { README, replaceSection } from "./readme.ts"

export const HISTORY = join(import.meta.dir, "../scripts/ui/reports/benchmarks.json")
const KEPT = 90

export interface Result {
  framework: string
  /** Hamur runs from the workspace and has none. */
  version?: string
  runtime: "bun" | "node"
  installMb: number
  /** Hamur's own source, which is linked and not in `node_modules`. */
  sourceMb?: number
  buildS: number
  coldStartMs: number
  homeRps: number
  postsRps: number
  clientJsKb: number
}

export interface Run {
  date: string
  commit: string
  machine: string
  bun: string
  node: string
  react: Result[]
  vue: Result[]
}

const number = (text: string) => {
  const value = Number(text.replaceAll(",", ""))
  if (text === "" || !Number.isFinite(value)) throw new Error(`bench/README.md: "${text}" is not a number`)
  return value
}

function find(text: string, pattern: RegExp, what: string): string {
  const found = pattern.exec(text)?.[1]
  if (!found) throw new Error(`bench/README.md: the frameworks section has no ${what}`)
  return found
}

function results(section: string, title: string): Result[] {
  const start = section.indexOf(`#### ${title}:`)
  if (start === -1) throw new Error(`bench/README.md: the frameworks section has no ${title} table`)
  const rows = section
    .slice(start)
    .split("\n\n")[1]!
    .split("\n")
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
  const row = (name: string) => {
    const cells = rows.find(([first]) => first!.startsWith(name))
    if (!cells) throw new Error(`bench/README.md: the ${title} table has no row "${name}"`)
    return cells.slice(1)
  }
  const install = row("Install size")
  const build = row("Production build")
  const cold = row("Cold start")
  const home = row("SSR `/`, req/s")
  const posts = row("SSR `/posts`, req/s")
  const js = row("Client JS for `/`, gzip")
  return rows[0]!.slice(1).map((column, i) => {
    const hamur = /^Hamur, (bun|node) preset/.exec(column)
    const other = /^(.+) (\d\S*) \(node\)$/.exec(column)
    if (!hamur && !other) throw new Error(`bench/README.md: unknown column "${column}"`)
    const source = /\(\+ ([\d.]+) linked source\)/.exec(install[i]!)?.[1]
    return {
      framework: other ? other[1]! : "Hamur",
      ...(other && { version: other[2]! }),
      runtime: hamur?.[1] === "bun" ? "bun" : "node",
      installMb: number(install[i]!.split(" ")[0]!),
      ...(source && { sourceMb: number(source) }),
      buildS: number(build[i]!),
      coldStartMs: number(cold[i]!),
      homeRps: number(home[i]!),
      postsRps: number(posts[i]!),
      clientJsKb: number(js[i]!.split(" ")[0]!),
    }
  })
}

const START = "<!-- frameworks:start -->"
const sectionOf = (readme: string) =>
  readme.slice(readme.indexOf(START) + START.length, readme.indexOf("<!-- frameworks:end -->"))

export function readRun(readme: string): Run {
  const section = sectionOf(readme)
  return {
    date: find(section, /Run on (\d{4}-\d{2}-\d{2})/, "date"),
    commit: find(section, /Hamur at commit ([0-9a-f]{7,40}) /, "commit"),
    machine: find(section, /Machine: (.+?)\. Load average/, "machine"),
    bun: find(section, /Bun (\d[\d.]*\d)/, "Bun version"),
    node: find(section, /Node v(\d[\d.]*\d)/, "Node version"),
    react: results(section, "React"),
    vue: results(section, "Vue"),
  }
}

/** The newest first; a run of the same day and commit replaces the one before it. */
export function addRun(runs: Run[], run: Run): Run[] {
  const others = runs.filter(({ date, commit }) => date !== run.date || commit !== run.commit)
  return [run, ...others].toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, KEPT)
}

if (import.meta.main) {
  const [file, option] = process.argv.slice(2)
  if (!file) throw new Error("usage: bun bench/history.ts <README.md of a run> [--readme]")
  const measured = await readFile(file, "utf8")
  const { runs: before } = JSON.parse(await readFile(HISTORY, "utf8")) as { runs: Run[] }
  const runs = addRun(before, readRun(measured))
  if (option === "--readme")
    await writeFile(README, replaceSection(await readFile(README, "utf8"), "frameworks", sectionOf(measured)))
  await writeFile(HISTORY, `${JSON.stringify({ runs }, null, 2)}\n`)
  console.log(`${HISTORY}: ${runs.length} runs, the newest of ${runs[0]!.date} at ${runs[0]!.commit}`)
}
