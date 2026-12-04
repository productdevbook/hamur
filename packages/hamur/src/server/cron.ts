/** One `scheduledTasks` pair as the build hands it to a scheduler. */
export interface ScheduledTask {
  /** The expression as written in `scheduledTasks`; `ctx.cron`. */
  cron: string
  /** The form the preset's scheduler runs: POSIX on bun, node and netlify, Cloudflare's on cloudflare. */
  schedule: string
  tasks: string[]
}

/** An expression `parseCron` read: the times it matches, in UTC, and its form per platform. */
export interface ParsedCron {
  minute: ReadonlySet<number>
  hour: ReadonlySet<number>
  day: ReadonlySet<number>
  month: ReadonlySet<number>
  /** 0 – 6, Sunday 0. */
  weekday: ReadonlySet<number>
  /** False when the field is `*`; with both day fields restricted a time matches when either does (POSIX). */
  dayRestricted: boolean
  weekdayRestricted: boolean
  /** Minute, hour, day, month and weekday with numbers 0 – 6: `Bun.cron`, node, Vercel, Netlify. */
  posix: string
  /** Weekdays as names `SUN` – `SAT`: Cloudflare, which reads `1` as Sunday. */
  cloudflare: string
}

const NICKNAMES: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]

interface Field {
  name: string
  min: number
  max: number
  names?: string[]
}

const FIELDS: Field[] = [
  { name: "minute", min: 0, max: 59 },
  { name: "hour", min: 0, max: 23 },
  { name: "day", min: 1, max: 31 },
  { name: "month", min: 1, max: 12, names: MONTHS },
  { name: "weekday", min: 0, max: 7, names: WEEKDAYS },
]

/** Feb counts 29: a day that exists in a leap year runs. */
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

const MINUTE = 60_000

export class CronError extends Error {}

function value(field: Field, text: string, expr: string): number {
  if (/^\d+$/.test(text)) {
    const number = Number(text)
    if (number < field.min || number > field.max)
      throw invalid(expr, `${field.name} ${number} is out of range (${field.min}-${field.max})`)
    return number
  }
  const index = field.names?.indexOf(text.toUpperCase()) ?? -1
  if (index !== -1) return index + (field.names === MONTHS ? 1 : 0)
  throw invalid(
    expr,
    `${field.name} ${JSON.stringify(text)} is not a number${field.names ? ` or a name (${field.names[0]}-${field.names.at(-1)})` : ""}`,
  )
}

function invalid(expr: string, reason: string): CronError {
  return new CronError(`${JSON.stringify(expr)} is not a cron expression: ${reason}`)
}

function readField(field: Field, text: string, expr: string): Set<number> {
  const values = new Set<number>()
  for (const item of text.split(",")) {
    const [range, stepText, extra] = item.split("/")
    if (extra !== undefined) throw invalid(expr, `${field.name} ${JSON.stringify(item)} has more than one step`)
    let step = 1
    if (stepText !== undefined) {
      if (!/^\d+$/.test(stepText)) throw invalid(expr, `${field.name} step ${JSON.stringify(stepText)} is not a number`)
      step = Number(stepText)
      if (step === 0) throw invalid(expr, `${field.name} step 0 must be at least 1`)
      if (step > field.max) throw invalid(expr, `${field.name} ${step} is out of range (${field.min}-${field.max})`)
    }
    let from: number
    let to: number
    if (range === "*") {
      from = field.min
      to = field.max
    } else {
      const bounds = range!.split("-")
      if (bounds.length > 2) throw invalid(expr, `${field.name} ${JSON.stringify(range)} is not a range`)
      from = value(field, bounds[0]!, expr)
      to = bounds.length === 2 ? value(field, bounds[1]!, expr) : from
      if (to < from) throw invalid(expr, `${field.name} range ${range} runs backwards`)
      if (stepText !== undefined && bounds.length === 1)
        throw invalid(expr, `${field.name} step "/${stepText}" follows * or a range, not ${JSON.stringify(range)}`)
    }
    for (let n = from; n <= to; n += step) values.add(field.names === WEEKDAYS && n === 7 ? 0 : n)
  }
  return values
}

