import { expect, test } from "bun:test"
import { join } from "node:path"
import { createDefaults } from "../../packages/hamur/src/config/defaults.ts"

const page = await Bun.file(join(import.meta.dir, "content/02.93-experimental.md")).text()
const rows = page
  .split("\n")
  .filter((line) => line.startsWith("| `experimental."))
  .map((line) => line.split("|").map((cell) => cell.trim()))
const keys = Object.keys(createDefaults(false).experimental ?? {})

test("the experimental page has a row for every key of the experimental config", () => {
  expect(keys.length).toBeGreaterThan(0)
  const missing = keys.filter((key) => !rows.some((row) => row[1] === `\`experimental.${key}\``))
  expect(missing).toEqual([])
})

test("every row names a key that exists, and its status", () => {
  for (const row of rows) {
    const [, key, , status] = row
    expect(keys).toContain(key!.slice("`experimental.".length, -1))
    expect(status!.length).toBeGreaterThan(0)
  }
})
