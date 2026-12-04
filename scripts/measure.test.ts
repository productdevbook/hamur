import { describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  checkBudget,
  flagged,
  median,
  renderReport,
  sizeDelta,
  type FixtureMetrics,
  type Metrics,
} from "./lib/measurements.ts"

const REPO = join(import.meta.dir, "..")
const MIB = 1024 * 1024

const sizeSet = (raw: number, gzip = Math.round(raw / 3), brotli = Math.round(raw / 4)) => ({
  files: 3,
  raw,
  gzip,
  brotli,
})

function fixture(over: Partial<FixtureMetrics> = {}): FixtureMetrics {
  return {
    source: "aaaa",
    sizes: { client: sizeSet(214_880), initial: sizeSet(151_022), server: sizeSet(402_311) },
    build: { ms: [2000, 2000, 2000], rss: [400 * MIB, 400 * MIB, 400 * MIB] },
    start: { bun: { ms: [60, 60, 60, 60, 60], rss: [58 * MIB, 58 * MIB, 58 * MIB, 58 * MIB, 58 * MIB] } },
    load: { node: { "/blog/hello": [4000, 4000, 4000] } },
    errors: [],
    ...over,
  }
}

function metrics(sha: string, fixtures: Record<string, FixtureMetrics>, cpu = "Test CPU"): Metrics {
  return { version: 1, sha, runner: { cpus: 4, cpu, bun: "1.4.4", node: "v24.1.0" }, fixtures }
}

const HEAD_SHA = "4f2c9a1000000000000000000000000000000000"
const BASE_SHA = "0e1013e000000000000000000000000000000000"
const OLDER_SHA = "9d8c7b6000000000000000000000000000000000"
const same = () => metrics(BASE_SHA, { "conformance-react": fixture() })

describe("report header and base lines", () => {
  test("first line, heading and the base line for the PR's base", () => {
    const text = renderReport({
      head: metrics(HEAD_SHA, { "conformance-react": fixture() }),
      base: { metrics: same() },
      prBase: BASE_SHA,
    })
    const lines = text.split("\n")
    expect(lines[0]).toBe("<!-- hamur-metrics -->")
    expect(lines[1]).toBe("### Measurements of 4f2c9a1")
    expect(text).toContain("\nBase: main @ 0e1013e, this PR's base.\n")
    expect(text).toContain("Information only: this report never fails the check.")
  })

  test("an older base", () => {
    const text = renderReport({
      head: metrics(HEAD_SHA, { "conformance-react": fixture() }),
      base: { metrics: metrics(OLDER_SHA, { "conformance-react": fixture() }) },
      prBase: BASE_SHA,
    })
    expect(text).toContain("Base: main @ 9d8c7b6, the nearest measured commit before this PR's base 0e1013e.")
  })

  test("no base, with the PR's base known", () => {
    const text = renderReport({ head: metrics(HEAD_SHA, { "conformance-react": fixture() }), prBase: BASE_SHA })
    expect(text).toContain(
      "No base metrics: no push run of check.yml on main uploaded hamur-metrics for 0e1013e or the 49 commits before it. Values are shown without deltas.",
    )
    expect(text).not.toContain("Sizes:")
    expect(text).toContain("| 214,880 |")
  })

  test("a base of version 2", () => {
    const text = renderReport({
      head: metrics(HEAD_SHA, { "conformance-react": fixture() }),
      base: { unreadable: { sha: BASE_SHA, version: 2 } },
      prBase: BASE_SHA,
    })
    expect(text).toContain(
      "No base metrics: main @ 0e1013e wrote metrics version 2; this script reads version 1. Values are shown without deltas.",
    )
  })

  test("a push run has no base line, no summary line and no delta", () => {
    const text = renderReport({ head: metrics(HEAD_SHA, { "conformance-react": fixture() }) })
    expect(text).not.toContain("Base:")
    expect(text).not.toContain("No base metrics")
    expect(text).not.toContain("Sizes:")
    expect(text).not.toContain("(+")
  })
})

