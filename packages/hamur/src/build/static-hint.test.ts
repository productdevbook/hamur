import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { addBuildLogSink } from "../log/index.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { STATIC_HINT } from "./static-hint.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const pages = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
}
const handler = {
  "server/index.ts": `export { ping } from "./ping.ts";`,
  "server/ping.ts": `export const ping = defineHandler({ route: "/api/ping", handler: () => "pong" });`,
}

async function built(files: Record<string, string>, rules: Record<string, unknown> = {}, extra = "") {
  const routeRules = { "/": { prerender: true }, "/about": { prerender: true }, ...rules }
  const app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: ${JSON.stringify(routeRules)}, ${extra} }));`,
  )
  apps.push(app)
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  try {
    await build(await createContext({ rootDir: app.root }))
  } finally {
    remove()
  }
  const dir = join(app.root, ".output/public")
  const names = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith(".html")).toSorted()
  const html = Object.fromEntries(
    await Promise.all(names.map(async (name) => [name, await Bun.file(join(dir, name)).text()])),
  )
  return { hints: lines.filter((line) => line === STATIC_HINT).length, html }
}

test("a server build of fully prerendered pages prints the hint once", async () => {
  expect((await built(pages)).hints).toBe(1)
})

test("the line reads as the design words it", () => {
  expect(STATIC_HINT).toBe(
    'All routes are prerendered and nothing runs on the server; preset "static" would ship no server bundle',
  )
})

test("a handler with a route removes the hint and leaves the pages unchanged", async () => {
  const without = await built(pages)
  const withHandler = await built({ ...pages, ...handler })
  expect(without.hints).toBe(1)
  expect(withHandler.hints).toBe(0)
  expect(withHandler.html).toEqual(without.html)
})

test("an app with scheduled tasks or tasks that run at startup gets no hint", async () => {
  const task = {
    "server/tasks/echo.ts": `import { defineTask } from "hamur/server";\nexport default defineTask({ run: () => 1 });\n`,
  }
  expect((await built({ ...pages, ...task }, {}, `scheduledTasks: { "@daily": "echo" }`)).hints).toBe(0)
  expect((await built({ ...pages, ...task }, {}, `tasks: { runOnStart: ["echo"] }`)).hints).toBe(0)
}, 60_000)

test("a cache rule, a headers rule alone, and an unprerendered dynamic page", async () => {
  expect((await built(pages, { "/about": { cache: { maxAge: 60 } } })).hints).toBe(0)
  expect((await built(pages, { "/about": { headers: { "x-a": "b" }, prerender: true } })).hints).toBe(1)
  expect((await built({ ...pages, "app/pages/[id].ts": `export default () => "<h1>x</h1>";` })).hints).toBe(0)
})
