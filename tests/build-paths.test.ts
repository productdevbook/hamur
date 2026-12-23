import { afterEach, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const KIT = join(import.meta.dir, "../packages/hamur/src/kit/index.ts")
const cleanups: Array<() => Promise<void>> = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

const texts = async (dir: string, extension: RegExp) =>
  (
    await Promise.all(
      (await readdir(dir, { recursive: true }))
        .filter((file) => extension.test(file))
        .map((file) => readFile(join(dir, file), "utf8")),
    )
  ).join("\n")

test("the JS of a production build names neither the app root nor a plugin package outside it by its absolute path", async () => {
  const outside = await realpath(await mkdtemp(join(tmpdir(), "hamur-kit-")))
  cleanups.push(() => rm(outside, { recursive: true, force: true }))
  await mkdir(join(outside, "src/runtime"), { recursive: true })
  await writeFile(join(outside, "package.json"), JSON.stringify({ name: "@acme/kit", type: "module" }))
  await writeFile(
    join(outside, "src/runtime/plugin.ts"),
    `export default () => { globalThis.__kit = "kit-plugin-marker"; };\n`,
  )
  const app = await createApp(
    {
      "app/pages/index.ts": "export default () => 'home';\n",
      "app/pages/about.ts":
        'import { read } from "hamur/app";\nconst loadAbout = () => 1;\nexport const reads = { about: read(loadAbout) };\nexport default () => "about";\n',
      "/api/hello": "export default () => 'hi';\n",
      "modules/kit.ts": `import { addAppPlugin, defineModule } from ${JSON.stringify(KIT)};\nexport default defineModule({ meta: { name: "kit" }, setup() { addAppPlugin(${JSON.stringify(join(outside, "src/runtime/plugin.ts"))}); } });\n`,
    },
    `import kit from "./modules/kit.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [kit()] }));`,
  )
  cleanups.push(app.cleanup)
  await build(await createContext({ rootDir: app.root }))
  const client = await texts(join(app.root, ".output/public"), /\.js$/)
  const server = await texts(join(app.root, ".output/server"), /\.m?js$/)
  for (const bundle of [client, server]) {
    expect(bundle).toContain("kit-plugin-marker")
    expect(bundle).toContain("@acme/kit/src/runtime/plugin.ts")
    expect(bundle).not.toContain(outside)
    expect(bundle).not.toContain(app.root)
  }
}, 60_000)

// The first build of a process got every file by its real path from Bun; a later one got some by the root as given.
test("apps built one after another through a symlinked root, as macOS gives /tmp, each load a server module once", async () => {
  for (let round = 0; round < 2; round++) {
    const real = await realpath(await mkdtemp(join(tmpdir(), "hamur-linked-")))
    const root = `${real}-link`
    await symlink(real, root)
    cleanups.push(async () => {
      await rm(root, { force: true })
      await rm(real, { recursive: true, force: true })
    })
    await cp(join(import.meta.dir, "fixtures/conformance-react"), real, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    await build(await createContext({ rootDir: root }))
    const server = await import(join(root, ".output/server/index.mjs"))
    const get = async (path: string) =>
      (await server.default.fetch(
        new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
      )) as Response
    expect(await (await get("/api/k72-calls")).json()).toEqual({ calls: 0 })
    expect(await (await get("/k72")).text()).toContain("Item: a")
    expect(await (await get("/api/k72-calls")).json()).toEqual({ calls: 1 })
  }
}, 240_000)
