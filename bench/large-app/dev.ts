import { join } from "node:path"
import { closeBrowsers } from "../../packages/hamur/src/test/browser/page.ts"
import { createPage, hasBrowser, type TestPage } from "../../packages/hamur/src/test/index.ts"
import { freePort } from "../../tests/utils/ports.ts"
import { linkPackages } from "../../tests/utils/app.ts"
import { median } from "../lib.ts"
import type { LargeAppPlan, PlannedRoute } from "./plan.ts"
import { groupPeakKb } from "./proc.ts"
import { editor, fmt, PAGE, row } from "./util.ts"
import { writeLargeApp } from "./write.ts"

const START_TIMEOUT_MS = 300_000
const HMR_TIMEOUT_MS = 30_000
const POLL_MS = 10
const KINDS = ["leaf", "util", "layout"] as const

interface DevRun {
  cold: number
  first: number
  second: number
  hmr: Partial<Record<(typeof KINDS)[number], number>>
  rssMb: number
}

interface Dev {
  origin: string
  pid: number
  stop(): Promise<void>
}

const answered = async (origin: string, route: Pick<PlannedRoute, "path" | "marker">) => {
  const response = await fetch(`${origin}${route.path}`, PAGE).catch(() => undefined)
  if (response?.status === 200 && (await response.text()).includes(route.marker)) return undefined
  return `GET ${route.path} answered ${response?.status ?? "no answer"}, not 200 with "${route.marker}"`
}

async function startDev(dir: string, home: PlannedRoute): Promise<{ dev: Dev; coldMs: number }> {
  const port = freePort()
  const origin = `http://127.0.0.1:${port}`
  const t0 = performance.now()
  const child = Bun.spawn(
    [
      "bun",
      join(import.meta.dir, "../../packages/hamur/bin/hamur.ts"),
      "dev",
      ".",
      "--port",
      String(port),
      "--host",
      "127.0.0.1",
    ],
    {
      cwd: dir,
      env: process.env,
      stdin: "ignore",
      stdout: "ignore",
      stderr: "ignore",
      detached: true,
    },
  )
  const stop = async () => {
    for (const signal of ["SIGTERM", "SIGKILL"] as const) {
      try {
        process.kill(-child.pid, signal)
      } catch {
        return
      }
      if (await Promise.race([child.exited.then(() => true), Bun.sleep(10_000).then(() => false)])) return
    }
  }
  for (;;) {
    if (child.exitCode !== null)
      throw new Error(`hamur dev exited with ${child.exitCode} before answering ${home.path}`)
    if (performance.now() - t0 > START_TIMEOUT_MS) {
      await stop()
      throw new Error(`hamur dev gave no 200 for ${home.path} within ${START_TIMEOUT_MS / 1000} s`)
    }
    if ((await answered(origin, home)) === undefined)
      return { dev: { origin, pid: child.pid, stop }, coldMs: performance.now() - t0 }
    await Bun.sleep(5)
  }
}

async function waitHtml(page: TestPage, includes: string): Promise<boolean> {
  const t0 = performance.now()
  while (performance.now() - t0 < HMR_TIMEOUT_MS) {
    if ((await page.html().catch(() => "")).includes(includes)) return true
    await Bun.sleep(POLL_MS)
  }
  return false
}

/** `RUNS` fresh `hamur dev` children on a fresh copy of the app; a wrong answer is a failure line, not a row. */
export async function devRows(
  plan: LargeAppPlan,
  dir: string,
  runs: number,
): Promise<{ lines: string[]; failures: string[] }> {
  const failures: string[] = []
  const home = plan.routes.find((route) => route.kind === "page" && route.path === "/")!
  const deep = plan.routes.find((route) => route.role === "deep")!
  const browser = hasBrowser()
  const done: DevRun[] = []
  try {
    for (let i = 1; i <= runs; i++) {
      await writeLargeApp(dir, plan)
      await linkPackages(dir)
      const { dev, coldMs } = await startDev(dir, home)
      try {
        const run: DevRun = { cold: coldMs, first: 0, second: 0, hmr: {}, rssMb: 0 }
        let t0 = performance.now()
        let wrong = await answered(dev.origin, deep)
        run.first = performance.now() - t0
        if (wrong) {
          failures.push(wrong)
          continue
        }
        t0 = performance.now()
        wrong = await answered(dev.origin, deep)
        run.second = performance.now() - t0
        if (wrong) {
          failures.push(wrong)
          continue
        }
        if (browser) {
          const page = await createPage()
          try {
            for (const kind of KINDS) {
              const edit = await editor(dir, plan.edits[kind].file)
              const url = `${dev.origin}${plan.edits[kind].route}`
              try {
                await page.goto(url)
              } catch (error) {
                failures.push(`HMR ${kind}: ${error instanceof Error ? error.message : String(error)}`)
                continue
              }
              const token = `LA-EDIT:${i}`
              const start = performance.now()
              await edit.apply(i)
              const shown = await waitHtml(page, token)
              const ms = performance.now() - start
              await edit.restore()
              if (!shown)
                failures.push(
                  `HMR ${kind}: ${plan.edits[kind].route} did not show "${token}" within ${HMR_TIMEOUT_MS / 1000} s`,
                )
              else run.hmr[kind] = ms
              await waitHtml(page, "LA-EDIT:0")
            }
          } finally {
            await page.close()
          }
        }
        run.rssMb = groupPeakKb(dev.pid) / 1024
        done.push(run)
        console.log(`dev, run ${i}: cold ${fmt(run.cold)} ms, first ${fmt(run.first)} ms, second ${fmt(run.second)} ms`)
      } finally {
        await dev.stop()
      }
    }
  } finally {
    if (browser) await closeBrowsers()
  }

  const line = (label: string, values: number[]) =>
    row([label, values.length ? fmt(median(values)) : "n/a", values.map((value) => fmt(value)).join(", ") || "n/a"])
  const lines = [
    "A fresh copy of the app and a fresh `hamur dev` per run.",
    "",
    row(["Row", "Median ms", "Runs, ms"]),
    row(["---", "---:", "---"]),
    line(
      "dev cold start",
      done.map((run) => run.cold),
    ),
    line(
      "first request, deep page",
      done.map((run) => run.first),
    ),
    line(
      "second request",
      done.map((run) => run.second),
    ),
  ]
  for (const kind of KINDS) {
    const values = done.flatMap((run) => (run.hmr[kind] === undefined ? [] : [run.hmr[kind]!]))
    if (browser) lines.push(line(`HMR ${kind}`, values))
    else lines.push(row([`HMR ${kind}`, "skipped: no browser", ""]))
  }
  lines.push(
    "",
    done.length
      ? `Peak RSS of the dev process and its children (\`VmHWM\` summed over the process group, read at the end of a run): median ${fmt(median(done.map((run) => run.rssMb)))} MB, runs ${done.map((run) => fmt(run.rssMb)).join(", ")}.`
      : "Peak RSS: no run completed.",
  )
  return { lines, failures }
}
