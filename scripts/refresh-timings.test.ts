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
