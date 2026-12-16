import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { buildClient, clientOutDir } from "./client.ts"
import { createContext } from "./context.ts"
import { CLIENT_NODE_BUILTINS, serverOnlyGuard } from "./import-guard.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const LOAD_TIMEOUT = 30_000
const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const CONFIG = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`
const PAGE = `const mark = (target: new () => object, _context?: unknown): void => {
  Object.assign(target, { marked: "yes" });
};

@mark
class Box {}

export default () => String((Box as unknown as { marked?: string }).marked);
`
const KEPT = /@mark\b\s*class\b/

async function jsText(dir: string): Promise<string> {
  const parts: string[] = []
  for await (const file of new Bun.Glob("**/*.{js,mjs}").scan({ cwd: dir }))
    parts.push(await Bun.file(join(dir, file)).text())
  return parts.join("\n")
}

async function start(files: Record<string, string>) {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, CONFIG)
  apps.push(app)
  return createContext({ rootDir: app.root })
}

const failure = (build: Promise<unknown>) =>
  build.then(
    () => "",
    (error: Error) => error.message,
  )

test(
  "a standard decorator is lowered in the client build",
  async () => {
    const hamur = await start({ "app/pages/index.ts": PAGE })
    await buildClient(hamur)
    expect(
      await jsText(clientOutDir(hamur)),
      "Bun keeps decorator syntax in the client build; add the kept-decorator error",
    ).not.toMatch(KEPT)
  },
  LOAD_TIMEOUT,
)

test(
  "the node: built-ins on the client list build, and node:fs is refused with the guard's message",
  async () => {
    for (const name of CLIENT_NODE_BUILTINS) {
      const hamur = await start({
        "app/pages/index.ts": `import * as m from "${name}";\nexport default () => String(Object.keys(m).length);`,
      })
      expect(await failure(buildClient(hamur)), name).toBe("")
    }
    const hamur = await start({
      "app/pages/index.ts": `import { readFileSync } from "node:fs";\nexport default () => String(readFileSync);`,
    })
    expect(await failure(buildClient(hamur))).toContain(
      "node:fs is server-only (node built-in) and cannot be imported from client code: app/pages/index.ts → node:fs",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "an import from Bun's polyfill tree is not checked, one from the app is",
  async () => {
    const hamur = await start({})
    let resolve: ((args: { path: string; importer: string; resolveDir: string; kind: string }) => unknown) | undefined
    const build = new Proxy(
      { onResolve: (_options: unknown, callback: typeof resolve) => void (resolve = callback) },
      { get: (target, name) => (name in target ? target[name as "onResolve"] : () => {}) },
    )
    serverOnlyGuard(hamur, "client").plugin.setup(build as unknown as Bun.PluginBuilder)
    const from = (importer: string) => () =>
      resolve!({ path: "node:timers/promises", importer, resolveDir: "/", kind: "import-statement" })
    expect(from("/bun-vfs$$/node_modules/timers/index.js")()).toBeUndefined()
    expect(from(join(hamur.options.rootDir, "app/pages/index.ts"))).toThrow(
      "node:timers/promises is server-only (node built-in)",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "a dependency's import() of a refused node: built-in resolves to a stub that throws; any other import of it is refused",
  async () => {
    const hamur = await start({
      "node_modules/dep/package.json": `{ "name": "dep", "type": "module" }`,
      "node_modules/dep/index.js": `export {};`,
    })
    let resolve:
      | ((args: {
          path: string
          importer: string
          resolveDir: string
          kind: string
        }) => Bun.OnResolveResult | undefined)
      | undefined
    const build = new Proxy(
      { onResolve: (_options: unknown, callback: typeof resolve) => void (resolve ??= callback) },
      { get: (target, name) => (name in target ? target[name as "onResolve"] : () => {}) },
    )
    serverOnlyGuard(hamur, "client").plugin.setup(build as unknown as Bun.PluginBuilder)
    const dep = join(hamur.options.rootDir, "node_modules/dep/index.js")
    const page = join(hamur.options.rootDir, "app/pages/index.ts")
    const at = (path: string, importer: string, kind: string) => () =>
      resolve!({ path, importer, resolveDir: join(importer, ".."), kind })
    const stub = at("node:fs/promises", dep, "dynamic-import")()
    expect(stub?.path).toStartWith(join(hamur.options.buildDir, "builtin-stubs"))
    expect(stub?.namespace).toBeUndefined()
    await expect(import(stub!.path)).rejects.toThrow(
      'node:fs/promises is server-only (node built-in) and cannot be loaded in the browser; the package "dep" imports it for code that runs on the server',
    )
    expect(at("node:fs/promises", dep, "import-statement")).toThrow(
      "node:fs/promises is server-only (node built-in) and cannot be imported from client code",
    )
    expect(at("node:fs/promises", page, "dynamic-import")).toThrow(
      "node:fs/promises is server-only (node built-in) and cannot be imported from client code",
    )
    expect(at("bun:sqlite", dep, "dynamic-import")).toThrow("bun:sqlite is server-only (bun built-in)")
    expect(at("node:events", dep, "dynamic-import")()).toBeUndefined()
  },
  LOAD_TIMEOUT,
)
