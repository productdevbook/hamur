import { cpus, loadavg, platform, release } from "node:os"
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import { gzipSync } from "node:zlib"
import { linkPackages } from "../../tests/utils/app.ts"
import type { BuildPhase } from "../../packages/hamur/src/build/phases.ts"
import { median, timedRun, type TimedRun } from "../lib.ts"
import type { LargeAppArgs } from "./args.ts"
import { phaseMarkdown, splitProfile, type CpuProfile } from "./profile.ts"
import { planLargeApp, PLAN_VERSION, type LargeAppPlan } from "./plan.ts"
import { writeLargeApp } from "./write.ts"
import { devRows } from "./dev.ts"
import { ssrRows } from "./ssr.ts"
import { exitCode, memoComparison, outputComparison } from "./measure.ts"
import { stepsTable, type StepEvent } from "./steps.ts"
import { BUILD_ENV, editor, fmt, keep, removeBuilt, row, type Edit } from "./util.ts"

const BENCH = join(import.meta.dir, "..")
const REPO = join(BENCH, "..")
const HAMUR = join(REPO, "packages/hamur/bin/hamur.ts")
const PHASES: readonly BuildPhase[] = ["scan", "checks", "cache", "client", "server", "store", "prerender", "output"]

export const largeAppMarkers = (framework: string) => ({
  start: `<!-- large-app-${framework}:start -->`,
  end: `<!-- large-app-${framework}:end -->`,
})

interface Report {
  phases: Record<BuildPhase, { start: number; ms: number }>
  cache: "off" | "miss" | "hit"
}

interface Sample {
  run: TimedRun
  report: Report
  trace: StepEvent[]
  reason?: string
}

interface Row {
  label: string
  samples: Sample[]
  output: { files: number; mb: number }
  client: { files: number; kb: number; gzipKb: number }
  serverKb: number
}

const load = () =>
  loadavg()
    .map((value) => value.toFixed(2))
    .join(" ")

async function files(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  return entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name))
}

/** The SHA-256 of every file of `.output`, by its path from there. */
async function outputHashes(dir: string): Promise<Map<string, string>> {
  const root = join(dir, ".output")
  const hashes = new Map<string, string>()
  for (const file of await files(root))
    hashes.set(
      relative(root, file).split(sep).join("/"),
      new Bun.CryptoHasher("sha256").update(await readFile(file)).digest("hex"),
    )
  return hashes
}

async function measureOutput(dir: string) {
  const all = await files(join(dir, ".output"))
  let bytes = 0
  for (const file of all) bytes += (await stat(file)).size
  let jsFiles = 0
  let raw = 0
  let gzip = 0
  for (const file of await files(join(dir, ".output/public")))
    if (file.endsWith(".js")) {
      const body = await readFile(file)
      jsFiles++
      raw += body.length
      gzip += gzipSync(body).length
    }
  let server = 0
  for (const file of await files(join(dir, ".output/server")))
    if (!file.endsWith(".map")) server += (await stat(file)).size
  return {
    output: { files: all.length, mb: bytes / 1024 / 1024 },
    client: { files: jsFiles, kb: raw / 1024, gzipKb: gzip / 1024 },
    serverKb: server / 1024,
  }
}

const buildCommand = (cache: boolean, ...extra: string[]) => [
  "bun",
  HAMUR,
  "build",
  ".",
  "--preset",
  "bun",
  ...extra,
  ...(cache ? ["--set", "build.cache=true"] : []),
]

interface RowSpec {
  label: string
  cache: boolean
  clean: boolean
  edit?: Edit
  /** The app's directory when it is not the scenario's. */
  dir?: string
}

async function measure(appDir: string, spec: RowSpec, runs: number): Promise<Row> {
  const dir = spec.dir ?? appDir
  const samples: Sample[] = []
  if (spec.edit) timedRun(buildCommand(spec.cache), dir, BUILD_ENV)
  for (let i = 0; i < runs; i++) {
    if (spec.clean) await removeBuilt(dir)
    await spec.edit?.apply(i + 1)
    let run: TimedRun
    try {
      run = timedRun(buildCommand(spec.cache, "--json", "--trace", "--debug"), dir, BUILD_ENV)
    } finally {
      await spec.edit?.restore()
    }
    const report = (await Bun.file(join(dir, ".output/report.json")).json()) as Report
    const { traceEvents } = (await Bun.file(join(dir, ".output/trace.json")).json()) as { traceEvents: StepEvent[] }
    // The scenario's own directory: the workflow uploads its kept/ folder alone.
    await keep(appDir, spec.label, {
      [join(dir, ".output/report.json")]: `report-run-${i + 1}.json`,
      [join(dir, ".output/trace.json")]: `trace-run-${i + 1}.json`,
    })
    const reason = /Build cache: miss, (.+)/.exec(`${run.stdout}\n${run.stderr}`)?.[1]?.trim()
    samples.push({ run, report, trace: traceEvents, ...(reason ? { reason } : {}) })
    console.log(`${spec.label}, run ${i + 1}: ${fmt(run.seconds, 2)} s, cache ${report.cache}`)
  }
  return { label: spec.label, samples, ...(await measureOutput(dir)) }
}

