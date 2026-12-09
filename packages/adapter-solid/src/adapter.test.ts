import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import adapter from "./adapter.ts"
import { loadAdapter } from "../../hamur/src/adapter/load.ts"

const dirs: string[] = []
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true })
})

async function app(installed: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-solid-"))
  dirs.push(root)
  for (const [name, version] of Object.entries(installed)) {
    const dir = join(root, "node_modules", name)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, "package.json"), JSON.stringify({ name, version, type: "module", main: "index.js" }))
    await writeFile(join(dir, "index.js"), "export {};")
  }
  await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
  await symlink(join(import.meta.dir, ".."), join(root, "node_modules/@hamur/adapter-solid"))
  return root
}

const context = (rootDir: string) => ({
  target: "client" as const,
  dev: false,
  hmr: false,
  rootDir,
  buildDir: join(rootDir, ".hamur"),
})

test("an app with solid-js 1 gets one error before any module is compiled", async () => {
  const root = await app({ "solid-js": "1.9.19" })
  expect(() => adapter.plugins!(context(root))).toThrow(
    `HAMUR_E4301 @hamur/adapter-solid supports Solid 2 only: solid-js 1.9.19 is installed in ${root}. Install it with: bun add solid-js@latest @solidjs/web@latest @solidjs/babel-plugin@latest`,
  )
})

test("solid-js 2 passes, and a missing @solidjs/web is the core's peer error", async () => {
  const root = await app({
    "solid-js": "2.0.4",
    "@solidjs/babel-plugin": "2.0.3",
    "@babel/core": "8.1.4",
    "@babel/preset-typescript": "8.0.7",
  })
  expect(adapter.plugins!(context(root))).toEqual([])
  await expect(loadAdapter(root, "solid")).rejects.toThrow(
    `@hamur/adapter-solid needs packages that are not installed in ${root}: @solidjs/web. Install them with: bun add @solidjs/web`,
  )
})
