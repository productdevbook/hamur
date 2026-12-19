import { expect, test } from "bun:test"
import { isTimeZone, momentsAt, offsetText, wallTime, zonedText } from "./time-zone.ts"

const isos = (wall: string, zone: string) => momentsAt(wall, zone).map((moment) => moment.toISOString())

test("a time is one moment in a zone, and that moment shows the same time again, whatever the season", () => {
  for (const [wall, zone, iso] of [
    ["2026-01-15T09:30", "UTC", "2026-01-15T09:30:00.000Z"],
    ["2026-01-15T09:30", "Europe/Istanbul", "2026-01-15T06:30:00.000Z"],
    ["2026-01-15T09:30", "America/New_York", "2026-01-15T14:30:00.000Z"],
    ["2026-07-15T09:30", "America/New_York", "2026-07-15T13:30:00.000Z"],
    ["2026-07-15T00:15", "Asia/Kathmandu", "2026-07-14T18:30:00.000Z"],
    ["2026-12-31T23:59", "Pacific/Kiritimati", "2026-12-31T09:59:00.000Z"],
  ] as const) {
    expect([zone, isos(wall, zone)]).toEqual([zone, [iso]])
    expect(wallTime(new Date(iso), zone)).toBe(wall)
  }
})

test("a time the clocks skip is no moment, and the ones beside it are", () => {
  expect(isos("2026-03-29T02:30", "Europe/Berlin")).toEqual([])
  expect(isos("2026-03-29T02:00", "Europe/Berlin")).toEqual([])
  expect(isos("2026-03-29T01:59", "Europe/Berlin")).toEqual(["2026-03-29T00:59:00.000Z"])
  expect(isos("2026-03-29T03:00", "Europe/Berlin")).toEqual(["2026-03-29T01:00:00.000Z"])
})

test("a time the clocks show twice is two moments, the earlier first, told apart by the offset", () => {
  const twice = momentsAt("2026-10-25T02:30", "Europe/Berlin")
  expect(twice.map((moment) => moment.toISOString())).toEqual(["2026-10-25T00:30:00.000Z", "2026-10-25T01:30:00.000Z"])
  expect(twice.map((moment) => offsetText(moment, "Europe/Berlin"))).toEqual(["UTC+02:00", "UTC+01:00"])
  expect(twice.map((moment) => wallTime(moment, "Europe/Berlin"))).toEqual(["2026-10-25T02:30", "2026-10-25T02:30"])
  expect(isos("2026-10-25T03:00", "Europe/Berlin")).toEqual(["2026-10-25T02:00:00.000Z"])
  expect(isos("2026-04-05T01:45", "Australia/Lord_Howe")).toHaveLength(2)
})

test("a text that is no date and time is no moment", () => {
  for (const wall of ["", "2026-01-15", "2026-13-01T00:00", "2026-01-15T09:30Z", "tomorrow"])
    expect([wall, isos(wall, "UTC")]).toEqual([wall, []])
})

test("a zone is an IANA name, not an offset", () => {
  for (const zone of ["UTC", "Europe/Istanbul", "America/Argentina/Buenos_Aires"]) expect(isTimeZone(zone)).toBe(true)
  for (const zone of ["", "+03:00", "Mars/Base", 3, null, undefined]) expect(isTimeZone(zone)).toBe(false)
})

test("a time the clocks show twice is written with its offset, and the ones beside it are not", () => {
  expect(zonedText("2026-10-25T00:30:00Z", "Europe/Berlin")).toBe("2026-10-25 02:30 Europe/Berlin (UTC+02:00)")
  expect(zonedText("2026-10-25T01:30:00Z", "Europe/Berlin")).toBe("2026-10-25 02:30 Europe/Berlin (UTC+01:00)")
  expect(zonedText("2026-10-25T02:30:00Z", "Europe/Berlin")).toBe("2026-10-25 03:30 Europe/Berlin")
})

test("a moment is written with its zone, west of UTC too", () => {
  expect(zonedText("2026-01-15T14:30:00.000Z", "America/New_York")).toBe("2026-01-15 09:30 America/New_York")
  expect(offsetText(new Date("2026-01-15T14:30:00Z"), "America/St_Johns")).toBe("UTC-03:30")
})
