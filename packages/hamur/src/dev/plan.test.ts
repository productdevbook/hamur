import { afterAll, expect, test } from "bun:test"
import { appendFile, realpath, utimes } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { devPlan, openDevConfig } from "./plan.ts"
import type { RunnerOptions } from "./runner-protocol.ts"
import { baseline, changedSince, sameStamps } from "./stamps.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

async function app(config: string, files: Record<string, string> = {}): Promise<string> {
  const made = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, ...files },
    `import { defineConfig } from ${DEFINE_CONFIG}\n${config}`,
  )
  apps.push(made)
  return realpath(made.root)
}

const planOf = async (options: RunnerOptions) => devPlan(options, await openDevConfig(options, await baseline(options)))

test("a plan holds what the config says, a flag over it, and writes no file", async () => {
  const root = await app(
    `export default defineConfig(() => ({ framework: "fake", buildDir: ".out", app: { baseURL: "/docs" }, build: { define: { __FLAG__: "1" } }, devServer: { host: "0.0.0.0", port: 4001, open: true, mcp: false, https: true }, server: { http2: true } }));`,
  )
  const plan = await planOf({ rootDir: root, port: 4002 })
  expect(plan).toMatchObject({
    buildDir: join(root, ".out"),
    baseURL: "/docs/",
    host: "0.0.0.0",
    port: 4002,
    open: "/",
    mcp: false,
    https: true,
    certificate: true,
    builtProtocols: true,
  })
  const { serve } = Bun.TOML.parse(plan.bunfig) as { serve: { static: { define: Record<string, string> } } }
  expect(serve.static.define).toMatchObject({ __FLAG__: "1", "import.meta.env.BASE_URL": '"/docs/"' })
  expect(await Bun.file(join(root, ".out/dev/bunfig.toml")).exists()).toBe(false)
})

test("a plan names the files of the root, of a layer and of --config that restart the runner", async () => {
  const layer = {
    "layers/base/hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({}));`,
  }
  const config = `import base from "./layers/base/hamur.config.ts";\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`
  const root = await app(config, layer)
  const { restartOn } = await planOf({ rootDir: root, mode: "staging" })
  expect(restartOn[root]).toEqual(
    expect.arrayContaining(["hamur.config.ts", "bunfig.toml", "package.json", "bun.lock", ".env", ".env.staging"]),
  )
  expect(restartOn[join(root, "app")]).toEqual(["env.ts"])
  expect(restartOn[join(root, "layers/base")]).toContain("hamur.config.ts")
  expect(restartOn[join(root, "layers/base/app")]).toEqual(["env.ts"])

  const other = await app(config, {
    ...layer,
    "config/dev.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  })
  const named = (await planOf({ rootDir: other, configFile: "config/dev.ts" })).restartOn
  expect(named[other]).not.toContain("hamur.config.ts")
  expect(named[join(other, "config")]).toEqual(["dev.ts"])
})

test("a file saved while the config is evaluated differs from the baseline by its text, one of a layer once a start named it", async () => {
  const root = await app(
    `import { appendFileSync } from "node:fs";
import { join } from "node:path";
import base from "./layers/base/hamur.config.ts";
appendFileSync(join(import.meta.dir, ".env"), "SAVED=1\\n");
appendFileSync(join(import.meta.dir, "layers/base/hamur.config.ts"), "\\n");
export default defineConfig(() => ({ framework: "fake", use: [base()] }));`,
    {
      "layers/base/hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({}));`,
    },
  )
  const options = { rootDir: root }
  const layer = join(root, "layers/base/hamur.config.ts")
  const known = await baseline(options, { [layer]: "" })
  expect((await changedSince((await openDevConfig(options, known)).files)).sort()).toEqual([join(root, ".env"), layer])
  const { files } = await openDevConfig(options, await baseline(options))
  expect(Object.keys(files)).toContain(layer)
  expect(await changedSince(files)).toEqual([])
})

test("a file written with the same text, or dated in the future, is unchanged", async () => {
  const options = { rootDir: await app(`export default defineConfig(() => ({ framework: "fake" }));`) }
  const config = join(options.rootDir, "hamur.config.ts")
  const files = await baseline(options)
  await Bun.write(config, await Bun.file(config).text())
  const later = new Date(Date.now() + 86_400_000)
  await utimes(config, later, later)
  expect(await changedSince(files)).toEqual([])
  expect(sameStamps(files, await baseline(options))).toBe(true)
  await appendFile(config, "\n")
  expect(await changedSince(files)).toEqual([config])
  expect(sameStamps(files, await baseline(options))).toBe(false)
})
