import { expect, test } from "bun:test"
import { join } from "node:path"

const ROOT = join(import.meta.dir, "..")

test("AGENTS.md names bun run check and no path of one machine", async () => {
  const text = await Bun.file(join(ROOT, "AGENTS.md")).text()
  expect(text).toContain("bun run check")
  expect(text).not.toContain("/home/")
})
