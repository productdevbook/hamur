import { expect, test } from "bun:test"
import { nextRun, parseCron, startSchedules, type ScheduledTask, type SchedulerClock } from "./cron.ts"

const EXPRESSIONS = [
  "*/15 * * * *",
  "@daily",
  "0 0 1 * MON",
  "0 9 * * 1",
  "0 9 * * mon-fri",
  "30 2 * * 7",
  "0 0 29 2 *",
  "0 0 31 * *",
  "0 12 1,15 * *",
  "5-10/2 * * * *",
  "0 */6 * * *",
  "0 0 * JAN,jul *",
  "0 0 13 * FRI",
  "@hourly",
  "@weekly",
  "@monthly",
  "@yearly",
  "0 0 */2 * 1",
  "15 10 * * 5-7",
  "0 22 * * sat,SUN",
]

const FROMS = [Date.UTC(2027, 1, 27, 23, 59, 30), Date.UTC(2027, 11, 31, 23, 58), Date.UTC(2028, 1, 28, 12, 0)]

const iso = (time: number) => new Date(time).toISOString()

function three(next: (from: number) => number, from: number): string[] {
  const times: string[] = []
  for (let i = 0; i < 3; i++) times.push(iso((from = next(from))))
  return times
}

test("20 expressions agree with Bun.cron.parse in UTC on the next three times, across month ends, a year end and a leap day", () => {
  expect(EXPRESSIONS.length).toBe(20)
  for (const expr of EXPRESSIONS) {
    for (const from of FROMS) {
      const bun = three((at) => Bun.cron.parse(expr, at, { tz: "UTC" })!.getTime(), from)
      expect({ expr, from: iso(from), times: three((at) => nextRun(expr, at), from) }).toEqual({
        expr,
        from: iso(from),
        times: bun,
      })
      expect(three((at) => Bun.cron.parse(parseCron(expr).posix, at, { tz: "UTC" })!.getTime(), from)).toEqual(bun)
    }
  }
})

test("with both day fields restricted a day matches when either does (POSIX OR); with one of them * both must", () => {
  const from = Date.UTC(2026, 0, 1)
  expect(three((at) => nextRun("0 0 13 * FRI", at), from)).toEqual([
    "2026-01-02T00:00:00.000Z",
    "2026-01-09T00:00:00.000Z",
    "2026-01-13T00:00:00.000Z",
  ])
  expect(three((at) => nextRun("0 0 * * FRI", at), from)).toEqual([
    "2026-01-02T00:00:00.000Z",
    "2026-01-09T00:00:00.000Z",
    "2026-01-16T00:00:00.000Z",
  ])
  expect(three((at) => nextRun("0 0 13 * *", at), from)).toEqual([
    "2026-01-13T00:00:00.000Z",
    "2026-02-13T00:00:00.000Z",
    "2026-03-13T00:00:00.000Z",
  ])
})

test("0 9 * * 1 is Monday 09:00 UTC on Bun.cron and the node scheduler; the POSIX form (Bun.cron, node, Vercel, Netlify) keeps 1 and the Cloudflare form says MON", () => {
  const from = Date.UTC(2026, 10, 4)
  const bun = Bun.cron.parse("0 9 * * 1", from, { tz: "UTC" })!
  const node = new Date(nextRun("0 9 * * 1", from))
  for (const date of [bun, node])
    expect([date.getUTCDay(), date.getUTCHours(), date.getUTCMinutes()]).toEqual([1, 9, 0])
  expect(parseCron("0 9 * * 1")).toMatchObject({ posix: "0 9 * * 1", cloudflare: "0 9 * * MON" })
  expect(new Date(nextRun(parseCron("0 9 * * MON").posix, from)).getUTCDay()).toBe(1)
})

