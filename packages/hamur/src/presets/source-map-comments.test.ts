import { afterEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { dirname, join, relative, sep } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { PRESETS } from "./index.ts"

const apps: FakeApp[] = []

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "public/robots.txt": "User-agent: *\n",
  "/api/hello": `export default () => ({ ok: true })`,
}

const SKIPPED = new Set(["node_modules", ".hamur", ".wrangler"])

/** Every `//# sourceMappingURL=` below `root`, in a script of a build, whose file is not there. */
async function dangling(root: string): Promise<string[]> {
  const found: string[] = []
  const entries = await readdir(root, { recursive: true, withFileTypes: true })
  for (const entry of entries) {
    const path = join(entry.parentPath, entry.name)
    if (!entry.isFile() || !/\.(?:mjs|js)$/.test(entry.name)) continue
    if (
      relative(root, path)
        .split(sep)
        .some((part) => SKIPPED.has(part))
    )
      continue
    const text = await Bun.file(path).text()
    for (const [, name] of text.matchAll(/\/\/# sourceMappingURL=(\S+)/g)) {
      if (name!.startsWith("data:")) continue
      if (!(await Bun.file(join(dirname(path), name!)).exists())) found.push(`${relative(root, path)} -> ${name}`)
    }
  }
  return found
}

describe("no output holds a sourceMappingURL whose file is missing", () => {
  test.each(PRESETS.map((preset) => preset.name))(
    "%s, with server maps asked for and with the key unset",
    async (preset) => {
      for (const sourcemap of ["", `, build: { sourcemap: { server: "linked" } }`]) {
        const app = await createApp(FILES, `export default { framework: "fake", preset: "${preset}"${sourcemap} };`)
        apps.push(app)
        await build(await createContext({ rootDir: app.root }))
        expect(await dangling(app.root), `${preset}${sourcemap}`).toEqual([])
      }
    },
    180_000,
  )
})
