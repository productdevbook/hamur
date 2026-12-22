import { afterEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { dirname, join, relative, sep } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { PRESETS, resolveServerSourcemap, type Preset } from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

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

/** Presets that share a finalizer, a server target and a `serverSourcemap` copy and rewrite the maps the same way, so one of them stands for the shape. */
function shapes(): Array<{ preset: string; with: string[] }> {
  const groups: Preset[][] = []
  for (const preset of PRESETS) {
    const maps = JSON.stringify(resolveServerSourcemap(preset))
    const group = groups.find(
      ([first]) =>
        first!.finalize === preset.finalize &&
        first!.serverTarget === preset.serverTarget &&
        JSON.stringify(resolveServerSourcemap(first!)) === maps,
    )
    if (group) group.push(preset)
    else groups.push([preset])
  }
  return groups.map(([first, ...rest]) => ({ preset: first!.name, with: rest.map((preset) => preset.name) }))
}

const SHAPES = shapes()

/** The key unset writes maps only on a preset whose default is `"linked"`; elsewhere that build has no map to check. */
async function checkBuild(name: string, preset: string, extra: string): Promise<void> {
  const writesByDefault =
    resolveServerSourcemap(PRESETS.find((candidate) => candidate.name === preset)!).default === "linked"
  for (const sourcemap of [...(writesByDefault ? [""] : []), `, build: { sourcemap: { server: "linked" } }`]) {
    const app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}"${extra}${sourcemap} }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }), { buildRefused: true })
    expect(await dangling(app.root), `${name}${sourcemap}`).toEqual([])
  }
}

describe("no output holds a sourceMappingURL whose file is missing", () => {
  test.each(SHAPES.map((shape) => [shape.preset, shape.with.join(", ")]))(
    "%s, which stands for: %s",
    async (preset) => checkBuild(preset!, preset!, ""),
    180_000,
  )

  test.each([["node"], ["bun"], ["edge"]])(
    "vercel with the %s runtime",
    async (runtime) => checkBuild(`vercel ${runtime}`, "vercel", `, vercel: { runtime: "${runtime}" }`),
    180_000,
  )

  test("every preset is in a shape", () => {
    expect(SHAPES.flatMap((shape) => [shape.preset, ...shape.with]).sort()).toEqual(
      PRESETS.map((preset) => preset.name).sort(),
    )
    console.log(`source-map-comments: ${SHAPES.length} shapes plus 3 vercel runtimes`)
  })
})