/** Sorted values as a list, runs of three or more as ranges: `1-5`, `MON-FRI`. */
function writeList(values: ReadonlySet<number>, write: (n: number) => string): string {
  const sorted = [...values].sort((a, b) => a - b)
  const parts: string[] = []
  for (let i = 0; i < sorted.length;) {
    let end = i
    while (end + 1 < sorted.length && sorted[end + 1] === sorted[end]! + 1) end++
    if (end - i >= 2) parts.push(`${write(sorted[i]!)}-${write(sorted[end]!)}`)
    else for (let k = i; k <= end; k++) parts.push(write(sorted[k]!))
    i = end + 1
  }
  return parts.join(",")
}

const parsed = new Map<string, ParsedCron>()

/**
 * Five fields (`minute hour day month weekday`) with `*`, numbers, ranges, steps, lists and the names `JAN`–`DEC`,
 * `SUN`–`SAT`, or a nickname; always UTC. Throws a `CronError` naming the expression.
 */
export function parseCron(expr: string): ParsedCron {
  const known = parsed.get(expr)
  if (known) return known
  const trimmed = expr.trim()
  let source = trimmed
  if (trimmed.startsWith("@")) {
    const expanded = NICKNAMES[trimmed.toLowerCase()]
    if (!expanded) throw invalid(expr, `${trimmed} is not one of ${Object.keys(NICKNAMES).join(", ")}`)
    source = expanded
  }
  const texts = source ? source.split(/\s+/) : []
  if (texts.length === 6)
    throw new CronError(`${JSON.stringify(expr)} has 6 fields; Hamur schedules use 5 (minute hour day month weekday)`)
  if (texts.length !== 5)
    throw invalid(
      expr,
      `it has ${texts.length} field${texts.length === 1 ? "" : "s"}; a schedule has 5 (minute hour day month weekday)`,
    )
  const [minute, hour, day, month, weekday] = FIELDS.map((field, index) => readField(field, texts[index]!, expr)) as [
    Set<number>,
    Set<number>,
    Set<number>,
    Set<number>,
    Set<number>,
  ]
  const dayRestricted = texts[2] !== "*"
  const weekdayRestricted = texts[4] !== "*"
  if (!weekdayRestricted && ![...month].some((m) => [...day].some((d) => d <= MONTH_DAYS[m - 1]!)))
    throw new CronError(`${JSON.stringify(expr)} never runs`)
  const monthText = texts[3]!.replace(/[a-z]+/gi, (name) => String(MONTHS.indexOf(name.toUpperCase()) + 1))
  const weekdayText = texts[4]!
  // Vixie-derived schedulers read a day field that starts with `*` as unrestricted (AND); with both restricted it is written out.
  const starred = dayRestricted && weekdayRestricted
  const posixWeekday =
    !weekdayRestricted ||
    (/^[\d,*/-]+$/.test(weekdayText) &&
      !/(^|[,-])0*7(?=$|[,/-])/.test(weekdayText) &&
      !(starred && weekdayText.includes("*")))
      ? weekdayText
      : writeList(weekday, String)
  const cloudflareWeekday = weekdayRestricted ? writeList(weekday, (n) => WEEKDAYS[n]!) : "*"
  const dayText = starred && texts[2]!.includes("*") ? writeList(day, String) : texts[2]!
  const head = `${texts[0]} ${texts[1]} ${dayText}`
  const result: ParsedCron = {
    minute,
    hour,
    day,
    month,
    weekday,
    dayRestricted,
    weekdayRestricted,
    posix: `${head} ${monthText} ${posixWeekday}`,
    cloudflare: `${head} ${monthText} ${cloudflareWeekday}`,
  }
  parsed.set(expr, result)
  return result
}

