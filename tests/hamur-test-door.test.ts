import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const TEMPLATE = join(import.meta.dir, "../packages/hamur/templates/html")
const TIMEOUT = 300_000

const GREET = [
  `import { defineHandler, getQuery } from "hamur/server";`,
  ``,
  `export const getGreet = defineHandler({`,
  `  route: "/api/greet",`,
  `  method: "GET",`,
  `  raw: true,`,
  `  handler: (_, { event }) => ({ hello: getQuery(event).name ?? "world" }),`,
  `});`,
  ``,
].join("\n")

const DOOR = `export { getGreet } from "./greet.ts";\n`

const TEST = [
  `import { callHandler, mockEvent } from "hamur/test";`,
  `import { expect, test } from "bun:test";`,
  `import { getGreet } from "../server/index.ts";`,
  ``,
  `test("a handler of the door answers through callHandler", async () => {`,
  `  const response = await callHandler(getGreet, mockEvent("/api/greet?name=Ada"));`,
  `  expect(response.status).toBe(200);`,
  `  expect(await response.json()).toEqual({ hello: "Ada" });`,
  `});`,
  ``,
].join("\n")

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

test(
  "callHandler answers a handler imported from the door under the test preload",
  async () => {
    const root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-test-door-")))
    roots.push(root)
    await cp(TEMPLATE, root, { recursive: true })
    await rm(join(root, "test"), { recursive: true, force: true })
    await rm(join(root, "server"), { recursive: true, force: true })
    await linkPackages(root)
    await mkdir(join(root, "server"), { recursive: true })
    await mkdir(join(root, "test"), { recursive: true })
    await writeFile(join(root, "package.json"), JSON.stringify({ name: "door-app", private: true, type: "module" }))
    await writeFile(join(root, "bunfig.toml"), `[test]\npreload = ["hamur/test/preload"]\n`)
    await writeFile(join(root, "server/greet.ts"), GREET)
    await writeFile(join(root, "server/index.ts"), DOOR)
    await writeFile(join(root, "test/handlers.test.ts"), TEST)
    const env: Record<string, string | undefined> = { ...process.env }
    for (const name of ["VITEST", "HAMUR_TEST_ROOT", "HAMUR_TEST_TARGET"]) delete env[name]
    const child = track(Bun.spawn([process.execPath, "test"], { cwd: root, env, stdout: "pipe", stderr: "pipe" }))
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect({ code, output: `${stdout}\n${stderr}` }).toMatchObject({ code: 0 })
  },
  TIMEOUT,
)
