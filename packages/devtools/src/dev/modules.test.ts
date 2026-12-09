import { afterEach, expect, spyOn, test } from "bun:test"
import { createContext } from "../../../hamur/src/build/context.ts"
import { runAppPlugins } from "../../../hamur/src/app/plugin.ts"
import { createAppContext } from "../../../hamur/src/app/app.ts"
import { createHead } from "../../../hamur/src/app/head.ts"
import { createState } from "../../../hamur/src/app/state.ts"
import { installTiming, marks } from "../../../hamur/src/adapter/timing.ts"
import { setTiming } from "../../../hamur/src/app/timing.ts"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import type { ModuleEntry } from "../../../hamur/src/config/types.ts"
import {
  createRedactor,
  extendDevtoolsRpc,
  useAppPlugins,
  useDevtoolsRegistry,
  useInstalledModules,
  useServerPlugins,
  type DevtoolsRegistry,
} from "hamur/kit"
import { pluginRows } from "../tabs/plugins-model.ts"
import { modulesAnswer, pluginsAnswer, type ModuleRow, type PluginsAnswer } from "./modules.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  setTiming(undefined)
  performance.clearMeasures()
  for (const app of apps.splice(0)) await app.cleanup()
})

const redactor = createRedactor([])

async function fixture() {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "page";`,
      "app/plugins/slow.ts": `import { definePlugin } from "hamur/app";\nexport default definePlugin(() => Bun.sleep(50));\n`,
      "app/plugins/fast.client.ts": `export default () => {};`,
      "app/plugins/server-only.server.ts": `export default () => {};`,
      "local/package.json": `{ "name": "fixture-mod", "version": "2.3.4" }`,
      "local/mod.ts": `import { defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "fixture-mod", configKey: "fixtureMod" }, defaults: { greeting: "hi", apiToken: "t-123", nested: { password: "pw", keep: 1 } } });\n`,
      "server/index.ts": `import { defineServer } from "hamur/server";\nimport { a, b } from "./p.ts";\nimport { c } from "./q.ts";\nexport default defineServer({ plugins: [a, b("web"), c] });\n`,
      "server/p.ts": `export const a = () => {};\nexport const b = (name: string) => () => {};\n`,
      "server/q.ts": `export const c = () => {};\n`,
    },
    `import mod from "./local/mod.ts";\nexport default { framework: "fake", modules: [[mod, { greeting: "from config" }]] };\n`,
  )
  apps.push(app)
  const { modules } = (await import(join(app.root, "hamur.config.ts"))).default as { modules: ModuleEntry[] }
  let registry: DevtoolsRegistry | undefined
  await createContext({
    rootDir: app.root,
    dev: true,
    overrides: {
      modules: [
        ...modules,
        {
          meta: { name: "reader" },
          setup() {
            extendDevtoolsRpc("reader:modules", () => modulesAnswer(useInstalledModules(), app.root, redactor))
            extendDevtoolsRpc("reader:plugins", () =>
              pluginsAnswer(useAppPlugins(), useServerPlugins().files, app.root),
            )
            registry = useDevtoolsRegistry()
          },
        },
      ],
    },
  })
  return { app, registry: registry! }
}

test("modulesAnswer gives each module its name, version, configKey and options with redacted keys", async () => {
  const { registry } = await fixture()
  const rows = (await registry.rpc.get("reader:modules")!.call(undefined)) as ModuleRow[]
  expect(rows).toEqual([
    {
      name: "fixture-mod",
      version: "2.3.4",
      configKey: "fixtureMod",
      options: { greeting: "from config", apiToken: "[redacted]", nested: { password: "[redacted]", keep: 1 } },
    },
    { name: "reader", version: null, configKey: "reader", options: {} },
  ])
})

test("pluginsAnswer lists the app plugins in run order and the server plugins with the file of each import", async () => {
  const { registry } = await fixture()
  const answer = (await registry.rpc.get("reader:plugins")!.call(undefined)) as PluginsAnswer
  expect(answer.app.map(({ name, mode, order }) => [name, mode, order])).toEqual([
    ["fast", "client", 0],
    ["server-only", "server", 1],
    ["slow", "all", 2],
  ])
  expect(answer.app[2]!.file).toBe("app/plugins/slow.ts")
  expect(answer.server).toEqual([{ file: "server/p.ts" }, { file: "server/p.ts" }, { file: "server/q.ts" }])
})

test("an app plugin whose setup takes 50 ms shows a setup time of 50 ms, read from the hamur:plugin measure", async () => {
  const { registry } = await fixture()
  const answer = (await registry.rpc.get("reader:plugins")!.call(undefined)) as PluginsAnswer
  let now = 1_000
  const clock = spyOn(performance, "now").mockImplementation(() => now)
  installTiming()
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  await runAppPlugins(
    [
      { name: "slow", load: async () => ({ default: () => void (now += 50) }) },
      { name: "fast", load: async () => ({ default: () => {} }) },
    ],
    app,
  )
  clock.mockRestore()
  const rows = pluginRows(answer, marks() as unknown as Parameters<typeof pluginRows>[1])
  const slow = rows.find((row) => row.name === "slow")!
  expect(slow.ms).toBe(50)
  expect(rows.find((row) => row.name === "fast")!.ms).toBe(0)
  expect(rows.find((row) => row.name === "server-only")!.ms).toBeNull()
  expect(rows.filter((row) => row.kind === "server").map((row) => row.ms)).toEqual([null, null, null])
})
