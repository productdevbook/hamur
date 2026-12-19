import { afterAll, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { projectName } from "./output.ts"

const dirs: string[] = []
afterAll(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))))

test("the name of a deployment never changes, since a new one makes a second project and leaves the old one serving", async () => {
  const long = "a".repeat(62)
  for (const [name, expected] of [
    ["my-site", "my-site"],
    ["@acme/My_Shop", "my-shop"],
    ["example.com", "example-com"],
    ["_a..b--c_", "a-b--c"],
    ["x", "x"],
    [`${long}-b`, `${long}-`],
    [`${long}.com`, `${long}-`],
    ["...", "hamur-app"],
    [undefined, "hamur-app"],
  ] as const) {
    const rootDir = await mkdtemp(join(tmpdir(), "hamur-project-name-"))
    dirs.push(rootDir)
    await Bun.write(join(rootDir, "package.json"), JSON.stringify({ name }))
    expect(await projectName({ options: { rootDir } } as HamurContext), String(name)).toBe(expected)
  }
})