/** The last run of an edit row against a `--force` build of the same edited tree, which empties the content memo. */
async function forcedComparison(dir: string, spec: RowSpec, runs: number) {
  const withMemo = await outputHashes(dir)
  await spec.edit!.apply(runs)
  try {
    timedRun(buildCommand(spec.cache, "--force"), dir, BUILD_ENV)
  } finally {
    await spec.edit!.restore()
  }
  return memoComparison(withMemo, await outputHashes(dir))
}

const cacheCell = (samples: Sample[]) => {
  const seen = [
    ...new Set(
      samples.map((sample) =>
        sample.report.cache === "miss" ? `miss (${sample.reason ?? "no reason printed"})` : sample.report.cache,
      ),
    ),
  ]
  return seen.join(", ")
}

function buildTables(rows: Row[]): string[] {
  const medianOf = (values: number[]) => median(values)
  const cpu = (samples: Sample[]) => {
    const parts = samples.map((s) => (s.run.userSeconds === null ? null : s.run.userSeconds + s.run.systemSeconds!))
    return parts.every((part) => part !== null) ? fmt(medianOf(parts as number[]), 1) : "n/a"
  }
  const rss = (samples: Sample[]) => {
    const values = samples.map((s) => s.run.rssMb).filter((value): value is number => value !== null)
    return values.length ? fmt(medianOf(values)) : "n/a"
  }
  const lines = [
    row([
      "Row",
      "Wall s (median)",
      "Runs, s",
      "User + system s",
      "Peak RSS MB",
      "Build cache",
      ".output",
      "Client JS",
      "Server bundle KB",
    ]),
    row(["---", "---:", "---", "---:", "---:", "---", "---", "---", "---:"]),
  ]
  for (const r of rows)
    lines.push(
      row([
        r.label,
        fmt(medianOf(r.samples.map((s) => s.run.seconds)), 2),
        r.samples.map((s) => fmt(s.run.seconds, 2)).join(", "),
        cpu(r.samples),
        rss(r.samples),
        cacheCell(r.samples),
        `${fmt(r.output.mb, 1)} MB, ${fmt(r.output.files)} files`,
        `${fmt(r.client.files)} files, ${fmt(r.client.kb)} KB raw, ${fmt(r.client.gzipKb)} KB gzip`,
        fmt(r.serverKb),
      ]),
    )
  lines.push("", "Phases, median seconds (`hamur build --json`, `phases` of `report.json`):", "")
  lines.push(row(["Phase", ...rows.map((r) => r.label)]), row(["---", ...rows.map(() => "---:")]))
  const phase = (r: Row, name: BuildPhase) => medianOf(r.samples.map((s) => s.report.phases[name].ms)) / 1000
  for (const name of PHASES) lines.push(row([name, ...rows.map((r) => fmt(phase(r, name), 2))]))
  lines.push(
    row([
      "total",
      ...rows.map((r) =>
        fmt(
          PHASES.reduce((sum, name) => sum + phase(r, name), 0),
          2,
        ),
      ),
    ]),
  )
  lines.push(
    "",
    "Steps of at least 1 % of a row's median wall time, median seconds (`hamur build --trace`, `trace.json`; the plugin lines sum their callbacks):",
    "",
    ...stepsTable(
      rows.map((r) => ({
        label: r.label,
        wall: medianOf(r.samples.map((s) => s.run.seconds)),
        traces: r.samples.map((s) => s.trace),
      })),
    ),
  )
  return lines
}

async function moduleCounts(dir: string): Promise<{ client: number; server: number }> {
  await removeBuilt(dir)
  timedRun(buildCommand(false, "--analyze=json"), dir, BUILD_ENV)
  const stats = (await Bun.file(join(dir, ".hamur/analyze/stats.json")).json()) as Record<
    "client" | "server",
    { chunks: Array<{ packages: Array<{ modules: Array<{ path: string }> }> }> } | undefined
  >
  const count = (target: (typeof stats)["client"]) =>
    new Set(
      target?.chunks.flatMap((chunk) => chunk.packages.flatMap((pkg) => pkg.modules.map((module) => module.path))),
    ).size
  return { client: count(stats.client), server: count(stats.server) }
}

