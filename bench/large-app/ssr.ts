import { readdir, stat } from "node:fs/promises"
import { join } from "node:path"
import { freePort } from "../../tests/utils/ports.ts"
import { median, oha, startProcess, timedRun, type Server } from "../lib.ts"
import { routeCheck, rotated, type RouteCheck } from "./measure.ts"
import type { LargeAppPlan, PlannedRoute } from "./plan.ts"
import { cpuOf, resetPeak, rssOf } from "./proc.ts"
import { BUILD_ENV, fmt, PAGE, removeBuilt, row } from "./util.ts"

const DURATION = 10
const WARMUP = 3
const START_TIMEOUT_MS = 180_000
const HAMUR = join(import.meta.dir, "../../packages/hamur/bin/hamur.ts")
const ROLES = ["deep", "data", "api"] as const

interface Sample {
  rps: number
  p50Ms: number
  p99Ms: number
  cpuMicros: number
  peakMb: number
  ok: number
  total: number
}

async function serverBytes(dir: string): Promise<number> {
  let bytes = 0
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  for (const entry of entries) if (entry.isFile()) bytes += (await stat(join(entry.parentPath, entry.name))).size
  return bytes
}

async function inMarker(origin: string, route: PlannedRoute) {
  const response = await fetch(`${origin}${route.path}`, PAGE).catch(() => undefined)
  return response?.status === 200 && (await response.text()).includes(route.marker)
}

/** A cache-off build served by `bun .output/server/index.mjs`: the route check, cold start, idle RSS, size and the oha rounds of the three role pages. */
export async function ssrRows(
  plan: LargeAppPlan,
  dir: string,
  runs: number,
): Promise<{ lines: string[]; check: RouteCheck }> {
  await removeBuilt(dir)
  timedRun(["bun", HAMUR, "build", ".", "--preset", "bun"], dir, BUILD_ENV)
  const home = plan.routes.find((route) => route.kind === "page" && route.path === "/")!
  const pages = ROLES.map((role) => ({ role, route: plan.routes.find((route) => route.role === role)! }))
  const start = () => {
    const port = freePort()
    return startProcess(
      dir,
      ["bun", ".output/server/index.mjs"],
      port,
      (origin) => inMarker(origin, home),
      START_TIMEOUT_MS,
    )
  }

  let check: RouteCheck | undefined
  const cold: number[] = []
  const idle: number[] = []
  const samples = new Map(pages.map((page) => [page.role, [] as Sample[]]))
  let server: Server | undefined
  try {
    server = await start()
    for (let i = 0; i < runs; i++) {
      cold.push(server.startMs)
      await Bun.sleep(1000)
      idle.push(rssOf(server.pid, "VmRSS") / 1024)
      if (i === 0) {
        const origin = server.origin
        check = await routeCheck(plan.routes, (path) => fetch(`${origin}${path}`, PAGE))
        console.log(check.line)
      }
      if (i === runs - 1) break
      const old = server
      server = undefined
      await old.stop()
      server = await start()
    }

    const live = server
    for (const { route } of pages) oha(`${live.origin}${route.path}`, WARMUP)
    for (let round = 0; round < runs; round++)
      for (const { role, route } of rotated(pages, round)) {
        const reset = resetPeak(live.pid)
        const before = cpuOf(live.pid)
        const r = oha(`${live.origin}${route.path}`, DURATION)
        const used = cpuOf(live.pid) - before
        const sample = {
          rps: r.rps,
          p50Ms: r.p50Ms,
          p99Ms: r.p99Ms,
          cpuMicros: r.total ? used / r.total : Number.NaN,
          peakMb: reset ? rssOf(live.pid, "VmHWM") / 1024 : Number.NaN,
          ok: r.ok,
          total: r.total,
        }
        samples.get(role)!.push(sample)
        console.log(
          `ssr ${role} round ${round + 1}: ${fmt(r.rps)} req/s, p50 ${fmt(r.p50Ms, 1)} ms, p99 ${fmt(r.p99Ms, 1)} ms, ${fmt(r.ok)}/${fmt(r.total)} ok`,
        )
      }
  } finally {
    await server?.stop()
  }

  const of = (role: (typeof ROLES)[number], pick: (sample: Sample) => number) => median(samples.get(role)!.map(pick))
  const lines = [
    check!.line,
    "",
    row(["Row", "Median", "Runs"]),
    row(["---", "---:", "---"]),
    row(["cold start, ms", fmt(median(cold)), cold.map((value) => fmt(value)).join(", ")]),
    row(["idle RSS after 1 s, MB", fmt(median(idle)), idle.map((value) => fmt(value)).join(", ")]),
    row([".output/server, MB", fmt((await serverBytes(join(dir, ".output/server"))) / 1024 / 1024, 1), ""]),
    "",
    row(["Page", "Path", "Req/s", "p50 ms", "p99 ms", "CPU µs per request", "Peak RSS MB", "200 of all"]),
    row(["---", "---", "---:", "---:", "---:", "---:", "---:", "---"]),
  ]
  for (const { role, route } of pages) {
    const list = samples.get(role)!
    const cpu = of(role, (sample) => sample.cpuMicros)
    lines.push(
      row([
        role,
        `\`${route.path}\``,
        fmt(of(role, (sample) => sample.rps)),
        fmt(
          of(role, (sample) => sample.p50Ms),
          2,
        ),
        fmt(
          of(role, (sample) => sample.p99Ms),
          2,
        ),
        Number.isNaN(cpu) ? "n/a" : fmt(cpu),
        Number.isNaN(of(role, (sample) => sample.peakMb)) ? "n/a" : fmt(of(role, (sample) => sample.peakMb)),
        `${fmt(list.reduce((sum, sample) => sum + sample.ok, 0))} of ${fmt(list.reduce((sum, sample) => sum + sample.total, 0))}`,
      ]),
    )
  }
  lines.push(
    "",
    `\`oha\` at 50 connections for ${DURATION} s after ${WARMUP} s of warm-up per page, ${runs} rounds, each round all three pages in a rotated order; medians. CPU is user plus system time of the server process (\`/proc/<pid>/stat\`) over the run divided by the requests answered; peak RSS is \`VmHWM\` after resetting it before each run.`,
  )
  return { lines, check: check! }
}