describe("report values", () => {
  const withHead = (over: Partial<FixtureMetrics>, base: Metrics = same()) =>
    renderReport({
      head: metrics(HEAD_SHA, { "conformance-react": fixture(over) }),
      base: { metrics: base },
      prBase: BASE_SHA,
    })

  test("size deltas, with an equal size and a smaller one", () => {
    const base = metrics(BASE_SHA, {
      "conformance-react": fixture({
        sizes: { client: sizeSet(213_676), initial: sizeSet(151_022), server: sizeSet(403_191) },
      }),
    })
    const text = withHead({}, base)
    expect(text).toContain("214,880 (+1,204, +0.6 %)")
    expect(text).toContain("151,022 (0)")
    expect(text).toContain("402,311 (−880, −0.2 %)")
  })

  test("a build time is bold only past 10 %", () => {
    const base = metrics(BASE_SHA, { "conformance-react": fixture({ build: { ms: [1000], rss: [400 * MIB] } }) })
    expect(withHead({ build: { ms: [1099], rss: [400 * MIB] } }, base)).toContain("1.10 s (+9.9 %)")
    expect(withHead({ build: { ms: [1101], rss: [400 * MIB] } }, base)).toContain("1.10 s (**+10.1 %**)")
  })

  test("a cold start under the 5 ms floor is plain", () => {
    const base = metrics(BASE_SHA, { "conformance-react": fixture({ start: { bun: { ms: [40], rss: [58 * MIB] } } }) })
    const text = withHead({ start: { bun: { ms: [44], rss: [58 * MIB] } } }, base)
    expect(text).toContain("44 ms (+10.0 %)")
    expect(text).toContain("Past the noise threshold (±10 %): none.")
  })

  test("an RSS 3 MiB over 20 MiB is bold and named in the summary", () => {
    const base = metrics(BASE_SHA, { "conformance-react": fixture({ start: { bun: { ms: [60], rss: [20 * MIB] } } }) })
    const text = withHead({ start: { bun: { ms: [60], rss: [23 * MIB] } } }, base)
    expect(text).toContain("23.0 MiB (**+15.0 %**)")
    expect(text).toContain("Past the noise threshold (±10 %): conformance-react on bun idle RSS.")
  })

  test("a throughput drop names the route", () => {
    const text = withHead({ load: { node: { "/blog/hello": [3000, 3000, 3000] } } })
    expect(text).toContain("3,000 (**−25.0 %**)")
    expect(text).toContain("conformance-react on node /blog/hello req/s")
  })

  test("the summary counts the changed sizes", () => {
    const text = withHead({ sizes: { client: sizeSet(214_881), initial: sizeSet(151_022), server: sizeSet(402_311) } })
    expect(text).toContain("Sizes: 1 of 3 changed. Past the noise threshold (±10 %): none.")
  })

  test("new and removed rows", () => {
    const base = metrics(BASE_SHA, { "conformance-react": fixture(), "conformance-solid": fixture() })
    const text = renderReport({
      head: metrics(HEAD_SHA, { "conformance-react": fixture(), "conformance-vue": fixture() }),
      base: { metrics: base },
      prBase: BASE_SHA,
    })
    expect(text).toMatch(/\| conformance-vue \| client \| 214,880 \(new\)/)
    expect(text).toMatch(/\| conformance-solid \| client \| removed \(was 214,880\)/)
  })

  test("a differing source gets the dagger and its footnote", () => {
    const text = withHead({ source: "bbbb" })
    expect(text).toContain("conformance-react †")
    expect(text.trimEnd().split("\n").at(-1)).toBe(
      "† the fixture's own files differ from the base's, so its deltas include the change to the app.",
    )
    expect(withHead({})).not.toContain("†")
  })

  test("the CPU line when the runners differ", () => {
    const text = renderReport({
      head: metrics(HEAD_SHA, { "conformance-react": fixture() }, "Other CPU"),
      base: { metrics: same() },
      prBase: BASE_SHA,
    })
    expect(text).toContain(
      "The base ran on 4 × Test CPU, this run on 4 × Other CPU; time and RSS deltas compare different machines.",
    )
    expect(withHead({})).not.toContain("The base ran on")
  })

  test("a failed phase shows error cells and the error line", () => {
    const failed: FixtureMetrics = {
      source: "aaaa",
      errors: ["conformance-react: hamur build --preset bun exited 1: boom"],
    }
    const text = renderReport({ head: metrics(HEAD_SHA, { "conformance-react": failed }) })
    expect(text).toMatch(/\| conformance-react \| client \| error \| error \| error \|/)
    expect(text).toMatch(/\| conformance-react \| error \| error \|/)
    expect(text).toContain("\nconformance-react: hamur build --preset bun exited 1: boom\n")
  })
})