test("the build writes each expression once per platform: nickname expanded, month names to numbers, 7 to 0, weekday names for Cloudflare", () => {
  const forms = (expr: string) => {
    const { posix, cloudflare } = parseCron(expr)
    return [posix, cloudflare]
  }
  expect(forms("@weekly")).toEqual(["0 0 * * 0", "0 0 * * SUN"])
  expect(forms("@daily")).toEqual(["0 0 * * *", "0 0 * * *"])
  expect(forms("@YEARLY")).toEqual(["0 0 1 1 *", "0 0 1 1 *"])
  expect(forms("0 0 * * 7")).toEqual(["0 0 * * 0", "0 0 * * SUN"])
  expect(forms("0  0 * jan-Mar mon-fri")).toEqual(["0 0 * 1-3 1-5", "0 0 * 1-3 MON-FRI"])
  expect(forms("0 0 * * 5-7")).toEqual(["0 0 * * 0,5,6", "0 0 * * SUN,FRI,SAT"])
  expect(forms("0 0 * * */2")).toEqual(["0 0 * * */2", "0 0 * * SUN,TUE,THU,SAT"])
  expect(forms("*/15 * 1,15 * 1-5/2")).toEqual(["*/15 * 1,15 * 1-5/2", "*/15 * 1,15 * MON,WED,FRI"])
  expect(forms("0 0 */2 * 1")).toEqual([
    "0 0 1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31 * 1",
    "0 0 1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31 * MON",
  ])
  expect(forms("0 0 1 * */2")).toEqual(["0 0 1 * 0,2,4,6", "0 0 1 * SUN,TUE,THU,SAT"])
  expect(forms("0 0 */10 * *")).toEqual(["0 0 */10 * *", "0 0 */10 * *"])
})

test("with both day fields restricted, a field starting with * is written out, so a Vixie-style scheduler (AND for a * field) reads Bun's OR", () => {
  const from = Date.UTC(2026, 0, 1)
  for (const expr of ["0 0 */2 * 1", "0 0 1 * */2", "0 0 */3 * */2"]) {
    const bun = three((at) => Bun.cron.parse(expr, at, { tz: "UTC" })!.getTime(), from)
    const { posix } = parseCron(expr)
    expect(posix.split(" ").slice(2, 5).join(" ")).not.toContain("*/")
    expect(three((at) => Bun.cron.parse(posix, at, { tz: "UTC" })!.getTime(), from)).toEqual(bun)
  }
})

test("an expression Hamur refuses names it and the reason; full day names, six fields and an impossible date are refused", () => {
  const cases: Array<[string, string]> = [
    ["*/61 * * * *", '"*/61 * * * *" is not a cron expression: minute 61 is out of range (0-59)'],
    ["0 24 * * *", '"0 24 * * *" is not a cron expression: hour 24 is out of range (0-23)'],
    ["0 0 0 * *", '"0 0 0 * *" is not a cron expression: day 0 is out of range (1-31)'],
    ["0 0 * 13 *", '"0 0 * 13 *" is not a cron expression: month 13 is out of range (1-12)'],
    ["0 0 * * 8", '"0 0 * * 8" is not a cron expression: weekday 8 is out of range (0-7)'],
    [
      "0 9 * * Monday",
      '"0 9 * * Monday" is not a cron expression: weekday "Monday" is not a number or a name (SUN-SAT)',
    ],
    [
      "0 0 * January *",
      '"0 0 * January *" is not a cron expression: month "January" is not a number or a name (JAN-DEC)',
    ],
    ["x * * * *", '"x * * * *" is not a cron expression: minute "x" is not a number'],
    ["5-3 * * * *", '"5-3 * * * *" is not a cron expression: minute range 5-3 runs backwards'],
    ["0 0 * * MON-SUN", '"0 0 * * MON-SUN" is not a cron expression: weekday range MON-SUN runs backwards'],
    ["*/0 * * * *", '"*/0 * * * *" is not a cron expression: minute step 0 must be at least 1'],
    ["1/5 * * * *", '"1/5 * * * *" is not a cron expression: minute step "/5" follows * or a range, not "1"'],
    ["1,,2 * * * *", '"1,,2 * * * *" is not a cron expression: minute "" is not a number'],
    ["0 0 L * *", '"0 0 L * *" is not a cron expression: day "L" is not a number'],
    ["0 0 * * 1#2", '"0 0 * * 1#2" is not a cron expression: weekday "1#2" is not a number or a name (SUN-SAT)'],
    ["0 0 1", '"0 0 1" is not a cron expression: it has 3 fields; a schedule has 5 (minute hour day month weekday)'],
    [
      "@every 1m",
      '"@every 1m" is not a cron expression: @every 1m is not one of @yearly, @annually, @monthly, @weekly, @daily, @midnight, @hourly',
    ],
    ["0 */5 * * * *", '"0 */5 * * * *" has 6 fields; Hamur schedules use 5 (minute hour day month weekday)'],
    ["0 0 30 2 *", '"0 0 30 2 *" never runs'],
    ["0 0 31 4,6 *", '"0 0 31 4,6 *" never runs'],
  ]
  for (const [expr, message] of cases) expect(() => parseCron(expr)).toThrow(message)
  expect(Bun.cron.parse("0 0 30 2 *", Date.UTC(2026, 0, 1), { tz: "UTC" })).toBeNull()
})

