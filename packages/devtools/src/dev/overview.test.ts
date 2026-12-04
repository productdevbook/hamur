import { afterEach, expect, test } from "bun:test"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import {
  defineModule,
  extendDevtoolsRpc,
  useDevtoolsRegistry,
  useHamur,
  useServerPlugins,
  type DevtoolsRegistry,
} from "hamur/kit"
import { overviewAnswer } from "./overview.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

test("overviewAnswer counts what the build resolved of a fixture", async () => {
  const page = `export default () => "page";`
  const app = await createApp({
    "app/pages/index.ts": page,
    "app/pages/about.ts": page,
    "app/pages/blog/[id].ts": page,
    "app/plugins/a.ts": `export default () => {};`,
    "app/plugins/b.client.ts": `export default () => {};`,
    "server/api/hello.get.ts": `import { defineHandler } from "hamur/server";\nexport const getHello = defineHandler({ route: "/api/hello", method: "GET", raw: true, handler: () => ({}) });\n`,
    "server/index.ts": `export { getHello } from "./api/hello.get.ts";\nimport { defineServer } from "hamur/server";\nimport { a, b, c } from "./p.ts";\nexport default defineServer({ plugins: [a, b, c] });\n`,
    "server/p.ts": `export const a = () => {};\nexport const b = () => {};\nexport const c = () => {};\n`,
  })
  apps.push(app)
  let registry: DevtoolsRegistry | undefined
  const hamur = await createContext({
    rootDir: app.root,
    dev: true,
    overrides: {
      modules: [
        defineModule({
          meta: { name: "reader" },
          setup() {
            const context = useHamur()
            extendDevtoolsRpc("reader:overview", () => overviewAnswer(context, useServerPlugins()))
            registry = useDevtoolsRegistry()
          },
        }),
      ],
    },
  })
  const answer = (await registry!.rpc.get("reader:overview")!.call(undefined)) as ReturnType<typeof overviewAnswer>
  expect(answer.counts).toEqual({ pages: 3, serverRoutes: 1, modules: 1, appPlugins: 2, serverPlugins: 3 })
  expect(answer.versions.bun).toBe(Bun.version)
  expect(answer.versions.hamur).toMatch(/^\d+\.\d+\.\d+/)
  expect(hamur.routes.length).toBeGreaterThan(0)
})