describe("pure helpers", () => {
  test("median, size delta and the noise rule", () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([1, 2, 3, 4])).toBe(2.5)
    expect(median([])).toBeNull()
    expect(sizeDelta(10, 10)).toBe("(0)")
    expect(flagged(1101, 1000, 50)).toBe(true)
    expect(flagged(1100, 1000, 50)).toBe(false)
    expect(flagged(1500, 1000, 600)).toBe(false)
  })
})

describe("budget", () => {
  const measured = metrics(HEAD_SHA, {
    "conformance-react": fixture({
      sizes: {
        client: sizeSet(1000),
        initial: { files: 2, raw: 150_000, gzip: 60_000, brotli: 46_210 },
        server: sizeSet(2000),
      },
    }),
  })

  test("over budget", () => {
    const result = checkBudget(
      measured,
      { "conformance-react": { "initial.brotli": 45_000 } },
      "bench/size-budget.json",
    )
    expect(result).toEqual({
      code: 1,
      lines: [
        "size budget: conformance-react initial brotli is 46,210 B, 1,210 B over its budget of 45,000 B (bench/size-budget.json)",
      ],
    })
  })

  test("within budget", () => {
    expect(checkBudget(measured, { "conformance-react": { "initial.brotli": 50_000 } }, "b.json")).toEqual({
      code: 0,
      lines: ["size budget: 1 sizes within budget"],
    })
  })

  test("an unknown fixture and an unknown size", () => {
    expect(checkBudget(measured, { "conformance-reakt": { "initial.brotli": 1 } }, "b.json").code).toBe(2)
    const bad = checkBudget(measured, { "conformance-react": { "client.zstd": 1 } }, "b.json")
    expect(bad).toEqual({
      code: 2,
      lines: [
        'b.json: conformance-react."client.zstd" is not a size; use client, initial or server with raw, gzip or brotli',
      ],
    })
  })

  test("the command exits with the code and prints the line", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-measure-test-"))
    try {
      await writeFile(join(dir, "metrics.json"), JSON.stringify(measured))
      const budgetFile = join(dir, "budget.json")
      const run = async (budget: object) => {
        await writeFile(budgetFile, JSON.stringify(budget))
        const proc = Bun.spawn(
          [
            "bun",
            join(REPO, "scripts/measure.ts"),
            "budget",
            "--metrics",
            join(dir, "metrics.json"),
            "--budget",
            budgetFile,
          ],
          { stdout: "pipe", stderr: "pipe" },
        )
        const [out, err, code] = await Promise.all([
          new Response(proc.stdout).text(),
          new Response(proc.stderr).text(),
          proc.exited,
        ])
        return { out: out + err, code }
      }
      expect(await run({ "conformance-react": { "initial.brotli": 45_000 } })).toEqual({
        out: `size budget: conformance-react initial brotli is 46,210 B, 1,210 B over its budget of 45,000 B (${budgetFile})\n`,
        code: 1,
      })
      expect(await run({ "conformance-react": { "initial.brotli": 50_000 } })).toEqual({
        out: "size budget: 1 sizes within budget\n",
        code: 0,
      })
      expect((await run({ "conformance-reakt": { "initial.brotli": 1 } })).code).toBe(2)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe("the workflow and the shared bench code", () => {
  interface Step {
    name?: string
    uses?: string
    run?: string
    if?: string
    with?: Record<string, unknown>
    env?: Record<string, string>
  }
  interface Workflow {
    jobs: Record<
      string,
      {
        needs?: unknown
        if?: string
        "continue-on-error"?: boolean
        permissions?: Record<string, string>
        "timeout-minutes"?: number
        steps: Step[]
      }
    >
  }
  const workflow = async () =>
    Bun.YAML.parse(await readFile(join(REPO, ".github/workflows/check.yml"), "utf8")) as Workflow

  test("job metrics", async () => {
    const job = (await workflow()).jobs.metrics!
    expect(job).toBeDefined()
    expect(job.needs).toBe("gate")
    expect(job.if).toBe(
      "${{ !cancelled() && github.event_name != 'schedule' && !contains(fromJSON(needs.gate.outputs.skip || '[]'), 'metrics') }}",
    )
    expect(job["continue-on-error"]).toBe(true)
    expect(job["timeout-minutes"]).toBe(25)
    expect(job.permissions).toEqual({ contents: "read", actions: "read" })
    const checkout = job.steps.find((step) => step.uses?.startsWith("actions/checkout@"))!
    expect(checkout.with?.["fetch-depth"]).toBe(2)
  })

  test("the measure step, the artifact, the base lookup, the report and the comment", async () => {
    const jobs = (await workflow()).jobs
    const steps = jobs.metrics!.steps
    const measure = steps.find((step) => step.run?.includes("measure.ts run"))!
    expect(measure.run).toContain('--out "$RUNNER_TEMP/metrics.json"')
    expect(measure.env?.HAMUR_MEASURE_SHA).toBe("${{ github.event.pull_request.head.sha || github.sha }}")
    const upload = steps.find((step) =>
      step.uses?.startsWith("actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9"),
    )!
    expect(upload.with?.name).toBe("hamur-metrics")
    expect(upload.with?.["retention-days"]).toBe("${{ github.event_name == 'push' && 90 || 14 }}")
    const lookup = steps.find((step) => step.run?.includes("HEAD^1"))!
    expect(lookup.if).toBe("github.event_name == 'pull_request'")
    expect(lookup.run).toContain("commits?sha=$BASE&per_page=50")
    expect(lookup.run).toContain("event=push&branch=main")
    expect(lookup.run).toContain("gh run download")
    const report = steps.find((step) => step.run?.includes("measure.ts report"))!
    expect(report.run).toContain("--pr-base")
    expect(report.run).toContain("--base")
    expect(report.run).toContain('>> "$GITHUB_STEP_SUMMARY"')
    const commenter = jobs["metrics-comment"]!
    expect(commenter.needs).toBe("metrics")
    expect(commenter.if).toBe("github.event_name == 'pull_request' && needs.metrics.outputs.report != ''")
    expect(commenter.permissions).toEqual({ "pull-requests": "write" })
    expect(commenter.steps).toHaveLength(1)
    const comment = commenter.steps[0]!
    expect(comment.run).toContain("<!-- hamur-metrics -->")
    expect(comment.run).toContain("-X PATCH")
    expect(comment.run).toContain("-X POST")
    expect(comment.run).toContain("github-actions[bot]")
    expect(comment.run).toContain(
      "the token cannot comment on this pull request (a fork); the report is in the job summary",
    )
  })

  test("no step commits, pushes or runs the budget, and no budget file exists", async () => {
    const forbidden = new RegExp(["git commit", "git pu" + "sh", "measure\\.ts budget"].join("|"))
    for (const step of (await workflow()).jobs.metrics!.steps) expect(step.run ?? "").not.toMatch(forbidden)
    expect(existsSync(join(REPO, "bench/size-budget.json"))).toBe(false)
  })

  test("bench/lib.ts holds the shared code and neither script defines it", async () => {
    const lib = await readFile(join(REPO, "bench/lib.ts"), "utf8")
    for (const name of ["startProcess", "oha", "OHA_IMAGE", "CONNECTIONS", "clientJs"]) {
      expect(lib).toMatch(new RegExp(`export (async )?(function|const) ${name}\\b`))
      for (const file of ["bench/run.ts", "scripts/measure.ts"]) {
        const text = await readFile(join(REPO, file), "utf8")
        expect(text).not.toMatch(new RegExp(`(function|const|let) ${name}\\b`))
      }
    }
    expect(await readFile(join(REPO, "bench/run.ts"), "utf8")).toContain('from "./lib.ts"')
    expect(await readFile(join(REPO, "scripts/measure.ts"), "utf8")).toContain('from "../bench/lib.ts"')
  })
})
