export const MARKER = "<!-- hamur-metrics -->"
export const NOISE = 0.1
const MIB = 1024 * 1024
export const FLOORS = { build: 50, start: 5, rss: 2 * MIB } as const

export const FIXTURES = [
  "conformance-html",
  "conformance-preact",
  "conformance-react",
  "conformance-solid",
  "conformance-svelte",
  "conformance-vue",
] as const
export const LOAD_FIXTURES = ["conformance-react", "conformance-html"]
export const NODE_FIXTURES = ["conformance-react", "conformance-html"]
export const ROUTES = ["/", "/blog/hello", "/api/hello"]
export const PARTS = ["client", "initial", "server"] as const
export const CODINGS = ["raw", "gzip", "brotli"] as const
export const RUNTIMES = ["bun", "node"] as const

export type Part = (typeof PARTS)[number]
export type Coding = (typeof CODINGS)[number]
export type Runtime = (typeof RUNTIMES)[number]

export interface SizeSet {
  files: number
  raw: number
  gzip: number
  brotli: number
}

export interface Timing {
  ms: number[]
  rss: (number | null)[]
}

export interface FixtureMetrics {
  source: string
  sizes?: Record<Part, SizeSet>
  build?: Timing
  start?: Partial<Record<Runtime, Timing>>
  load?: Partial<Record<Runtime, Record<string, number[]>>>
  errors: string[]
}

export interface Metrics {
  version: 1
  sha: string
  runner: { cpus: number; cpu: string; bun: string; node: string }
  fixtures: Record<string, FixtureMetrics>
}

export interface BaseInput {
  /** What `--base` held: a version 1 metrics object, or the sha and version of one this script cannot read. */
  metrics?: Metrics
  unreadable?: { sha: string; version: unknown }
}

export interface ReportInput {
  head: Metrics
  base?: BaseInput
  prBase?: string
}

export const USAGE =
  "usage: bun scripts/measure.ts run --out <file> [--fixtures-root <dir>] [--fixtures <a,b>] [--runs <n>] [--skip rps] | report --head <file> [--base <file>] [--pr-base <sha>] --out <file> | budget --metrics <file> --budget <file>"

export const unknownFixture = (name: string) =>
  `measure: unknown fixture "${name}"; measured fixtures are ${FIXTURES.join(", ")}`

export function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

const medianOf = (values: (number | null)[]) => median(values.filter((value): value is number => value !== null))

const MINUS = "−"
const int = (n: number) => Math.round(n).toLocaleString("en-US")
const signed = (text: string, negative: boolean) => (negative ? `${MINUS}${text}` : `+${text}`)
const percent = (ratio: number) => `${signed(Math.abs(ratio * 100).toFixed(1), ratio < 0)} %`

export function sizeDelta(head: number, base: number): string {
  const diff = head - base
  if (diff === 0) return "(0)"
  const bytes = signed(int(Math.abs(diff)), diff < 0)
  return base === 0 ? `(${bytes})` : `(${bytes}, ${percent(diff / base)})`
}

export function flagged(head: number, base: number, floor = 0): boolean {
  const diff = Math.abs(head - base)
  return diff > NOISE * Math.abs(base) && diff > floor
}

interface Figure {
  head: number | null
  base: number | null | undefined
  floor: number
  format: (value: number) => string
  present: boolean
}

interface Cell {
  text: string
  flagged: boolean
}