interface FakeTimer {
  at: number
  fn: () => void
  unref: boolean
}

function fakeClock(start: number) {
  let now = start
  const timers = new Set<FakeTimer>()
  const clock: SchedulerClock = {
    now: () => now,
    setTimeout(fn, ms) {
      const timer: FakeTimer = { at: now + ms, fn, unref: false }
      timers.add(timer)
      return Object.assign(timer, { unref: () => void (timer.unref = true) })
    },
    clearTimeout: (timer) => void timers.delete(timer as FakeTimer),
  }
  const flush = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve()
  }
  return {
    clock,
    timers,
    set: (time: number) => void (now = time),
    async advance(ms: number) {
      const end = now + ms
      for (;;) {
        const due = [...timers].filter((timer) => timer.at <= end).sort((a, b) => a.at - b.at)[0]
        if (!due) break
        timers.delete(due)
        now = Math.max(now, due.at)
        due.fn()
        await flush()
      }
      now = end
      await flush()
    },
  }
}

const schedule = (cron: string, tasks = ["t"]): ScheduledTask => ({ cron, schedule: parseCron(cron).posix, tasks })
const at = (h: number, m: number, s = 0) => Date.UTC(2026, 10, 2, h, m, s)

test("the node scheduler runs each schedule at its times with the planned time, and its timers are unref'd", async () => {
  const fake = fakeClock(at(10, 7, 10))
  const runs: Array<[string, string]> = []
  const scheduler = startSchedules(
    [schedule("*/15 * * * *"), schedule("@hourly", ["a", "b"])],
    async ({ cron }, time) => void runs.push([cron, iso(time)]),
    fake.clock,
  )
  expect([...fake.timers].every((timer) => timer.unref)).toBe(true)
  await fake.advance(53 * 60_000)
  expect(runs.sort()).toEqual([
    ["*/15 * * * *", iso(at(10, 15))],
    ["*/15 * * * *", iso(at(10, 30))],
    ["*/15 * * * *", iso(at(10, 45))],
    ["*/15 * * * *", iso(at(11, 0))],
    ["@hourly", iso(at(11, 0))],
  ])
  scheduler.stop()
  expect(fake.timers.size).toBe(0)
})

