import { expect, test } from "bun:test"
import { toRecord } from "../shared/entries.ts"
import { readQuery } from "../shared/query.ts"
import { queryRecord } from "./bun-query.ts"

test("route queries give fresh own properties with either reader", () => {
  expect(queryRecord).toBeFunction()
  for (const search of [
    "",
    "?",
    "??k=v",
    "?&&flag&=a&b=c=d&flag=&=b&flag&&",
    "0=x&2=y&1=z",
    "__proto__=a&constructor=b&__proto__=c&toString",
    "q=a+b&%71=%2B&bad=%FF%&%00=☃",
    "a=1&".repeat(256),
    "a=1&".repeat(256) + "a",
  ]) {
    const expected = toRecord(new URLSearchParams(search))
    for (const read of [undefined, queryRecord]) {
      const actual = readQuery(search, read)
      expect(Object.getPrototypeOf(actual)).toBe(Object.prototype)
      expect(Reflect.ownKeys(actual)).toEqual(Reflect.ownKeys(expected))
      expect(Object.getOwnPropertyDescriptors(actual)).toEqual(Object.getOwnPropertyDescriptors(expected))
      if (Array.isArray(actual.a)) actual.a.push("changed")
      actual.q = "changed"
      expect(readQuery(search, read)).toEqual(expected)
    }
  }
})
