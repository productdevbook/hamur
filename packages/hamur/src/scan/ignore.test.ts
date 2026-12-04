import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { ResolvedConfig } from "../config/types.ts"
import { createIgnore, ignoreOf, isIgnoredPath, isReservedName } from "./ignore.ts"
import { parseRules } from "../shared/glob.ts"
import { scanLayouts } from "./layouts.ts"
import { scanPages } from "./pages.ts"
import { scanPlugins } from "./plugins.ts"
import { scanTools } from "./tools.ts"
import { scanComponents } from "./components.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function tree(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-ignore-"))
  dirs.push(root)
  for (const [file, text] of Object.entries(files)) {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), text)
  }
  return root
}

const options = (root: string, extra: Partial<ResolvedConfig> = {}) =>
  ({ rootDir: root, layers: [], ignore: [], ignorePrefix: "_", ...extra }) as unknown as ResolvedConfig

test("reserved names are the ones Hamur reads", () => {
  for (const name of ["_error.tsx", "_not-found.tsx", "_pending.tsx", "_template.tsx", "_meta.ts"])
    expect(isReservedName(name)).toBe(true)
  for (const name of ["_helper.ts", "error.tsx", "_loading.tsx"]) expect(isReservedName(name)).toBe(false)
})

test("createIgnore reads each source from its own root and skips paths outside it", () => {
  const ignore = createIgnore("_", [
    { root: "/app", rules: parseRules(["**/*.draft.*"], "glob") },
    { root: "/layer", rules: parseRules(["x.ts"], "gitignore") },
  ])
  expect(ignore.ignored("/app/app/pages/a.draft.ts")).toBe(true)
  expect(ignore.ignored("/app/app/pages/a.ts")).toBe(false)
  expect(ignore.ignored("/layer/app/x.ts")).toBe(true)
  expect(ignore.ignored("/app/app/x.ts")).toBe(false)
  expect(ignore.ignored("/elsewhere/a.draft.ts")).toBe(false)
  expect(ignore.ignored("/app")).toBe(false)
})

test(".hamurignore of the root and of a layer is read with gitignore syntax from its own folder", async () => {
  const root = await tree({
    ".hamurignore": "# drafts\n*.draft.*\n!keep.draft.ts\nscratch/\n",
    "layer/.hamurignore": "/only-here.ts\n",
  })
  const ignore = ignoreOf(options(root, { layers: [{ rootDir: join(root, "layer") }] as never }))
  expect(ignore.ignored(join(root, "app/pages/a.draft.ts"))).toBe(true)
  expect(ignore.ignored(join(root, "app/pages/keep.draft.ts"))).toBe(false)
  expect(ignore.ignored(join(root, "scratch"), true)).toBe(true)
  expect(ignore.ignored(join(root, "scratch/a.ts"))).toBe(true)
  expect(ignore.ignored(join(root, "layer/only-here.ts"))).toBe(true)
  expect(ignore.ignored(join(root, "layer/app/only-here.ts"))).toBe(false)
})

test("the ignore globs of the config apply from rootDir", async () => {
  const root = await tree({})
  const ignore = ignoreOf(options(root, { ignore: ["app/pages/**/*.draft.*", "!app/pages/keep.draft.ts"] }))
  expect(ignore.ignored(join(root, "app/pages/a/b.draft.ts"))).toBe(true)
  expect(ignore.ignored(join(root, "app/pages/keep.draft.ts"))).toBe(false)
  expect(ignore.ignored(join(root, "app/layouts/b.draft.ts"))).toBe(false)
})

