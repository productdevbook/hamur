import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { buildServer } from "./server.ts"
import { transportFiles } from "./transport.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const LAYERED = `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`
const entry = (name: string, mark: string) =>
  `  ${name}: { encode: (value) => value === "${mark}" && 1, decode: (data) => data },`
const file = (...entries: string[]) =>
  `/* Money: a comment, not a key */\nexport const transport = {\n${entries.join("\n")}\n} satisfies Record<string, unknown>;\n`

async function app(files: Record<string, string>, config?: string) {
  const created = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      ...files,
    },
    config,
  )
  apps.push(created)
  return { app: created, hamur: await createContext({ rootDir: created.root }) }
}

async function outputText(root: string, dir: string): Promise<string> {
  const files = (await readdir(join(root, dir), { recursive: true, withFileTypes: true })).filter(
    (entry) => entry.isFile() && /\.m?js$/.test(entry.name),
  )
  return (await Promise.all(files.map((entry) => Bun.file(join(entry.parentPath, entry.name)).text()))).join("\n")
}

test("the app's and the layers' transport files merge by key into #hamur/transport, highest priority first", async () => {
  const { hamur } = await app(
    { "app/transport.ts": file(entry("Money", "A")), "layers/base/app/transport.ts": file(entry("Decimal", "B")) },
    LAYERED,
  )
  expect((await transportFiles(hamur)).map(({ shown, keys }) => [shown, keys])).toEqual([
    ["app/transport.ts", ["Money"]],
    ["layers/base/app/transport.ts", ["Decimal"]],
  ])
  const source = await hamur.vfs.source("#hamur/transport", "client")
  expect(source).toContain(
    `setTransport([["app/transport.ts", transport_0], ["layers/base/app/transport.ts", transport_1]]);`,
  )
})

test("without a transport file #hamur/transport is empty in a build and resets the table in hamur dev", async () => {
  const { app: created, hamur } = await app({})
  expect(await hamur.vfs.source("#hamur/transport", "client")).toBe("export {};\n")
  expect(await hamur.vfs.source("#hamur/transport", "server")).toBe("export {};\n")
  const dev = await createContext({ rootDir: created.root, dev: true })
  expect(await dev.vfs.source("#hamur/transport", "client")).toContain("setTransport([]);")
})

test("a key in two transport files fails with both files", async () => {
  const { hamur } = await app(
    {
      "app/transport.ts": file(entry("Money", "A")),
      "layers/base/app/transport.ts": file(entry("Decimal", "B"), entry("Money", "C")),
    },
    LAYERED,
  )
  const message = 'HAMUR_E1389 transport "Money" is defined in app/transport.ts and layers/base/app/transport.ts'
  await expect(transportFiles(hamur)).rejects.toThrow(message)
  await expect(buildClient(hamur)).rejects.toThrow(message)
})

test("app/transport.ts reaches the client and the server bundle, and #hamur/transport registers it in each", async () => {
  const { app: created, hamur } = await app({ "app/transport.ts": file(entry("Money", "TRANSPORT_BOTH_SIDES_MARK")) })
  await buildClient(hamur)
  await buildServer(hamur)
  expect(await outputText(created.root, ".output/public")).toContain("TRANSPORT_BOTH_SIDES_MARK")
  expect(await outputText(created.root, ".output/server")).toContain("TRANSPORT_BOTH_SIDES_MARK")
})

test("server-only code imported by app/transport.ts fails the client build through the import guard", async () => {
  const { hamur } = await app({
    "app/transport.ts": `import { secret } from "./secret.server.ts";\nexport const transport = { Money: { encode: () => secret, decode: (data) => data } };\n`,
    "app/secret.server.ts": `export const secret = false;\n`,
  })
  await expect(buildClient(hamur)).rejects.toThrow(
    "app/secret.server.ts is server-only (.server file) and cannot be imported from client code: app/transport.ts → app/secret.server.ts",
  )
})