async function profiled(
  dir: string,
  id: string,
  spec: { name: string; cache: boolean; clean: boolean; edit?: Edit },
): Promise<{ written: string[]; coverage: string }> {
  if (spec.clean) await removeBuilt(dir)
  await rm(join(dir, ".hamur/profiles"), { recursive: true, force: true })
  await spec.edit?.apply(1)
  try {
    timedRun(buildCommand(spec.cache, "--cpu-prof", "--cpu-prof-md", "--json"), dir, BUILD_ENV)
  } finally {
    await spec.edit?.restore()
  }
  const report = (await Bun.file(join(dir, ".output/report.json")).json()) as Report
  await keep(dir, `profile ${id}`, { [join(dir, ".output/report.json")]: "report.json" })
  const found = (await readdir(join(dir, ".hamur/profiles"))).filter((name) => name.endsWith(".cpuprofile"))
  if (found.length !== 1)
    throw new Error(`${spec.name}: expected one .cpuprofile in .hamur/profiles, found ${found.length}`)
  const profile = JSON.parse(await readFile(join(dir, ".hamur/profiles", found[0]!), "utf8")) as CpuProfile
  const windows = PHASES.filter((name) => report.phases[name].ms > 0).map((name) => ({ name, ...report.phases[name] }))
  const split = splitProfile(profile, windows)
  const out = join(dir, "profiles", id)
  await mkdir(out, { recursive: true })
  const written: string[] = []
  for (const cut of split.phases) {
    const base = join(out, cut.name)
    await writeFile(`${base}.cpuprofile`, JSON.stringify(cut.profile))
    await writeFile(`${base}.md`, phaseMarkdown(spec.name, cut))
    written.push(`${base}.cpuprofile`, `${base}.md`)
    await keep(dir, `profile ${id}`, {
      [`${base}.cpuprofile`]: `${cut.name}.cpuprofile`,
      [`${base}.md`]: `${cut.name}.md`,
    })
  }
  const share = split.total ? (split.inside / split.total) * 100 : 0
  return {
    written,
    coverage: `${spec.name}: ${fmt(split.inside)} of ${fmt(split.total)} samples (${share.toFixed(1)} %) fall inside a phase window`,
  }
}

function machineLine(started: Date, loadAtStart: string, commit: string, version: string): string {
  return `Machine: ${cpus().length} logical CPUs (${cpus()[0]!.model}), ${platform()} ${release()}. Load average (1, 5, 15 min) at start: ${loadAtStart}. Run on ${started.toISOString().slice(0, 10)}. Bun ${Bun.version}, ${version}, Hamur at commit ${commit} (workspace, not published).`
}

async function packageVersion(name: string): Promise<string> {
  const pkg = JSON.parse(
    await readFile(join(BENCH, "node_modules", name, "package.json"), "utf8").catch(() => "{}"),
  ) as {
    version?: string
  }
  return `${name} ${pkg.version ?? "not installed"}`
}