test("isIgnoredPath answers the scans' rules: prefix, dot, test, .d.ts, globs, never a reserved name", async () => {
  const root = await tree({})
  const config = options(root, { ignore: ["**/*.draft.*"] })
  for (const path of [
    "app/pages/_helper.ts",
    "app/_private/a.ts",
    "app/pages/.hidden.ts",
    "app/pages/a.test.ts",
    "app/types.d.ts",
    "app/pages/a.draft.tsx",
    join(root, "app/pages/a.draft.tsx"),
  ])
    expect(isIgnoredPath(config, path)).toBe(true)
  for (const path of ["app/pages/index.ts", "app/pages/_error.tsx", "app/pages/_meta.ts", "/elsewhere/_x.ts"])
    expect(isIgnoredPath(config, path)).toBe(false)
  expect(isIgnoredPath(options(root, { ignorePrefix: "~" }), "app/pages/_helper.ts")).toBe(false)
  expect(isIgnoredPath(options(root, { ignorePrefix: "~" }), "app/pages/~helper.ts")).toBe(true)
})

test("pages: a glob drops a page and its load file, and a folder match hides the folder", async () => {
  const root = await tree({
    "pages/index.ts": "export default () => 'home';\n",
    "pages/about.ts": "export default () => 'about';\n",
    "pages/about.draft.ts": "export default () => 'draft';\n",
    "pages/about.draft.load.ts": "export const load = () => ({});\n",
    "pages/wip/a.ts": "export default () => 'a';\n",
  })
  const ignore = createIgnore("_", [{ root, rules: parseRules(["**/*.draft.*", "pages/wip"], "glob") }])
  const routes = await scanPages({ pagesDir: join(root, "pages"), extensions: [".ts"], rootDir: root, ignore })
  expect(routes.map((route) => route.path).sort()).toEqual(["/", "/about"])
  expect(await scanPages({ pagesDir: join(root, "pages"), extensions: [".ts"], rootDir: root })).toHaveLength(4)
})

test("pages: ignorePrefix replaces the skipped prefix, and the reserved _ names are still read and never listed", async () => {
  const root = await tree({
    "pages/index.ts": "export default () => 'home';\n",
    "pages/~draft.ts": "export default () => 'draft';\n",
    "pages/~hidden/a.ts": "export default () => 'a';\n",
    "pages/_note.ts": "export default () => 'note';\n",
    "pages/_error.ts": "export default () => 'error';\n",
  })
  const ignore = createIgnore("~", [])
  const routes = await scanPages({ pagesDir: join(root, "pages"), extensions: [".ts"], rootDir: root, ignore })
  expect(routes.map((route) => route.path).sort()).toEqual(["/", "/_note"])
  expect(routes.find((route) => route.path === "/")?.error).toBe(join(root, "pages/_error.ts"))
})

test("layouts, plugins, tools and components take the same prefix and globs", async () => {
  const root = await tree({
    "layouts/default.ts": "export default () => '';\n",
    "layouts/wip.draft.ts": "export default () => '';\n",
    "layouts/~skip.ts": "export default () => '';\n",
    "plugins/a.ts": "export default () => {};\n",
    "plugins/b.draft.ts": "export default () => {};\n",
    "tools/t.ts": "export default defineTool({ name: 't' });\n",
    "tools/u.draft.ts": "export default defineTool({ name: 'u' });\n",
    "components/Box.ts": "export default () => '';\n",
    "components/Box.draft.ts": "export default () => '';\n",
    "components/~Hidden.ts": "export default () => '';\n",
  })
  const ignore = createIgnore("~", [{ root, rules: parseRules(["**/*.draft.*"], "glob") }])
  expect(
    (await scanLayouts({ layoutsDir: join(root, "layouts"), extensions: [".ts"], rootDir: root, ignore })).map(
      (layout) => layout.name,
    ),
  ).toEqual(["default"])
  expect((await scanPlugins({ pluginsDir: join(root, "plugins"), ignore })).map((plugin) => plugin.src)).toEqual([
    join(root, "plugins/a.ts"),
  ])
  expect((await scanTools({ toolsDir: join(root, "tools"), ignore })).map((tool) => tool.name)).toEqual(["t"])
  expect(
    (await scanComponents({ componentsDir: join(root, "components"), extensions: [".ts"], ignore })).map(
      (entry) => entry.name,
    ),
  ).toEqual(["Box"])
})