function figureCell(figure: Figure, hasBase: boolean, errored: boolean): Cell {
  const { head, base, floor, format, present } = figure
  if (head === null) {
    if (present) return { text: "n/a", flagged: false }
    if (errored) return { text: "error", flagged: false }
    if (base !== undefined && base !== null) return { text: `removed (was ${format(base)})`, flagged: false }
    return { text: "n/a", flagged: false }
  }
  if (!hasBase) return { text: format(head), flagged: false }
  if (base === undefined) return { text: `${format(head)} (new)`, flagged: false }
  if (base === null || base === 0) return { text: format(head), flagged: false }
  const hit = flagged(head, base, floor)
  const delta = percent((head - base) / base)
  return { text: `${format(head)} (${hit ? `**${delta}**` : delta})`, flagged: hit }
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} s`
const millis = (ms: number) => `${Math.round(ms)} ms`
const mib = (bytes: number) => `${(bytes / MIB).toFixed(1)} MiB`
const rate = (value: number) => int(value)

const sha7 = (sha: string) => sha.slice(0, 7)
const table = (header: string[], rows: string[][]) => [
  `| ${header.join(" | ")} |`,
  `|${header.map(() => "---").join("|")}|`,
  ...rows.map((row) => `| ${row.join(" | ")} |`),
]

function fixtureNames(head: Metrics, base: Metrics | undefined): string[] {
  return [...new Set([...Object.keys(head.fixtures), ...Object.keys(base?.fixtures ?? {})])].sort()
}

function routeOrder(routes: string[]): string[] {
  const known = ROUTES.filter((route) => routes.includes(route))
  return [...known, ...routes.filter((route) => !ROUTES.includes(route)).sort()]
}

function expectedRuntimes(name: string): Runtime[] {
  return NODE_FIXTURES.includes(name) ? ["bun", "node"] : ["bun"]
}

export function renderReport({ head, base, prBase }: ReportInput): string {
  const baseMetrics = base?.metrics
  const hasBase = baseMetrics !== undefined
  const names = fixtureNames(head, baseMetrics)
  const flags: string[] = []
  const changedMark = (name: string) => {
    const before = baseMetrics?.fixtures[name]
    const now = head.fixtures[name]
    return before && now && before.source !== now.source ? `${name} †` : name
  }
  const anyChanged = names.some((name) => changedMark(name).endsWith("†"))
  const flag = (cell: Cell, name: string, figure: string) => {
    if (cell.flagged) flags.push(`${name} ${figure}`)
    return cell.text
  }

  const sizeRows: string[][] = []
  let sizePairs = 0
  let sizeChanged = 0
  for (const name of names) {
    const now = head.fixtures[name]
    const before = baseMetrics?.fixtures[name]
    const errored = !!now?.errors.length
    for (const part of PARTS) {
      const a = now?.sizes?.[part]
      const b = before?.sizes?.[part]
      if (!a && !b && !(errored && now)) continue
      if (a) {
        sizePairs++
        if (hasBase && (!b || b.files !== a.files || CODINGS.some((coding) => a[coding] !== b[coding]))) sizeChanged++
      }
      const cells = CODINGS.map((coding) => {
        if (!a) return errored || !b ? "error" : `removed (was ${int(b[coding])})`
        if (!hasBase) return int(a[coding])
        if (!b) return `${int(a[coding])} (new)`
        return `${int(a[coding])} ${sizeDelta(a[coding], b[coding])}`
      })
      sizeRows.push([changedMark(name), part, ...cells])
    }
  }

  const buildRows: string[][] = []
  for (const name of names) {
    const now = head.fixtures[name]
    const before = baseMetrics?.fixtures[name]
    const errored = !!now?.errors.length
    if (!now?.build && !before?.build && !errored) continue
    const time = figureCell(
      {
        head: now?.build ? medianOf(now.build.ms) : null,
        base: before ? (before.build ? medianOf(before.build.ms) : undefined) : undefined,
        floor: FLOORS.build,
        format: seconds,
        present: !!now?.build,
      },
      hasBase,
      errored,
    )
    const rss = figureCell(
      {
        head: now?.build ? medianOf(now.build.rss) : null,
        base: before ? (before.build ? medianOf(before.build.rss) : undefined) : undefined,
        floor: FLOORS.rss,
        format: mib,
        present: !!now?.build,
      },
      hasBase,
      errored,
    )
    buildRows.push([changedMark(name), flag(time, name, "build time"), flag(rss, name, "build RSS")])
  }

  const startRows: string[][] = []
  for (const name of names) {
    const now = head.fixtures[name]
    const before = baseMetrics?.fixtures[name]
    const errored = !!now?.errors.length
    for (const runtime of RUNTIMES) {
      const a = now?.start?.[runtime]
      const b = before?.start?.[runtime]
      if (!a && !b && !(errored && now && expectedRuntimes(name).includes(runtime))) continue
      const pick = (timing: Timing | undefined, key: "ms" | "rss") => (timing ? medianOf(timing[key]) : null)
      const baseOf = (key: "ms" | "rss") => (before ? (b ? pick(b, key) : undefined) : undefined)
      const cold = figureCell(
        { head: pick(a, "ms"), base: baseOf("ms"), floor: FLOORS.start, format: millis, present: !!a },
        hasBase,
        errored,
      )
      const idle = figureCell(
        { head: pick(a, "rss"), base: baseOf("rss"), floor: FLOORS.rss, format: mib, present: !!a },
        hasBase,
        errored,
      )
      startRows.push([
        changedMark(name),
        runtime,
        flag(cold, name, `on ${runtime} cold start`),
        flag(idle, name, `on ${runtime} idle RSS`),
      ])
    }
  }

  const loadRows: string[][] = []
  for (const name of names) {
    const now = head.fixtures[name]
    const before = baseMetrics?.fixtures[name]
    for (const runtime of RUNTIMES) {
      const a = now?.load?.[runtime]
      const b = before?.load?.[runtime]
      if (!a) continue
      for (const route of routeOrder([...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])])) {
        const value = figureCell(
          {
            head: a?.[route] ? medianOf(a[route]!) : null,
            base: before ? (b?.[route] ? medianOf(b[route]!) : undefined) : undefined,
            floor: 0,
            format: rate,
            present: !!a?.[route],
          },
          hasBase,
          false,
        )
        loadRows.push([changedMark(name), runtime, route, flag(value, name, `on ${runtime} ${route} req/s`)])
      }
    }
  }

  const buildRuns = Math.max(0, ...Object.values(head.fixtures).map((fixture) => fixture.build?.ms.length ?? 0))
  const startRuns = Math.max(
    0,
    ...Object.values(head.fixtures).flatMap((fixture) =>
      Object.values(fixture.start ?? {}).map((timing) => timing.ms.length),
    ),
  )
  const loadRuns = Math.max(
    0,
    ...Object.values(head.fixtures).flatMap((fixture) =>
      Object.values(fixture.load ?? {}).flatMap((routes) => Object.values(routes).map((runs) => runs.length)),
    ),
  )

  const out = [MARKER, `### Measurements of ${sha7(head.sha)}`, ""]
  const summary: string[] = []
  if (base?.unreadable) {
    summary.push(
      `No base metrics: main @ ${sha7(base.unreadable.sha)} wrote metrics version ${String(base.unreadable.version)}; this script reads version 1. Values are shown without deltas.`,
    )
  } else if (baseMetrics) {
    summary.push(
      !prBase || sha7(baseMetrics.sha) === sha7(prBase)
        ? `Base: main @ ${sha7(baseMetrics.sha)}, this PR's base.`
        : `Base: main @ ${sha7(baseMetrics.sha)}, the nearest measured commit before this PR's base ${sha7(prBase)}.`,
    )
  } else if (prBase) {
    summary.push(
      `No base metrics: no push run of check.yml on main uploaded hamur-metrics for ${sha7(prBase)} or the 49 commits before it. Values are shown without deltas.`,
    )
  }
  if (baseMetrics) {
    summary.push(
      `Sizes: ${sizeChanged} of ${sizePairs} changed. Past the noise threshold (±${NOISE * 100} %): ${flags.length ? flags.join(", ") : "none"}.`,
    )
    if (baseMetrics.runner.cpu !== head.runner.cpu) {
      summary.push(
        `The base ran on ${baseMetrics.runner.cpus} × ${baseMetrics.runner.cpu}, this run on ${head.runner.cpus} × ${head.runner.cpu}; time and RSS deltas compare different machines.`,
      )
    }
  }
  if (summary.length) out.push(...summary, "")

  if (sizeRows.length)
    out.push(
      "#### Bundle size (bytes, `bun` preset)",
      "",
      ...table(["Fixture", "Part", "Raw", "Gzip", "Brotli"], sizeRows),
      "",
    )
  if (buildRows.length)
    out.push(
      `#### Build (\`bun\` preset, median of ${buildRuns})`,
      "",
      ...table(["Fixture", "Time", "Peak RSS"], buildRows),
      "",
    )
  if (startRows.length)
    out.push(
      `#### Server start (median of ${startRuns})`,
      "",
      ...table(["Fixture", "Runtime", "Cold start", "Idle RSS"], startRows),
      "",
    )
  if (loadRows.length)
    out.push(
      `#### Requests per second (oha, 50 connections, median of ${loadRuns} × 5 s)`,
      "",
      ...table(["Fixture", "Runtime", "Route", "req/s"], loadRows),
      "",
    )

  for (const name of names) for (const error of head.fixtures[name]?.errors ?? []) out.push(error, "")

  out.push(
    `Information only: this report never fails the check. Runner: ${head.runner.cpus} × ${head.runner.cpu}, Bun ${head.runner.bun}, Node ${head.runner.node}.`,
  )
  if (anyChanged)
    out.push("", "† the fixture's own files differ from the base's, so its deltas include the change to the app.")
  return `${out.join("\n")}\n`
}

