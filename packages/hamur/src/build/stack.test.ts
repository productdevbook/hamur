import { afterEach, expect, test } from "bun:test"
import { mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { mapStack } from "./stack.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

test("a frame of a virtual module reads by its id and a frame of an app file by its path from the root", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "hamur-stack-")))
  dirs.push(root)
  const server = join(root, ".output/server")
  const built = join(server, "index.mjs")
  await Bun.write(
    `${built}.map`,
    JSON.stringify({
      version: 3,
      sources: ["hamur-virtual:#hamur/routes", "../../app/pages/index.ts"],
      names: [],
      mappings: "AAAA;ACAA",
    }),
  )
  expect(await mapStack(`Error: boom\n    at load (${built}:1:1)\n    at ${built}:2:1`, server, root)).toBe(
    "Error: boom\n    at load (hamur-virtual:#hamur/routes:1:1)\n    at app/pages/index.ts:1:1",
  )
})
