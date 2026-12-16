import { join } from "node:path"
import { afterEach, describe, expect, test } from "bun:test"
import { createApp, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
const stops: Array<() => Promise<void>> = []

afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "/api/boom": `export default () => { throw new Error("boom from the handler") }`,
}

/** The text a node server writes for one request to a handler that throws. */
async function stackOf(sourcemap: string, env: Record<string, string> = {}): Promise<string> {
  const app = await createApp(
    FILES,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node"${sourcemap ? `, build: { sourcemap: ${sourcemap} }` : ""} }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  const served = await serveOutput(app.root, "node", env)
  stops.push(served.stop)
  expect((await fetch(`${served.origin}/api/boom`)).status).toBe(500)
  for (let waited = 0; !served.output().includes("boom from the handler") && waited < 5000; waited += 25)
    await Bun.sleep(25)
  return served.output()
}

describe("a node server that wrote its source maps", () => {
  test('server: "linked" maps a logged stack to the file and line, with the key alone', async () => {
    const output = await stackOf(`{ server: "linked" }`)
    expect(output).toContain("boom from the handler")
    expect(output).toMatch(/route_api_boom\.ts:\d+:\d+/)
  }, 120_000)

  test("without the key a stack names the chunk, and NODE_OPTIONS=--enable-source-maps has no map to read", async () => {
    for (const env of [{}, { NODE_OPTIONS: "--enable-source-maps" }] as Array<Record<string, string>>) {
      const output = await stackOf("", env)
      expect(output).toContain("boom from the handler")
      expect(output).toContain("chunks/")
      expect(output).not.toContain("route_api_boom.ts")
    }
  }, 120_000)

  test('"external" writes no comment for Node to follow, so the entry does not turn the reader on', async () => {
    const output = await stackOf(`{ server: "external" }`)
    expect(output).toContain("chunks/")
    expect(output).not.toContain("route_api_boom.ts")
  }, 120_000)
})
