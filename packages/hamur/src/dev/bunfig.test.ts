import { join } from "node:path"
import { afterAll, expect, test } from "bun:test"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext } from "../build/context.ts"
import { defines } from "../build/shared.ts"
import { loadConfig } from "../config/load.ts"
import { devBunfigDefines } from "./bunfig.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

test("the dev client bundle reads import.meta.dev, .client, .server and .trustedTypes as the client build does", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { csp: { trustedTypes: true } }, build: { define: { __FLAG__: "1" } } }));`,
  )
  apps.push(app)
  const define = await devBunfigDefines(await loadConfig({ rootDir: app.root, dev: true }), process.env)
  expect(define).toMatchObject({
    "process.env.NODE_ENV": '"development"',
    "import.meta.dev": "true",
    "import.meta.client": "true",
    "import.meta.server": "false",
    "import.meta.trustedTypes": "true",
    __FLAG__: "1",
  })
  expect(define).toEqual(defines(await createContext({ rootDir: app.root, dev: true }), "client"))

  const build = defines(await createContext({ rootDir: app.root }), "client")
  expect(build["import.meta.dev"]).toBe("false")
  expect(build["process.env.NODE_ENV"]).toBe('"production"')
})
