import { expect, test } from "bun:test"
import { sourceDateEpoch } from "./source-date.ts"

test("a whole number of seconds is read, unset and empty are no value", () => {
  expect(sourceDateEpoch({ SOURCE_DATE_EPOCH: "86400" })).toBe(86400)
  expect(sourceDateEpoch({ SOURCE_DATE_EPOCH: "0" })).toBe(0)
  expect(sourceDateEpoch({})).toBeUndefined()
  expect(sourceDateEpoch({ SOURCE_DATE_EPOCH: "" })).toBeUndefined()
})

test("anything else fails with the value it got", () => {
  expect(sourceDateEpoch({ SOURCE_DATE_EPOCH: "8640000000000" })).toBe(8_640_000_000_000)
  for (const value of ["1.5", "-1", " 1", "abc", "8640000000001", "9999999999999999999"])
    expect(() => sourceDateEpoch({ SOURCE_DATE_EPOCH: value })).toThrow(
      `HAMUR_E1385 SOURCE_DATE_EPOCH must be a whole number of seconds since 1970, at most 8640000000000 (got ${JSON.stringify(value)})`,
    )
})