/** Writes the app, runs the build rows and, with `--profile`, the three profiled builds; returns the section of `bench/results.md` and the exit code the run ends with. */
export async function largeAppScenario(args: LargeAppArgs): Promise<{ section: string; exitCode: 0 | 1 }> {
  const started = new Date()
  const loadAtStart = load()
  const id = `${args.framework}-${args.size}-${args.seed}`
  const dir = join(BENCH, ".work/large-app", id)
  const plan: LargeAppPlan = planLargeApp(args.size, args.seed, args.framework)
  console.log(`large-app: writing ${fmt(plan.files.size)} files to ${relative(REPO, dir)}`)
  await writeLargeApp(dir, plan)
  await linkPackages(dir)

  const build = args.rows.includes("build")
  const elsewhere = join(BENCH, ".work/large-app-elsewhere", id)
  if (build) {
    await writeLargeApp(elsewhere, plan)
    await linkPackages(elsewhere)
  }
  const modules = build ? await moduleCounts(dir) : undefined
  const specs: RowSpec[] = [
    { label: "cold, cache off", cache: false, clean: true },
    { label: "cold, other directory", cache: false, clean: true, dir: elsewhere },
    { label: "cold, cache on", cache: true, clean: true },
    { label: "warm", cache: true, clean: false },
  ]
  for (const kind of ["leaf", "util", "layout"] as const)
    specs.push({ label: `edit ${kind}`, cache: true, clean: false, edit: await editor(dir, plan.edits[kind].file) })
  const rows: Row[] = []
  const checks: { failure?: string }[] = []
  const sameOutput: string[] = []
  if (build) {
    let kept: Map<string, string> | undefined
    for (const spec of specs) {
      rows.push(await measure(dir, spec, args.runs))
      if (spec.label === "cold, cache off") kept = await outputHashes(dir)
      if (spec.dir === elsewhere) {
        const compared = outputComparison(kept!, await outputHashes(elsewhere))
        console.log(compared.line)
        sameOutput.push("", compared.line)
        checks.push(compared)
      }
      if (spec.edit) {
        const compared = await forcedComparison(dir, spec, args.runs)
        console.log(compared.line)
        sameOutput.push("", compared.line)
        checks.push(compared)
      }
    }
  }

  const profileLines: string[] = []
  if (args.profile) {
    const jobs = [
      { name: "cold, cache on", id: "cold-cache-on", cache: true, clean: true },
      { name: "warm", id: "warm", cache: true, clean: false },
      { name: "edit leaf", id: "edit-leaf", cache: true, clean: false, edit: specs[4]!.edit },
    ]
    const coverage: string[] = []
    const written: string[] = []
    for (const job of jobs) {
      const result = await profiled(dir, job.id, job)
      coverage.push(result.coverage)
      written.push(...result.written)
    }
    profileLines.push(
      "",
      "### Phase profiles",
      "",
      "Three extra builds under `hamur build --cpu-prof --cpu-prof-md --json`, each profile cut at the build phases' windows (`splitProfile`).",
      "",
      ...coverage.map((line) => `- ${line}`),
      "",
      ...written.map((path) => `- \`${relative(REPO, path)}\``),
    )
    console.log(written.map((path) => relative(REPO, path)).join("\n"))
    console.log(coverage.join("\n"))
  }

  const devLines: string[] = []
  if (args.rows.includes("dev")) {
    const dev = await devRows(plan, `${dir}-dev`, args.runs)
    devLines.push("", "### Dev rows", "", ...dev.lines)
    for (const failure of dev.failures) {
      console.log(failure)
      checks.push({ failure })
    }
    if (dev.failures.length) devLines.push("", ...dev.failures.map((failure) => `- ${failure}`))
  }
  const ssrLines: string[] = []
  if (args.rows.includes("ssr")) {
    const ssr = await ssrRows(plan, dir, args.runs)
    ssrLines.push("", "### SSR rows", "", ...ssr.lines)
    checks.push(ssr.check)
  }

  const framework = args.framework === "react" ? "React" : "Vue"
  const counts = Object.entries(plan.stats.counts)
    .map(([kind, count]) => `${fmt(count)} ${kind}`)
    .join(", ")
  const { start, end } = largeAppMarkers(args.framework)
  const section = [
    start,
    `## Large app, ${framework}: ${fmt(args.size)} files`,
    "",
    `Size ${fmt(args.size)}, seed ${args.seed}, ${framework}, plan version ${PLAN_VERSION}${args.label ? `, ${args.label}` : ""}. Information only: no row is a target. Regenerate this section alone with \`bun bench/run.ts large-app --framework ${args.framework}\`.`,
    "",
    `- ${machineLine(started, loadAtStart, Bun.spawnSync(["git", "rev-parse", "--short", "HEAD"], { cwd: REPO }).stdout.toString().trim(), await packageVersion(args.framework === "react" ? "react" : "vue"))}`,
    `- Plan: ${counts}; ${fmt(plan.stats.edges)} import edges, fan-in median ${plan.stats.fanIn.median}, p99 ${plan.stats.fanIn.p99}, maximum ${fmt(plan.stats.fanIn.max)}, fan-out mean ${plan.stats.fanOut.mean.toFixed(1)}, maximum ${fmt(plan.stats.fanOut.max)}; ${fmt(plan.routes.length)} planned routes.`,
    ...(modules
      ? [
          `- Modules in the build: ${fmt(modules.client)} in the client, ${fmt(modules.server)} in the server (\`hamur build --analyze=json\`, untimed; packages and Hamur's own included).`,
          `- Build command: \`hamur build --preset bun --json --trace --debug\` under \`NODE_ENV=production\` and \`SOURCE_DATE_EPOCH=${BUILD_ENV.SOURCE_DATE_EPOCH}\`, ${args.runs} runs per row; the edit rows build with \`--set build.cache=true\` and restore the file after each run; \`cold, other directory\` builds the same plan written to \`${relative(REPO, elsewhere)}\`.`,
        ]
      : []),
    `- ${args.runs} runs per row. Load average at end: ${load()}.`,
    ...(modules ? ["", "### Build rows", "", ...buildTables(rows), ...sameOutput, ...profileLines] : []),
    ...devLines,
    ...ssrLines,
    "",
    end,
    "",
  ]
  return { section: section.join("\n"), exitCode: exitCode(checks) }
}
