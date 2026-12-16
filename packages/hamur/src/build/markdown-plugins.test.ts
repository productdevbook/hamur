import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { MarkdownOptions } from "../markdown/options.ts"
import type { HamurContext } from "./context.ts"
import { readImportSources } from "../config/imports.ts"
import { configValue } from "../config/tree.ts"
import { configSource } from "../config/use.ts"
import { markdownPlugins } from "./markdown-plugins.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function context(markdown: MarkdownOptions): Promise<HamurContext> {
  return { options: { rootDir: "/app", markdown } } as unknown as HamurContext
}

test("each plugin is shown by the specifier of the config's import, else its function name", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-md-plugins-"))
  dirs.push(root)
  await mkdir(join(root, "plugins"))
  await writeFile(join(root, "plugins/a.js"), "export default function a() {}\n")
  await writeFile(join(root, "plugins/b.js"), "export default function b() {}\n")
  await writeFile(
    join(root, "hamur.config.ts"),
    `import a from "./plugins/a.js";\nimport b from "./plugins/b.js";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ markdown: { remarkPlugins: [a], rehypePlugins: [[b, { x: 1 }]] } }));\n`,
  )
  const file = join(root, "hamur.config.ts")
  const config = await configValue(configSource((await import(file)).default)!, {
    mode: "production",
    command: "build",
    dev: false,
    test: true,
  })
  await readImportSources(file)
  const loaded = markdownPlugins(await context(config.markdown!))
  expect(loaded?.remark.map((entry) => [entry.specifier, entry.attacher.name, entry.settings])).toEqual([
    ["./plugins/a.js", "a", []],
  ])
  expect(loaded?.rehype.map((entry) => [entry.specifier, entry.attacher.name, entry.settings])).toEqual([
    ["./plugins/b.js", "b", [{ x: 1 }]],
  ])
  const inline = markdownPlugins(
    await context({ remarkPlugins: [function remarkInline() {}, [() => {}, 1, { y: 2 }]] }),
  )
  expect(inline?.remark.map((entry) => [entry.specifier, entry.settings])).toEqual([
    ["remarkInline", []],
    ["(anonymous)", [1, { y: 2 }]],
  ])
  expect(markdownPlugins(await context({}))).toBeUndefined()
})