export type Budget = Record<string, Record<string, number>>

export interface BudgetResult {
  code: 0 | 1 | 2
  lines: string[]
}

export function checkBudget(metrics: Metrics, budget: Budget, file: string): BudgetResult {
  const problems: string[] = []
  for (const [name, limits] of Object.entries(budget)) {
    if (!(FIXTURES as readonly string[]).includes(name)) {
      problems.push(`${file}: "${name}" is not a measured fixture (measured: ${FIXTURES.join(", ")})`)
      continue
    }
    for (const key of Object.keys(limits)) {
      const [part, coding, ...rest] = key.split(".")
      if (
        rest.length ||
        !(PARTS as readonly string[]).includes(part!) ||
        !(CODINGS as readonly string[]).includes(coding!)
      ) {
        problems.push(`${file}: ${name}."${key}" is not a size; use client, initial or server with raw, gzip or brotli`)
      }
    }
  }
  if (problems.length) return { code: 2, lines: problems }

  const over: string[] = []
  let checked = 0
  for (const [name, limits] of Object.entries(budget)) {
    for (const [key, limit] of Object.entries(limits)) {
      const [part, coding] = key.split(".") as [Part, Coding]
      const measured = metrics.fixtures[name]?.sizes?.[part]?.[coding]
      if (measured === undefined) {
        over.push(`size budget: ${name} ${part} ${coding} was not measured (${file})`)
      } else if (measured > limit) {
        over.push(
          `size budget: ${name} ${part} ${coding} is ${int(measured)} B, ${int(measured - limit)} B over its budget of ${int(limit)} B (${file})`,
        )
      }
      checked++
    }
  }
  return over.length ? { code: 1, lines: over } : { code: 0, lines: [`size budget: ${checked} sizes within budget`] }
}
