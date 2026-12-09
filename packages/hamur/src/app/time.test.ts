import { afterEach, expect, jest, setSystemTime, test } from "bun:test"
import type { AppContext } from "./app.ts"
import { createState } from "./state.ts"
import { relativeText, timeAttributes, timeInstant, timeView, watchTime } from "./time.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

afterEach(() => {
  jest.useRealTimers()
  setSystemTime()
})

const at = Date.UTC(2026, 10, 15, 3, 30, 0)

function app(options: { language?: string; state?: Record<string, unknown>; i18n?: object } = {}): AppContext {
  const headers = options.language ? { "accept-language": options.language } : undefined
  const event = { request: new Request("http://localhost/", { headers }) }
  return {
    state: createState(options.state),
    event,
    ...(options.i18n ? { i18n: options.i18n } : {}),
  } as unknown as AppContext
}

const i18n = {
  timeZone: "Asia/Tokyo",
  localeOf: (path: string) => ({ language: path.startsWith("/fr") ? "fr-FR" : "en-US" }),
}

test("the locale is the prop, then the i18n locale, then the first Accept-Language tag, then en", () => {
  expect(timeView(app({ language: "fr-CH, en;q=0.8" }), "/", { datetime: at, locale: "de-DE" }).locale).toBe("de-DE")
  expect(timeView(app({ language: "de", i18n }), "/fr/a", { datetime: at }).locale).toBe("fr-FR")
  expect(timeView(app({ language: "tr-TR, en;q=0.8" }), "/", { datetime: at }).locale).toBe("tr-TR")
  expect(timeView(app({ language: "*, ;q=1, xx_bad, fr;q=0, es" }), "/", { datetime: at }).locale).toBe("es")
  expect(timeView(app(), "/", { datetime: at }).locale).toBe("en")
})

test("the time zone is the prop, then i18n.timeZone, then UTC", () => {
  expect(timeView(app({ i18n }), "/", { datetime: at, timeZone: "Europe/Paris" }).timeZone).toBe("Europe/Paris")
  expect(timeView(app({ i18n }), "/", { datetime: at }).timeZone).toBe("Asia/Tokyo")
  expect(timeView(app(), "/", { datetime: at }).timeZone).toBe("UTC")
})

test("absolute text uses the resolved zone and the format keys, never the process zone", () => {
  const view = timeView(app(), "/", {
    datetime: at,
    locale: "en-US",
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
  })
  expect(view.iso).toBe("2026-11-15T03:30:00.000Z")
  expect(view.text).toBe("22:30")
  expect(view.interval).toBeUndefined()
  expect(timeView(app(), "/", { datetime: at, locale: "en-US" }).text).toBe("11/15/2026")
  expect(timeView(app(), "/", { datetime: at.valueOf(), locale: "en-US", timeZone: "Pacific/Auckland" }).text).toBe(
    "11/15/2026",
  )
  expect(
    timeView(app(), "/", { datetime: new Date(at).toISOString(), locale: "en-US", timeZone: "America/Los_Angeles" })
      .text,
  ).toBe("11/14/2026")
})

test("relative text picks the unit from the distance and takes its clock from the state, then from now", () => {
  const input = { datetime: at, locale: "en", relative: true } as const
  expect(timeView(app(), "/", input, at + 5000).text).toBe("5 seconds ago")
  expect(timeView(app(), "/", input, at + 90_000).text).toBe("1 minute ago")
  expect(timeView(app(), "/", input, at + 3 * 3_600_000).text).toBe("3 hours ago")
  expect(timeView(app(), "/", input, at - 2 * 86_400_000).text).toBe("in 2 days")
  expect(timeView(app(), "/", input, at + 400 * 86_400_000).text).toBe("last year")
  expect(timeView(app(), "/", input, at + 400).text).toBe("now")
  expect(timeView(app({ state: { $time: { locale: "en", now: at + 120_000 } } }), "/", input).text).toBe(
    "2 minutes ago",
  )
  expect(timeView(app(), "/", { ...input, locale: "fr" }, at + 3 * 86_400_000).text).toBe("il y a 3 jours")
})

test("relativeInterval defaults to 60000 and must be positive", () => {
  expect(timeView(app(), "/", { datetime: at, relative: true }).interval).toBe(60_000)
  expect(timeView(app(), "/", { datetime: at, relative: true, relativeInterval: 1000 }).interval).toBe(1000)
  expect(() => timeView(app(), "/", { datetime: at, relative: true, relativeInterval: 0 })).toThrow(
    diagnostic("HAMUR_E3072", "Time: relativeInterval 0 must be a positive number of milliseconds"),
  )
})

test("an invalid datetime throws a TypeError naming it", () => {
  expect(() => timeInstant("not a date")).toThrow(
    diagnostic("HAMUR_E3071", 'Time: datetime "not a date" is not a valid date'),
  )
  expect(() => timeInstant(Number.NaN)).toThrow(diagnostic("HAMUR_E3071", "Time: datetime NaN is not a valid date"))
  expect(() => timeView(app(), "/", { datetime: new Date("x") })).toThrow(
    expect.objectContaining({ code: "HAMUR_E3071" }),
  )
})

test("the server's locale and time of render are kept in the state, so a client starts from them", () => {
  const server = app({ language: "tr" })
  timeView(server, "/", { datetime: at, relative: true })
  const dumped = server.state.dump().$time as { locale: string; now: number }
  expect(dumped.locale).toBe("tr")
  const client = { state: createState({ $time: dumped }) } as unknown as AppContext
  expect(timeView(client, "/", { datetime: at, relative: true }).text).toBe(
    timeView(server, "/", { datetime: at, relative: true }).text,
  )
})

test("timeAttributes leaves out the Time props and the format keys", () => {
  expect(
    timeAttributes({
      datetime: at,
      locale: "en",
      timeZone: "UTC",
      relative: true,
      relativeInterval: 5,
      hour: "numeric",
      class: "a",
      id: "b",
    }),
  ).toEqual({ class: "a", id: "b" })
})

test("relativeText with numeric auto", () => {
  expect(relativeText(new Date(at + 86_400_000), at, "en")).toBe("tomorrow")
})

test("watchTime ticks every interval with the current time until it is stopped, and a relative text changes with it", () => {
  jest.useFakeTimers()
  setSystemTime(at)
  const shown = app({ state: { $time: { locale: "en", now: at } } })
  const input = { datetime: at, locale: "en", relative: true, relativeInterval: 60_000 } as const
  let now: number | undefined
  const texts: string[] = [timeView(shown, "/", input, now).text]
  const stop = watchTime(input.relativeInterval, (next) => {
    now = next
    texts.push(timeView(shown, "/", input, now).text)
  })
  jest.advanceTimersByTime(60_000)
  jest.advanceTimersByTime(60_000)
  stop()
  jest.advanceTimersByTime(120_000)
  expect(texts).toEqual(["now", "1 minute ago", "2 minutes ago"])
})
