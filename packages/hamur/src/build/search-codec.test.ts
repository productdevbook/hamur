import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createDevVirtual } from "../dev/virtual.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { buildServer } from "./server.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const CODEC = `export default { parse: () => ({ mark: "SEARCH_CODEC_MARK" }), stringify: () => "" };\n`

async function app(files: Record<string, string>) {
  const created = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files })
  apps.push(created)
  return { app: created, hamur: await createContext({ rootDir: created.root }) }
}

async function outputText(root: string, dir: string): Promise<string> {
  const files = (await readdir(join(root, dir), { recursive: true, withFileTypes: true })).filter(
    (entry) => entry.isFile() && /\.m?js$/.test(entry.name),
  )
  return (await Promise.all(files.map((entry) => Bun.file(join(entry.parentPath, entry.name)).text()))).join("\n")
}

test("#hamur/search-codec imports app/search.ts and is empty without it", async () => {
  const { hamur } = await app({ "app/search.ts": CODEC })
  expect(await hamur.vfs.source("#hamur/search-codec", "client")).toContain("setSearchCodec(codec);")
  const { hamur: bare } = await app({})
  expect((await bare.vfs.source("#hamur/search-codec", "client")).trim()).toBe("export {};")
})

test("the client entry and the server bundle carry app/search.ts", async () => {
  const { app: created, hamur } = await app({ "app/search.ts": CODEC })
  expect(await hamur.vfs.source("#hamur/client-entry", "client")).toContain('import "#hamur/search-codec";')
  expect(await hamur.vfs.source("#hamur/server-entry", "server")).toContain('import "#hamur/search-codec";')
  await buildClient(hamur)
  await buildServer(hamur)
  expect(await outputText(created.root, ".output/public")).toContain("SEARCH_CODEC_MARK")
  expect(await outputText(created.root, ".output/server")).toContain("SEARCH_CODEC_MARK")
})

test("the dev client entry imports #hamur/search-codec", async () => {
  const { app: created, hamur } = await app({ "app/search.ts": CODEC })
  const devDir = join(created.root, ".hamur/dev")
  const virtual = createDevVirtual(hamur, devDir)
  await virtual.write()
  const files = (await readdir(virtual.dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  const texts = await Promise.all(files.map((entry) => Bun.file(join(entry.parentPath, entry.name)).text()))
  expect(texts.some((text) => text.includes('import "#hamur/search-codec";'))).toBe(true)
})
