import { expect, test } from "bun:test"
import { join } from "node:path"
import { SHARDS } from "./select-checks.ts"
import { filterTests, shardTests, testFiles } from "./shard-tests.ts"

const ROOT = join(import.meta.dir, "..")

test.each([
  ["check", SHARDS.length],
  ["browser", 3],
])("every test file is in exactly one shard of %s, also one without a time", async (name, shards) => {
  const files = [...(await testFiles(ROOT)), "tests/not-measured-yet.test.ts"]
  const { files: times } = await Bun.file(join(ROOT, `tests/timings/${name}.json`)).json()
  expect(times["tests/not-measured-yet.test.ts"]).toBeUndefined()
  expect(files).toContain("scripts/shard-tests.test.ts")
  for (const recorded of [times, {}])
    expect(shardTests(files, recorded, shards).flat().sort()).toEqual([...files].sort())
})

test("a part keeps the files that have it, a !part leaves them out", () => {
  const files = ["a/one.test.ts", "a/two.test.ts", "b/one.test.ts"]
  expect(filterTests(files, [])).toEqual(files)
  expect(filterTests(files, ["!a/"])).toEqual(["b/one.test.ts"])
  expect(filterTests(files, ["one", "!b/"])).toEqual(["a/one.test.ts"])
})

test("the slowest files are in different shards, and the shards take the same time", () => {
  const times = { "a/1": 90, "a/2": 80, "a/3": 70, "b/1": 30, "b/2": 20, "b/3": 10 }
  expect(shardTests(Object.keys(times), times, 3)).toEqual([
    ["a/1", "b/3"],
    ["a/2", "b/2"],
    ["a/3", "b/1"],
  ])
})

test("a file without a time counts as the median", () => {
  expect(shardTests(["a", "b", "c", "new"], { a: 100, b: 60, c: 10 }, 2)).toEqual([
    ["a", "c"],
    ["b", "new"],
  ])
})
