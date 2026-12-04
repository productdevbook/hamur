import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { scanIslands } from "./islands.ts"
import { ScanError } from "./pages.ts"

let dir: string | undefined
afterEach(() => dir && rm(dir, { recursive: true, force: true }))

async function tree(files: string[]): Promise<string> {
  dir = await mkdtemp(join(tmpdir(), "hamur-islands-"))
  for (const file of files) await Bun.write(join(dir, file), "export default 1;\n")
  return dir
}

test("every file under app/islands with an adapter extension is an island keyed islands/<path>", async () => {
  const root = await tree([
    "app/islands/Counter.tsx",
    "app/islands/blog/Like.jsx",
    "app/islands/Counter.test.tsx",
    "app/islands/_draft.tsx",
    "app/islands/notes.md",
  ])
  const found = await scanIslands({
    islandsDir: join(root, "app/islands"),
    extensions: [".tsx", ".jsx"],
    rootDir: root,
  })
  expect(found.map(({ name, key, file }) => [name, key, file.slice(root.length + 1)])).toEqual([
    ["Counter", "islands/Counter", "app/islands/Counter.tsx"],
    ["blog/Like", "islands/blog/Like", "app/islands/blog/Like.jsx"],
  ])
  expect(await scanIslands({ islandsDir: join(root, "app/none"), extensions: [".tsx"], rootDir: root })).toEqual([])
})

test("two files of one island fail the scan naming both", async () => {
  const root = await tree(["app/islands/Counter.tsx", "app/islands/Counter.jsx"])
  const scan = scanIslands({ islandsDir: join(root, "app/islands"), extensions: [".tsx", ".jsx"], rootDir: root })
  await expect(scan).rejects.toThrow(ScanError)
  await expect(scan).rejects.toThrow(
    "Island Counter is defined twice: app/islands/Counter.jsx and app/islands/Counter.tsx",
  )
})

test("an island path that cannot be a chunk key fails the scan", async () => {
  const root = await tree(["app/islands/my counter.tsx"])
  await expect(
    scanIslands({ islandsDir: join(root, "app/islands"), extensions: [".tsx"], rootDir: root }),
  ).rejects.toThrow(
    `app/islands/my counter.tsx: HAMUR_E1107 an island's path may hold only letters, digits, "_" and "-"`,
  )
})

test("a file with a listed library's extension is an island of that library", async () => {
  const root = await tree(["app/islands/Counter.tsx", "app/islands/Like.svelte", "app/islands/Plain.ts"])
  const found = await scanIslands({
    islandsDir: join(root, "app/islands"),
    extensions: [".ts", ".js"],
    rootDir: root,
    libraries: [
      { name: "react", extensions: [".tsx", ".jsx"] },
      { name: "svelte", extensions: [".svelte"] },
    ],
  })
  expect(found.map(({ name, library }) => [name, library]).sort()).toEqual([
    ["Counter", "react"],
    ["Like", "svelte"],
    ["Plain", undefined],
  ])
})

test("one island name in two libraries fails the scan naming both", async () => {
  const root = await tree(["app/islands/Counter.tsx", "app/islands/Counter.svelte"])
  await expect(
    scanIslands({
      islandsDir: join(root, "app/islands"),
      extensions: [".ts"],
      rootDir: root,
      libraries: [
        { name: "react", extensions: [".tsx"] },
        { name: "svelte", extensions: [".svelte"] },
      ],
    }),
  ).rejects.toThrow("Island Counter is defined twice")
})