function dayMatches(cron: ParsedCron, date: Date): boolean {
  const day = cron.day.has(date.getUTCDate())
  const weekday = cron.weekday.has(date.getUTCDay())
  return cron.dayRestricted && cron.weekdayRestricted ? day || weekday : day && weekday
}

/** Whether the minute that holds `time` (ms, UTC) is one of the expression's. */
export function cronMatches(cron: ParsedCron, time: number): boolean {
  const date = new Date(time)
  return (
    cron.month.has(date.getUTCMonth() + 1) &&
    dayMatches(cron, date) &&
    cron.hour.has(date.getUTCHours()) &&
    cron.minute.has(date.getUTCMinutes())
  )
}

/** The first matching minute strictly after `from` (ms), in UTC. */
export function nextRun(expr: string | ParsedCron, from: number): number {
  const cron = typeof expr === "string" ? parseCron(expr) : expr
  let time = Math.floor(from / MINUTE) * MINUTE + MINUTE
  const limit = time + 30 * 366 * 24 * 60 * MINUTE
  while (time < limit) {
    const date = new Date(time)
    const y = date.getUTCFullYear()
    const m = date.getUTCMonth()
    const d = date.getUTCDate()
    const h = date.getUTCHours()
    if (!cron.month.has(m + 1)) time = Date.UTC(y, m + 1, 1)
    else if (!dayMatches(cron, date)) time = Date.UTC(y, m, d + 1)
    else if (!cron.hour.has(h)) time = Date.UTC(y, m, d, h + 1)
    else if (!cron.minute.has(date.getUTCMinutes())) time += MINUTE
    else return time
  }
  throw new CronError(`${JSON.stringify(typeof expr === "string" ? expr : expr.posix)} never runs`)
}

/** What the node scheduler reads the time from and waits with; tests pass a fake one. */
export interface SchedulerClock {
  now(): number
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
}

const systemClock: SchedulerClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
}

/** `setTimeout` takes at most 2³¹−1 ms; a longer wait is chained. */
const MAX_WAIT = 2 ** 31 - 1

/**
 * The node scheduler: one timer per schedule, aimed at the wall clock each time it is set, so it does not drift. The next
 * time is computed after the run settles, from the later of the planned time and the clock: a slow run is never stacked on itself
 * and a missed time is skipped, also one the process slept through. Timers are unref'd; `stop()` clears them, and a run in progress goes on.
 */
export function startSchedules(
  schedules: readonly ScheduledTask[],
  run: (schedule: ScheduledTask, scheduledTime: number) => Promise<unknown>,
  clock: SchedulerClock = systemClock,
): { stop(): void } {
  let stopped = false
  const timers = new Set<unknown>()
  const wait = (schedule: ScheduledTask, cron: ParsedCron, at: number) => {
    if (stopped) return
    const delay = at - clock.now()
    if (delay > 0) {
      const timer = clock.setTimeout(
        () => {
          timers.delete(timer)
          wait(schedule, cron, at)
        },
        Math.min(delay, MAX_WAIT),
      )
      ;(timer as { unref?: () => void } | undefined)?.unref?.()
      timers.add(timer)
      return
    }
    // A timer that wakes a minute or more late (a suspend, a forward clock step) skips the time instead of running it late.
    if (-delay >= MINUTE) return wait(schedule, cron, nextRun(cron, clock.now()))
    const again = () => wait(schedule, cron, nextRun(cron, Math.max(at, clock.now())))
    Promise.resolve()
      .then(() => run(schedule, at))
      .then(again, again)
  }
  for (const schedule of schedules) {
    const cron = parseCron(schedule.schedule)
    wait(schedule, cron, nextRun(cron, clock.now()))
  }
  return {
    stop() {
      stopped = true
      for (const timer of timers) clock.clearTimeout(timer)
      timers.clear()
    },
  }
}
