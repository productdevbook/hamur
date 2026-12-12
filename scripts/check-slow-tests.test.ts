import { expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { isSlowTest, slowTestProblems } from "./lib/slow-tests.ts"

const ROOT = join(import.meta.dir, "..")

test("no test file over 60 s in the recorded timings lacks .slow. in its name", async () => {
  const { files } = (await Bun.file(join(ROOT, "tests/timings/check.json")).json()) as { files: Record<string, number> }
  expect(slowTestProblems(files, (file) => existsSync(join(ROOT, file)))).toEqual([])
})

test("a file over 60 s without the suffix is named with the name it needs", () => {
  const times = {
    "tests/x.test.ts": 142_300,
    "tests/y.slow.test.ts": 90_000,
    "tests/z.test.ts": 59_000,
    "tests/gone.test.ts": 99_000,
  }
  expect(slowTestProblems(times, (file) => file !== "tests/gone.test.ts")).toEqual([
    "tests/x.test.ts took 142 s in tests/timings/check.json; rename it x.slow.test.ts",
  ])
})

test("isSlowTest reads the name only", () => {
  expect(isSlowTest("tests/a.slow.test.ts")).toBe(true)
  expect(isSlowTest("tests/a.test.ts")).toBe(false)
  expect(isSlowTest("tests/slow.test.ts")).toBe(false)
})
