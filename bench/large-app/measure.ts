import type { PlannedRoute } from "./plan.ts"

const CLOCK_TICKS = 100

/** Fields of `/proc/<pid>/stat` after the process name, which may hold spaces and parentheses: `[0]` is the state (field 3). */
function afterName(statText: string): string[] {
  const close = statText.lastIndexOf(") ")
  const rest = close === -1 ? undefined : statText.slice(close + 2)
  if (rest === undefined) throw new Error(`not a /proc/<pid>/stat line: ${JSON.stringify(statText.slice(0, 80))}`)
  return rest.trim().split(" ")
}

/** User plus system CPU time of a process, in microseconds (`utime` and `stime`, fields 14 and 15, in clock ticks of 100 per second). */
export function cpuMicros(statText: string): number {
  const fields = afterName(statText)
  return (Number(fields[11]) + Number(fields[12])) * (1_000_000 / CLOCK_TICKS)
}

/** The process group of a process (field 5 of `/proc/<pid>/stat`). */
export function processGroup(statText: string): number {
  return Number(afterName(statText)[2])
}

/** A `Vm…` field of `/proc/<pid>/status` in kB. */
export function rssKb(statusText: string, field: "VmHWM" | "VmRSS"): number {
  const value = new RegExp(`^${field}:\\s+(\\d+) kB$`, "m").exec(statusText)?.[1]
  if (value === undefined) throw new Error(`no ${field} line in the status text`)
  return Number(value)
}

/** `report.json` is written with `phases` and `cache` as its last two keys, at the first indent: the object they form is the file's tail from `"phases"` on. */
export function summaryOfTail<T>(tail: string): T {
  const start = tail.lastIndexOf('\n  "phases": ')
  if (start === -1) throw new Error("report.json: no top-level phases key in its last bytes")
  return JSON.parse(`{${tail.slice(start)}`) as T
}

/** The order of the pages in round `round` (counted from 0): the list rotated left by one place per round. */
export function rotated<T>(pages: readonly T[], round: number): T[] {
  const shift = pages.length === 0 ? 0 : round % pages.length
  return [...pages.slice(shift), ...pages.slice(0, shift)]
}

export interface Answer {
  status: number
  text(): Promise<string>
}

export interface RouteCheck {
  total: number
  answered: number
  failure?: string
  line: string
}

export const ROUTE_CHECK_CONCURRENCY = 32

/** Requests every route once, `ROUTE_CHECK_CONCURRENCY` at a time; `failure` is the first route in plan order that did not answer 200 with its marker. */
export async function routeCheck(
  routes: readonly Pick<PlannedRoute, "path" | "marker">[],
  get: (path: string) => Promise<Answer>,
): Promise<RouteCheck> {
  const failures: (string | undefined)[] = new Array(routes.length)
  let next = 0
  const worker = async () => {
    for (let i = next++; i < routes.length; i = next++) {
      const { path, marker } = routes[i]!
      let status = "no answer"
      try {
        const answer = await get(path)
        status = String(answer.status)
        if (answer.status === 200 && (await answer.text()).includes(marker)) continue
      } catch (error) {
        status = `no answer (${error instanceof Error ? error.message : String(error)})`
      }
      failures[i] = `GET ${path} answered ${status}, not 200 with "${marker}"`
    }
  }
  await Promise.all(Array.from({ length: Math.min(ROUTE_CHECK_CONCURRENCY, routes.length) }, worker))
  const failure = failures.find((message) => message !== undefined)
  const answered = routes.length - failures.filter((message) => message !== undefined).length
  const total = routes.length
  const line =
    failure ??
    `routes: ${total.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} answered 200 with their marker`
  return { total, answered, ...(failure ? { failure } : {}), line }
}

/** Only a correctness failure fails the run; a slow number never does. */
export const exitCode = (checks: readonly { failure?: string }[]): 0 | 1 =>
  checks.some((check) => check.failure) ? 1 : 0

/** `.output`'s files that describe a build and so differ between two builds of one tree. */
const MEASUREMENTS = new Set(["report.json", "trace.json"])

function differences(first: ReadonlyMap<string, string>, second: ReadonlyMap<string, string>) {
  const paths = [...new Set([...first.keys(), ...second.keys()])].sort()
  const differ = paths.filter((path) => !MEASUREMENTS.has(path) && first.get(path) !== second.get(path))
  const named = differ.slice(0, 2)
  const more = differ.length - named.length
  return {
    total: paths.length.toLocaleString("en-US"),
    count: differ.length.toLocaleString("en-US"),
    named: [...named, ...(more ? [`… ${more.toLocaleString("en-US")} more`] : [])].join(", "),
  }
}

/** Compares the SHA-256 of each `.output` file of two builds of one plan in two directories; any other difference is a correctness failure. */
export function outputComparison(
  first: ReadonlyMap<string, string>,
  second: ReadonlyMap<string, string>,
): { line: string; failure?: string } {
  const { total, count, named } = differences(first, second)
  if (count === "0")
    return { line: `same output in another directory: ${total} files, identical except report.json and trace.json` }
  const line = `same output in another directory: ${count} of ${total} files differ (${named})`
  return { line, failure: line }
}

/** Compares an edit build's `.output`, built with the content memo, with a `--force` build of the same edited tree. */
export function memoComparison(
  withMemo: ReadonlyMap<string, string>,
  forced: ReadonlyMap<string, string>,
): { line: string; failure?: string } {
  const { total, count, named } = differences(withMemo, forced)
  if (count === "0") return { line: `memo output: identical to a --force build (${total} files)` }
  const line = `memo output: ${count} of ${total} files differ from a --force build (${named})`
  return { line, failure: line }
}
