import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp } from "./utils/app.ts"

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
      "app/pages/about.ts": "export default () => 'about';\n",
      "app/pages/about.load.ts": "export const load = () => 1;\n",
      "/api/hello": "export default () => 'hi';\n",
      "modules/kit.ts": `import { addAppPlugin } from ${JSON.stringify(KIT)};\nexport default { meta: { name: "kit" }, setup() { addAppPlugin(${JSON.stringify(join(outside, "src/runtime/plugin.ts"))}); } };\n`,
    },
    `import kit from "./modules/kit.ts";\nexport default { framework: "fake", modules: [kit] };`,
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
