import { afterEach, expect, spyOn, test } from "bun:test"
import { createFormatters, type FormattedTexts } from "./format.ts"

let spies: { mockRestore(): void }[] = []
afterEach(() => {
  for (const spy of spies) spy.mockRestore()
  spies = []
})

const construct = <K extends "NumberFormat" | "DateTimeFormat" | "PluralRules">(name: K) => {
  const Original = Intl[name] as new (...args: never[]) => unknown
  let count = 0
  const spy = spyOn(Intl, name).mockImplementation(function (this: unknown, ...args: never[]) {
    count++
    return new Original(...args)
  } as never)
  spies.push(spy)
  return () => count
}

test("two n() calls with equal options build one Intl.NumberFormat", () => {
  const built = construct("NumberFormat")
  const f = createFormatters("sv", "UTC")
  f.n(1, { style: "currency", currency: "SEK" })
  f.n(2, { style: "currency", currency: "SEK" })
  f.n(3, { style: "currency", currency: "SEK" })
  expect(built()).toBe(1)
})

test("257 distinct option sets clear the cache", () => {
  const f = createFormatters("nb", "UTC")
  const distinct = (i: number) => ({
    minimumIntegerDigits: (i % 21) + 1,
    maximumFractionDigits: Math.floor(i / 21) % 21,
  })
  const built = construct("NumberFormat")
  for (let i = 0; i < 257; i++) f.n(1, distinct(i))
  expect(built()).toBe(257)
  f.n(1, distinct(256))
  expect(built()).toBe(257)
  f.n(1, distinct(0))
  expect(built()).toBe(258)
})

test("d() uses the configured timeZone and a call's own timeZone wins", () => {
  const moment = new Date(Date.UTC(2026, 9, 28, 23, 30))
  const options = { dateStyle: "short", timeStyle: "short", hourCycle: "h23" } as const
  expect(createFormatters("en", "UTC").d(moment, options)).toBe("10/28/26, 23:30")
  expect(createFormatters("en", "Asia/Tokyo").d(moment, options)).toBe("10/29/26, 08:30")
  expect(createFormatters("en", "Asia/Tokyo").d(moment, { ...options, timeZone: "UTC" })).toBe("10/28/26, 23:30")
})

test("plural rules are cached per language and type", () => {
  const built = construct("PluralRules")
  const f = createFormatters("pl", "UTC")
  for (let i = 0; i < 5; i++) f.p(i, 0, { other: "x" }, false)
  f.p(1, 0, { other: "x" }, true)
  expect(built()).toBe(2)
})

test("non-numbers pass through as text", () => {
  const f = createFormatters("en", "UTC")
  expect(f.n("{n}")).toBe("{n}")
  expect(f.d("{d}")).toBe("{d}")
  expect(f.p("{n}", 0, { one: "1", other: (c) => `many ${c}` }, false)).toBe("many {n}")
})

test("write: true stores n, d and a plural category under <kind>|<language>|<options>, then String(value)", () => {
  const table: FormattedTexts = {}
  const f = createFormatters("en", "Pacific/Auckland", { read: () => table, write: true })
  const at = new Date(Date.UTC(2026, 0, 2, 23, 30))
  const date = f.d(at, { dateStyle: "medium" })
  const number = f.n(1234.5)
  const cases = { one: "one", other: (c: string) => `${c} items` }
  expect(f.p(2, 0, cases, false)).toBe("2 items")
  f.p(1, 0, { first: "x", one: "1st", other: "nth" }, true)
  expect(table).toEqual({
    [`d|en|${JSON.stringify({ timeZone: "Pacific/Auckland", dateStyle: "medium" })}`]: { [String(at.getTime())]: date },
    "n|en|{}": { "1234.5": number, "2": "2" },
    "p|en|cardinal": { "2": "other" },
    "p|en|ordinal": { "1": "one" },
  })
})

test("write: false over the server's table returns its texts without constructing Intl", () => {
  const at = Date.UTC(2026, 0, 2, 23, 30)
  const table: FormattedTexts = {
    [`d|ar-EG|${JSON.stringify({ timeZone: "UTC", dateStyle: "medium", timeStyle: "short" })}`]: {
      [String(at)]: "server date",
    },
    "n|ar-EG|{}": { "7": "server seven" },
    "p|ar-EG|cardinal": { "3": "many" },
  }
  const built = [construct("DateTimeFormat"), construct("NumberFormat"), construct("PluralRules")]
  const f = createFormatters("ar-EG", "UTC", { read: () => table, write: false })
  expect(f.d(new Date(at), { dateStyle: "medium", timeStyle: "short" })).toBe("server date")
  expect(f.n(7)).toBe("server seven")
  expect(f.p(3, 0, { few: "few", many: "many", other: "other" }, false)).toBe("many")
  expect(built.map((count) => count())).toEqual([0, 0, 0])
})

test("a miss calls Intl and stores nothing; no texts is today's behaviour; a string touches no table", () => {
  const table: FormattedTexts = {}
  const reader = createFormatters("en", "UTC", { read: () => table, write: false })
  expect(reader.n(1234.5)).toBe(createFormatters("en", "UTC").n(1234.5))
  expect(reader.d(0, { dateStyle: "medium" })).toBe("Jan 1, 1970")
  expect(table).toEqual({})
  const writer = createFormatters("en", "UTC", { read: () => table, write: true })
  expect([writer.n("{n}"), writer.d("{d}"), writer.p("{n}", 0, { other: "x" }, false)]).toEqual(["{n}", "{d}", "x"])
  expect(table).toEqual({})
  expect(() => writer.d(new Date(Number.NaN))).toThrow(RangeError)
  expect(table).toEqual({})
})
