import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { scanPageTools } from "./page-tools.ts"
import type { RouteRecord } from "./types.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const tools = `export const tools = [defineTool({ name: "one", description: "d", execute: () => 1 }), defineTool({ description: "d", execute: () => 2 }), defineTool({ name: dynamic, description: "d", execute: () => 3 })];`

async function scan(files: Record<string, string>, appTools: Array<{ name: string; path: string }> = []) {
  const rootDir = await mkdtemp(join(tmpdir(), "hamur-page-tools-"))
  dirs.push(rootDir)
  const routes: RouteRecord[] = []
  for (const [file, source] of Object.entries(files)) {
    await mkdir(join(rootDir, file, ".."), { recursive: true })
    await writeFile(join(rootDir, file), source)
    routes.push({ name: file.replace(/\W+/g, "-"), path: "/", file: join(rootDir, file), children: [] })
  }
  return { rootDir, run: () => scanPageTools({ rootDir, routes, tools: appTools }) }
}

test("a page that exports tools is listed with its literal names, in every adapter's page format", async () => {
  const { rootDir, run } = await scan({
    "app/pages/a.tsx": `import { defineTool } from "hamur/app";\nexport default () => null;\n${tools}\n`,
    "app/pages/b.vue": `<script lang="ts">\nimport { defineTool } from "hamur/app";\n${tools}\n</script>\n<script setup lang="ts">const x = 1;</script>\n<template><p /></template>\n`,
    "app/pages/c.svelte": `<script module lang="ts">\nimport { defineTool } from "hamur/app";\n${tools}\n</script>\n<p>c</p>\n`,
    "app/pages/d.tsx": `const tools = [defineTool({ name: "late", description: "d", execute: () => 1 })];\nexport { tools };\nexport default () => null;\n`,
    "app/pages/plain.tsx": `export default () => null;\nexport const meta = { title: "tools" };\n`,
  })
  expect(
    (await run()).map(({ route, file, names }) => ({ route, file: posix(file.slice(rootDir.length + 1)), names })),
  ).toEqual([
    { route: "app-pages-a-tsx", file: "app/pages/a.tsx", names: ["one"] },
    { route: "app-pages-b-vue", file: "app/pages/b.vue", names: ["one"] },
    { route: "app-pages-c-svelte", file: "app/pages/c.svelte", names: ["one"] },
    { route: "app-pages-d-tsx", file: "app/pages/d.tsx", names: ["late"] },
  ])
})

test("an island page registers none: warn gets its line, a server-only island page's too", async () => {
  const { rootDir } = await scan({ "app/pages/search.tsx": `export default () => null;\n${tools}\n` })
  const record = { name: "search", path: "/search", file: join(rootDir, "app/pages/search.tsx"), children: [] }
  for (const [route, warned] of [
    [{ ...record, islands: true }, true],
    [{ ...record, islands: true, serverOnly: true }, true],
    [{ ...record, serverOnly: true }, false],
  ] as const) {
    const lines: string[] = []
    expect(
      await scanPageTools({ rootDir, routes: [route as RouteRecord], tools: [], warn: (line) => lines.push(line) }),
    ).toEqual([])
    expect(lines).toEqual(
      warned
        ? [
            'app/pages/search.tsx exports tools, but it is an island page, which registers no page tools; set meta.hydrate: "full" on it or remove them',
          ]
        : [],
    )
  }
})

test("a literal name of an app tool, or one used twice in a page, is a build error", async () => {
  const page = (...names: string[]) =>
    `export default () => null;\nexport const tools = [${names.map((name) => `defineTool({ name: "${name}", description: "d", execute: () => 1 })`).join(", ")}];\n`
  const { rootDir, run } = await scan({ "app/pages/posts.tsx": page("search") })
  await expect(
    scanPageTools({
      rootDir,
      routes: [{ name: "posts", path: "/posts", file: join(rootDir, "app/pages/posts.tsx"), children: [] }],
      tools: [{ name: "search", path: join(rootDir, "app/tools/search.ts") }],
    }),
  ).rejects.toThrow('app/pages/posts.tsx: HAMUR_E1120 page tool "search" has the name of app/tools/search.ts')
  expect(await run()).toHaveLength(1)
  const twice = await scan({ "app/pages/x.tsx": page("same", "same") })
  await expect(twice.run()).rejects.toThrow('app/pages/x.tsx: HAMUR_E1121 two page tools named "same"')
})
