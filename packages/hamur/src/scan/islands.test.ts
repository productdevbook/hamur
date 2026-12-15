import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { scanIslands } from "./islands.ts"
import { ScanError } from "./pages.ts"
import { posix } from "../../../../tests/utils/paths.ts"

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
    islandsDirs: [join(root, "app/islands")],
    framework: "react",
    own: [".tsx", ".jsx"],
    rootDir: root,
  })
  expect(found.map(({ name, key, file }) => [name, key, posix(file.slice(root.length + 1))])).toEqual([
    ["Counter", "islands/Counter", "app/islands/Counter.tsx"],
    ["blog/Like", "islands/blog/Like", "app/islands/blog/Like.jsx"],
  ])
  expect(
    await scanIslands({ islandsDirs: [join(root, "app/none")], framework: "react", own: [".tsx"], rootDir: root }),
  ).toEqual([])
})

test("two files of one island fail the scan naming both", async () => {
  const root = await tree(["app/islands/Counter.tsx", "app/islands/Counter.jsx"])
  const scan = scanIslands({
    islandsDirs: [join(root, "app/islands")],
    framework: "react",
    own: [".tsx", ".jsx"],
    rootDir: root,
  })
  await expect(scan).rejects.toThrow(ScanError)
  await expect(scan).rejects.toThrow(
    "Island Counter is defined twice: app/islands/Counter.jsx and app/islands/Counter.tsx",
  )
})

test("an island path that cannot be a chunk key fails the scan", async () => {
  const root = await tree(["app/islands/my counter.tsx"])
  await expect(
    scanIslands({ islandsDirs: [join(root, "app/islands")], framework: "react", own: [".tsx"], rootDir: root }),
  ).rejects.toThrow(
    `app/islands/my counter.tsx: HAMUR_E1107 an island's path may hold only letters, digits, "_" and "-"`,
  )
})

const LIBRARIES = [
  { name: "vue", extensions: [".vue"] },
  { name: "solid", extensions: [".tsx", ".jsx"] },
  { name: "angular", extensions: [".ts"] },
]

test("a library folder's files with its extensions are its islands, named with the folder; _ files are none", async () => {
  const root = await tree([
    "app/islands/Counter.tsx",
    "app/islands/react/Badge.tsx",
    "app/islands/vue/Accordion.vue",
    "app/islands/vue/use-open.ts",
    "app/islands/solid/Accordion.tsx",
    "app/islands/solid/_play.ts",
    "app/islands/solid/_Inner.tsx",
    "app/islands/angular/Accordion.ts",
  ])
  const found = await scanIslands({
    islandsDirs: [join(root, "app/islands")],
    framework: "react",
    own: [".tsx", ".jsx"],
    libraries: LIBRARIES,
    rootDir: root,
  })
  expect(found.map(({ name, key, library }) => [name, key, library]).sort()).toEqual([
    ["Counter", "islands/Counter", undefined],
    ["angular/Accordion", "islands/angular/Accordion", "angular"],
    ["react/Badge", "islands/react/Badge", undefined],
    ["solid/Accordion", "islands/solid/Accordion", "solid"],
    ["vue/Accordion", "islands/vue/Accordion", "vue"],
  ])
  const foreignOnly = await scanIslands({
    islandsDirs: [join(root, "app/islands")],
    framework: "react",
    libraries: LIBRARIES,
    rootDir: root,
  })
  expect(foreignOnly.map(({ name }) => name).sort()).toEqual(["angular/Accordion", "solid/Accordion", "vue/Accordion"])
})

test("the app's islands win over a layer's of one name, and a layer adds its own", async () => {
  const root = await tree([
    "app/islands/svelte/Badge.svelte",
    "layer/app/islands/svelte/Badge.svelte",
    "layer/app/islands/svelte/Tag.svelte",
  ])
  const found = await scanIslands({
    islandsDirs: [join(root, "app/islands"), join(root, "layer/app/islands")],
    framework: "react",
    libraries: [{ name: "svelte", extensions: [".svelte"] }],
    rootDir: root,
  })
  expect(found.map(({ name, file }) => [name, posix(file.slice(root.length + 1))])).toEqual([
    ["svelte/Badge", "app/islands/svelte/Badge.svelte"],
    ["svelte/Tag", "layer/app/islands/svelte/Tag.svelte"],
  ])
})

test("a folder named after a library the app does not list fails the scan", async () => {
  const root = await tree(["app/islands/vue/Card.vue"])
  const scan = scanIslands({ islandsDirs: [join(root, "app/islands")], framework: "react", rootDir: root })
  await expect(scan).rejects.toThrow(ScanError)
  await expect(scan).rejects.toThrow(
    "HAMUR_E1352 app/islands/vue/ holds vue islands, but experimental.islandLibraries does not list vue",
  )
})

test("a file its library folder's library does not compile fails the scan", async () => {
  const root = await tree(["app/islands/vue/Card.tsx"])
  await expect(
    scanIslands({ islandsDirs: [join(root, "app/islands")], framework: "react", libraries: LIBRARIES, rootDir: root }),
  ).rejects.toThrow("HAMUR_E1353 app/islands/vue/Card.tsx is a .tsx file in the vue folder; vue does not compile .tsx")
})
