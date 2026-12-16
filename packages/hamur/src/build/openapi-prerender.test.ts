import { afterAll, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const files = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "/api/ping": `export default () => ({ ok: true });`,
  "/api/items/:id": `export default (event) => ({ id: event.params.id });`,
}

const config = (preset: string, baseURL: string, openapi: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, app: { baseURL: ${JSON.stringify(baseURL)} }, server: { openapi: ${openapi} } }));`
const OPENAPI = `{ info: { title: "Shop API", version: "1.4.0" }, prerender: true }`

const apps: FakeApp[] = []
afterAll(async () => {
  for (const app of apps) await app.cleanup()
})

async function built(preset: string, baseURL: string, openapi: string): Promise<FakeApp> {
  const app = await createApp(files, config(preset, baseURL, openapi))
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  return app
}

for (const baseURL of ["/", "/shop/"]) {
  test(`server.openapi.prerender on the static preset writes the run-time document of the same app (baseURL ${baseURL})`, async () => {
    const staticApp = await built("static", baseURL, OPENAPI)
    const file = await Bun.file(join(staticApp.root, ".output/public/_hamur/openapi.json")).text()
    const server = await built("bun", baseURL, `{ info: { title: "Shop API", version: "1.4.0" } }`)
    const mod = await import(join(server.root, ".output/server/index.mjs"))
    const answer = await mod.default.fetch(new Request(`http://localhost${baseURL}_hamur/openapi.json`))
    expect(answer.status).toBe(200)
    expect(JSON.parse(file)).toEqual(await answer.json())
  })
}

test("the document is written only with prerender: true, and the bun preset keeps its run-time route", async () => {
  const off = await built("static", "/", `{ info: { title: "Shop API", version: "1.4.0" } }`)
  expect(await Bun.file(join(off.root, ".output/public/_hamur/openapi.json")).exists()).toBe(false)
  const on = await built("bun", "/", OPENAPI)
  expect(await Bun.file(join(on.root, ".output/public/_hamur/openapi.json")).exists()).toBe(true)
  const mod = await import(join(on.root, ".output/server/index.mjs"))
  expect((await mod.default.fetch(new Request("http://localhost/_hamur/openapi.json"))).status).toBe(200)
})
