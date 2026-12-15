import { expect, test } from "bun:test"
import { mergeTimings } from "./refresh-timings.ts"

test("measured times replace recorded ones, and a file that is gone loses its entry", () => {
  const merged = mergeTimings(
    { version: 1, files: { "a.test.ts": 900, "b.test.ts": 500, "gone.test.ts": 100 } },
    [
      { version: 1, files: { "a.test.ts": 200 } },
      { version: 1, files: { "c.test.ts": 300 } },
    ],
    (file) => file !== "gone.test.ts",
  )
  expect(Object.entries(merged.files)).toEqual([
    ["b.test.ts", 500],
    ["c.test.ts", 300],
    ["a.test.ts", 200],
  ])
})

test("with two shards the measured time of each file is taken, whichever shard ran it", () => {
  const merged = mergeTimings(
    { version: 1, files: { "a.test.ts": 900, "b.test.ts": 500 } },
    [
      { version: 1, files: { "a.test.ts": 200, "b.test.ts": 500 } },
      { version: 1, files: { "a.test.ts": 900, "b.test.ts": 600 } },
    ],
    () => true,
  )
  expect(merged.files).toEqual({ "b.test.ts": 600, "a.test.ts": 200 })
})

test("the old time a shard's file holds for the file of another shard does not replace the measured one", () => {
  const merged = mergeTimings(
    { version: 1, files: { "a.test.ts": 900, "b.test.ts": 500, "c.test.ts": 400 } },
    [
      { version: 1, files: { "a.test.ts": 200, "b.test.ts": 500, "c.test.ts": 400 } },
      { version: 1, files: { "a.test.ts": 900, "b.test.ts": 600, "c.test.ts": 400 } },
      { version: 1, files: { "a.test.ts": 900, "b.test.ts": 500, "c.test.ts": 100 } },
    ],
    () => true,
  )
  expect(merged.files).toEqual({ "b.test.ts": 600, "a.test.ts": 200, "c.test.ts": 100 })
})
