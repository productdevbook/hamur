/** The zone of a site that chose none. */
export const DEFAULT_TIME_ZONE = "UTC"

const DAY = 86_400_000
const WALL = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/

/** Whether `value` names a time zone of the IANA database; an offset such as `+03:00`, which knows no daylight saving, does not. */
export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || !/^[A-Za-z]/.test(value)) return false
  try {
    return Boolean(new Intl.DateTimeFormat("en-US", { timeZone: value }))
  } catch {
    return false
  }
}

/** What the clocks of `zone` show at `at`, as the milliseconds of that text read in UTC. */
function clockOf(at: number, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    calendar: "gregory",
    numberingSystem: "latn",
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(at))
  const of = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)!.value)
  return Date.UTC(of("year"), of("month") - 1, of("day"), of("hour"), of("minute"), of("second"))
}

const offsetAt = (at: number, zone: string) => clockOf(at, zone) - Math.floor(at / 1000) * 1000

/** A moment as a `datetime-local` input holds it, `2026-03-29T14:30`, in `zone`. */
export const wallTime = (at: Date, zone: string): string =>
  new Date(clockOf(at.getTime(), zone)).toISOString().slice(0, 16)

/**
 * The moments at which the clocks of `zone` show `wall`, the earlier one first: none for a time they skip when they go forward, two for
 * one they show twice when they go back, and none for a text that is no date and time.
 */
export function momentsAt(wall: string, zone: string): Date[] {
  const shown = WALL.test(wall) ? Date.parse(`${wall}:00Z`) : Number.NaN
  if (Number.isNaN(shown)) return []
  const offsets = new Set([shown - DAY, shown + DAY].map((at) => offsetAt(at, zone)))
  return [...offsets]
    .map((offset) => shown - offset)
    .filter((at) => clockOf(at, zone) === shown)
    .toSorted((one, two) => one - two)
    .map((at) => new Date(at))
}

/** The offset of `zone` at `at`, such as `UTC+03:00`. */
export function offsetText(at: Date, zone: string): string {
  const minutes = Math.round(offsetAt(at.getTime(), zone) / 60_000)
  const two = (value: number) => String(value).padStart(2, "0")
  const size = Math.abs(minutes)
  return `UTC${minutes < 0 ? "-" : "+"}${two(Math.floor(size / 60))}:${two(size % 60)}`
}

/** A moment as the admin and its mails show it: `2026-03-29 14:30 Europe/Istanbul`, with the offset for a time the clocks show twice. */
export function zonedText(at: string | Date, zone: string): string {
  const moment = new Date(at)
  const wall = wallTime(moment, zone)
  const offset = momentsAt(wall, zone).length > 1 ? ` (${offsetText(moment, zone)})` : ""
  return `${wall.replace("T", " ")} ${zone}${offset}`
}
