import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { buildServer } from "./server.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const MATCH = `export function match(param: string): boolean {\n  return param === "MATCHER_MARK";\n}\n`

async function app(files: Record<string, string>) {
  const created = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files })
  apps.push(created)
  return created
}

async function outputText(root: string, dir: string): Promise<string> {
  const files = (await readdir(join(root, dir), { recursive: true, withFileTypes: true })).filter(
    (entry) => entry.isFile() && /\.m?js$/.test(entry.name),
  )
  return (await Promise.all(files.map((entry) => Bun.file(join(entry.parentPath, entry.name)).text()))).join("\n")
}

test("#hamur/params registers each app/params file, and the route record and #hamur/routes carry the matcher name", async () => {
  const created = await app({
    "app/params/integer.ts": MATCH,
    "app/pages/items/[id=integer].ts": `export default () => "item";`,
    "app/pages/items/[slug].ts": `export default () => "slug";`,
  })
  const hamur = await createContext({ rootDir: created.root })
  const source = await hamur.vfs.source("#hamur/params", "client")
  expect(source).toContain("setParamMatchers")
  expect(source).toContain('"integer"')
  expect(source).toContain('file: "app/params/integer.ts"')
  expect((await hamur.vfs.source("#hamur/routes", "client")).includes('matchers: {"id":"integer"}')).toBe(true)
  expect(await hamur.vfs.source("#hamur/route-paths", "server")).toContain('"matchers":{"id":"integer"}')
})

test("an app without matchers has an empty #hamur/params", async () => {
  const created = await app({})
  const hamur = await createContext({ rootDir: created.root })
  expect(await hamur.vfs.source("#hamur/params", "server")).toContain("setParamMatchers({});")
})

test("both entries import #hamur/params before the route table is built", async () => {
  const created = await app({ "app/params/integer.ts": MATCH })
  const hamur = await createContext({ rootDir: created.root })
  expect(await hamur.vfs.source("#hamur/client-entry", "client")).toContain('import "#hamur/params";')
  expect(await hamur.vfs.source("#hamur/server-entry", "server")).toContain('import "#hamur/params";')
})

test("the client bundle and the server bundle carry the matcher", async () => {
  const created = await app({
    "app/params/integer.ts": MATCH,
    "app/pages/items/[id=integer].ts": `export default () => "item";`,
  })
  const hamur = await createContext({ rootDir: created.root })
  await buildClient(hamur)
  await buildServer(hamur)
  expect(await outputText(created.root, ".output/public")).toContain("MATCHER_MARK")
  expect(await outputText(created.root, ".output/server")).toContain("MATCHER_MARK")
})

test("an unknown matcher fails createContext with the page and the missing file", async () => {
  const created = await app({ "app/pages/items/[id=integer].ts": `export default () => "item";` })
  await expect(createContext({ rootDir: created.root })).rejects.toThrow(
    'Unknown param matcher "integer" in app/pages/items/[id=integer].ts (no app/params/integer.ts)',
  )
})
