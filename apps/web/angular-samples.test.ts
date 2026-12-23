import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"
import type { AdapterBuildContext } from "../../packages/hamur/src/adapter/index.ts"

const repo = resolve(import.meta.dir, "../..")
const { angularProgram } = (await import(join(repo, "packages/adapter-angular/src/compile.ts"))) as {
  angularProgram(ctx: AdapterBuildContext): Promise<Map<string, unknown>>
}
const adapter = join(repo, "packages/adapter-angular")
const samples = join(import.meta.dir, "samples")
const linked = ["adapter-angular", "i18n", "auth", "content", "image", "icon"]

const root = await mkdtemp(join(tmpdir(), "hamur-docs-angular-"))
afterAll(() => rm(root, { recursive: true, force: true }))

await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
for (const entry of await readdir(join(adapter, "node_modules")))
  if (!entry.startsWith(".")) await symlink(join(adapter, "node_modules", entry), join(root, "node_modules", entry))
for (const name of linked) await symlink(join(repo, "packages", name), join(root, "node_modules/@hamur", name))
await mkdir(join(root, "app/samples"), { recursive: true })
const files = (await readdir(join(samples, "angular"))).filter(
  (file) => file.endsWith(".ts") && !file.endsWith(".d.ts"),
)
for (const file of files)
  await writeFile(join(root, "app/samples", file), await Bun.file(join(samples, "angular", file)).text())
await mkdir(join(root, "server"))
await writeFile(join(root, "package.json"), JSON.stringify({ imports: { "#server": "./server/index.ts" } }))
await writeFile(join(root, "server/index.ts"), '/// <reference path="./types.d.ts" />\nexport {}\n')
await writeFile(join(root, "server/types.d.ts"), await Bun.file(join(samples, "angular/server.d.ts")).text())
await writeFile(join(root, "app/samples/auth-types.ts"), await Bun.file(join(samples, "auth/types.ts")).text())

const build: AdapterBuildContext = {
  target: "server",
  dev: false,
  hmr: false,
  rootDir: root,
  buildDir: join(root, ".hamur"),
}

test("every Angular sample passes ngc with strict templates", async () => {
  const emitted = await angularProgram(build)
  const names = [...emitted.keys()].map((path) => basename(path))
  for (const file of files) expect(names).toContain(file)
}, 120_000)