test("a slow run is never overlapped and the times it covered are skipped; the next one is computed after it settles", async () => {
  const fake = fakeClock(at(10, 0, 30))
  const started: string[] = []
  let finish!: () => void
  startSchedules(
    [schedule("* * * * *")],
    (_, time) => (
      started.push(iso(time)),
      started.length === 1 ? new Promise<void>((resolve) => (finish = resolve)) : Promise.resolve()
    ),
    fake.clock,
  )
  await fake.advance(4 * 60_000)
  expect(started).toEqual([iso(at(10, 1))])
  expect(fake.timers.size).toBe(0)
  finish()
  await fake.advance(0)
  await fake.advance(60_000)
  expect(started).toEqual([iso(at(10, 1)), iso(at(10, 5))])
})

test("a run that settles in its own minute does not run again that minute", async () => {
  const fake = fakeClock(at(10, 0, 30))
  const started: string[] = []
  startSchedules([schedule("* * * * *")], async (_, time) => void started.push(iso(time)), fake.clock)
  await fake.advance(89_000)
  expect(started).toEqual([iso(at(10, 1))])
  expect([...fake.timers].map((timer) => iso(timer.at))).toEqual([iso(at(10, 2))])
})

test("a timer that fires early waits again for the wall-clock time instead of running", async () => {
  const fake = fakeClock(at(10, 0, 30))
  const started: number[] = []
  startSchedules([schedule("* * * * *")], async (_, time) => void started.push(time), fake.clock)
  const [timer] = [...fake.timers]
  fake.timers.delete(timer!)
  fake.set(at(10, 0, 59))
  timer!.fn()
  expect(started).toEqual([])
  expect([...fake.timers].map((next) => next.at)).toEqual([at(10, 1)])
})

test("a wait beyond 2^31-1 ms is chained, and the run comes at its time (Feb 29)", async () => {
  const fake = fakeClock(Date.UTC(2026, 2, 1))
  const started: string[] = []
  startSchedules([schedule("0 0 29 2 *")], async (_, time) => void started.push(iso(time)), fake.clock)
  const [first] = [...fake.timers]
  expect(first!.at - Date.UTC(2026, 2, 1)).toBe(2 ** 31 - 1)
  await fake.advance(Date.UTC(2028, 1, 29) - Date.UTC(2026, 2, 1))
  expect(started).toEqual(["2028-02-29T00:00:00.000Z"])
})

test("stop clears the timers; a run in progress finishes and nothing is scheduled after it", async () => {
  const fake = fakeClock(at(10, 0, 30))
  let finish!: () => void
  let done = false
  const scheduler = startSchedules(
    [schedule("* * * * *")],
    () => new Promise<void>((resolve) => (finish = resolve)).then(() => void (done = true)),
    fake.clock,
  )
  await fake.advance(60_000)
  scheduler.stop()
  finish()
  await fake.advance(10 * 60_000)
  expect(done).toBe(true)
  expect(fake.timers.size).toBe(0)
})

test("a timer that wakes a minute or more late (a suspend, a forward clock step) skips that time instead of running it late", async () => {
  const fake = fakeClock(at(10, 0, 30))
  const started: string[] = []
  startSchedules([schedule("*/15 * * * *")], async (_, time) => void started.push(iso(time)), fake.clock)
  const [timer] = [...fake.timers]
  fake.timers.delete(timer!)
  fake.set(at(12, 7))
  timer!.fn()
  await fake.advance(0)
  expect(started).toEqual([])
  expect([...fake.timers].map((next) => iso(next.at))).toEqual([iso(at(12, 15))])
  await fake.advance(8 * 60_000)
  expect(started).toEqual([iso(at(12, 15))])
})

test("a timer that wakes late within the minute still runs that time", async () => {
  const fake = fakeClock(at(10, 0, 30))
  const started: string[] = []
  startSchedules([schedule("* * * * *")], async (_, time) => void started.push(iso(time)), fake.clock)
  const [timer] = [...fake.timers]
  fake.timers.delete(timer!)
  fake.set(at(10, 1, 40))
  timer!.fn()
  await fake.advance(0)
  expect(started).toEqual([iso(at(10, 1))])
})
