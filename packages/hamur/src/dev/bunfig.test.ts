import { join } from "node:path"
import { afterAll, expect, test } from "bun:test"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext } from "../build/context.ts"
import { defines } from "../build/shared.ts"
import { loadConfig } from "../config/load.ts"
import { CSS_TARGET } from "../build/css-targets.ts"
import { devBunfigFile, keptDevBunfig, renderDevBunfig, writeDevBunfig } from "./bunfig.ts"
import { devBunfigDefines } from "./plan.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

test("the dev bunfig names the build's browsers for CSS, unless the app's bunfig names its own", () => {
  const target = (app?: string) =>
    (Bun.TOML.parse(renderDevBunfig(app, "/app")) as { serve: { static: { cssTarget: unknown } } }).serve.static
      .cssTarget
  expect(target()).toEqual(CSS_TARGET)
  expect(target('[serve.static]\ncssTarget = ["chrome120"]\n')).toEqual(["chrome120"])
})

test("a table below [serve.static] is written once, as part of it", () => {
  for (const header of ["[serve.static.define]", `[ serve . "static" . 'define' ] # note`]) {
    const text = renderDevBunfig(`${header}\nA = "1"\n\n[test]\nroot = "x"\n`, "/app", { B: "2" })
    expect(text).not.toContain(header)
    expect(Bun.TOML.parse(text)).toMatchObject({
      serve: { static: { define: { A: "1", B: "2" } } },
      test: { root: "x" },
    })
  }
})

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

test("the bunfig of a last run is kept until the app's own bunfig changes, whatever its defines hold", async () => {
  const app = await createApp({ "bunfig.toml": 'logLevel = "warn"\n\n[serve.static]\nenv = "PUBLIC_*"\n' })
  apps.push(app)
  expect(await keptDevBunfig(app.root)).toBeUndefined()
  const { file } = await writeDevBunfig(app.root, join(app.root, ".hamur/dev"), { __FLAG__: "1" })
  expect(file).toBe(devBunfigFile(join(app.root, ".hamur")))
  expect(await keptDevBunfig(app.root)).toEqual({ file, text: await Bun.file(file).text() })
  await app.write("bunfig.toml", 'logLevel = "error"\n')
  expect(await keptDevBunfig(app.root)).toBeUndefined()
})
