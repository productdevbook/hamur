import type { AppContext } from "./app.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3071 } from "../shared/diagnostics/client/HAMUR_E3071.ts"
import { HAMUR_E3072 } from "../shared/diagnostics/client/HAMUR_E3072.ts"

/** The props of `Time` in every adapter: the `Intl.DateTimeFormatOptions` keys plus these. */
export interface TimeInput extends Intl.DateTimeFormatOptions {
  datetime: Date | number | string
  locale?: string
  timeZone?: string
  relative?: boolean
  /** Milliseconds between two refreshes of a `relative` text; 60000 when absent. */
  relativeInterval?: number
}

export interface TimeView {
  /** The `datetime` attribute. */
  iso: string
  /** The `data-locale` attribute. */
  locale: string
  /** The `data-time-zone` attribute. */
  timeZone: string
  text: string
  /** Milliseconds between refreshes of a `relative` text, `undefined` for an absolute one. */
  interval: number | undefined
}

interface TimeContext {
  locale: string
  now: number
}

interface I18nLike {
  localeOf(path: string): { language: string }
  timeZone?: string
}

const STATE_KEY = "$time"
const DEFAULT_INTERVAL = 60_000

const FORMAT_NAMES = [
  "calendar",
  "dayPeriod",
  "numberingSystem",
  "dateStyle",
  "timeStyle",
  "hourCycle",
  "hour12",
  "localeMatcher",
  "formatMatcher",
  "weekday",
  "era",
  "year",
  "month",
  "day",
  "hour",
  "minute",
  "second",
  "fractionalSecondDigits",
  "timeZoneName",
] as const satisfies readonly (keyof TimeInput)[]
const FORMAT_KEYS = new Set<string>(FORMAT_NAMES)
const OWN_KEYS = new Set(["datetime", "locale", "timeZone", "relative", "relativeInterval"])

/** Every prop of `Time` that is not an attribute of the `<time>` element, for libraries that declare their props. */
export const TIME_PROPS = [
  "datetime",
  "locale",
  "timeZone",
  "relative",
  "relativeInterval",
  ...FORMAT_NAMES,
] as const satisfies readonly (keyof TimeInput)[]

const UNITS: ReadonlyArray<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
  ["second", 1],
]

function acceptedLocale(header: string | undefined): string | undefined {
  for (const part of (header ?? "").split(",")) {
    const [tag = "", ...parameters] = part.trim().split(";")
    if (!tag || tag === "*" || parameters.some((parameter) => /^\s*q\s*=\s*0(\.0*)?\s*$/.test(parameter))) continue
    try {
      return Intl.getCanonicalLocales(tag)[0]
    } catch {
      continue
    }
  }
  return undefined
}

/** The locale of the request's first `Accept-Language` tag and the time of its render, both in `payload.state` so the client starts from the server's text. */
function contextOf(app: AppContext): TimeContext {
  return app.state.use<TimeContext>(STATE_KEY, () => ({
    locale: acceptedLocale(app.event?.request.headers.get("accept-language") ?? undefined) ?? "en",
    now: Date.now(),
  }))
}

export function timeInstant(datetime: Date | number | string): Date {
  const date = datetime instanceof Date ? new Date(datetime.getTime()) : new Date(datetime)
  if (Number.isNaN(date.getTime()))
    throw new DiagnosticError(HAMUR_E3071, {
      value: typeof datetime === "string" ? JSON.stringify(datetime) : String(datetime),
    })
  return date
}

export function relativeText(date: Date, now: number, locale: string): string {
  const seconds = (date.getTime() - now) / 1000
  const [unit, size] = UNITS.find(([, size]) => Math.abs(seconds) >= size) ?? UNITS[UNITS.length - 1]!
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(Math.trunc(seconds / size) || 0, unit)
}

/**
 * `Time`. `path` is the route path the i18n locale comes from. `now` is the clock of a `relative` text: the server's
 * render time (kept in `payload.state`) until an adapter's timer passes a newer one.
 */
export function timeView(app: AppContext, path: string, props: TimeInput, now?: number): TimeView {
  const date = timeInstant(props.datetime)
  const i18n = (app as { i18n?: I18nLike }).i18n
  const context = contextOf(app)
  const locale = props.locale ?? (i18n ? i18n.localeOf(path).language : context.locale)
  const timeZone = props.timeZone ?? i18n?.timeZone ?? "UTC"
  const interval = props.relative ? (props.relativeInterval ?? DEFAULT_INTERVAL) : undefined
  if (interval !== undefined && !(interval > 0 && Number.isFinite(interval)))
    throw new DiagnosticError(HAMUR_E3072, { value: String(interval) })
  const options = Object.fromEntries(Object.entries(props).filter(([name]) => FORMAT_KEYS.has(name)))
  const text = props.relative
    ? relativeText(date, now ?? context.now, locale)
    : new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(date)
  return { iso: date.toISOString(), locale, timeZone, text, interval }
}

/** The props of a `Time` that are not its own: the attributes of the `<time>` element. */
export function timeAttributes<T extends object>(props: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(props).filter(([name]) => !OWN_KEYS.has(name) && !FORMAT_KEYS.has(name)))
}

/** Calls `update` with the current time every `interval` ms until the returned function stops it; adapters start it after mount and stop it on unmount. */
export function watchTime(interval: number, update: (now: number) => void): () => void {
  const timer = setInterval(() => update(Date.now()), interval)
  return () => clearInterval(timer)
}
