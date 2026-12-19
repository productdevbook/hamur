import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative, resolve } from "node:path"
import { importPath, metafilePath, namespaceFile, namespacePath, realSources, shownPath } from "./paths.ts"

let base = ""
let app = ""

beforeAll(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), "hamur-paths-")))
  app = join(base, "app")
  const write = async (file: string, text: string) => {
    await mkdir(join(file, ".."), { recursive: true })
    await writeFile(file, text)
  }
  await write(join(app, "package.json"), JSON.stringify({ name: "my-app" }))
  await write(join(app, "server/index.ts"), "")
  await write(join(app, "node_modules/@scope/name/package.json"), JSON.stringify({ name: "@scope/name" }))
  await write(join(app, "node_modules/@scope/name/dist/package.json"), JSON.stringify({ type: "module" }))
  await write(join(app, "node_modules/@scope/name/dist/x.js"), "")
  await write(join(base, "packages/ui/package.json"), JSON.stringify({ name: "@acme/ui" }))
  await write(join(base, "packages/ui/src/x.ts"), "")
  await mkdir(join(app, "node_modules/@acme"), { recursive: true })
  await symlink(join(base, "packages/ui"), join(app, "node_modules/@acme/ui"))
})

afterAll(() => rm(base, { recursive: true, force: true }))

test("realSources names a file from the real folder of a map that a symlink leads to, and keeps a namespaced source", async () => {
  const link = join(base, "link")
  await symlink(app, link)
  const dir = join(link, "out")
  const bun = [join(app, "server/index.ts"), join(app, ".hamur/virtual/a.ts"), join(base, "packages/ui/src/x.ts")]
  expect(realSources([...bun.map((file) => relative(dir, file)), "hamur-virtual:#hamur/a"], dir)).toEqual([
    "../server/index.ts",
    "../.hamur/virtual/a.ts",
    "../../packages/ui/src/x.ts",
    "hamur-virtual:#hamur/a",
  ])
})

test("importPath from a file is relative to its directory, with ./ for a sibling and ../ for a parent", () => {
  expect(importPath(join(app, "server/index.ts"), join(app, "server/greet.ts"))).toBe("./greet.ts")
  expect(importPath(join(app, "server/index.ts"), join(app, "app/pages/a.tsx"))).toBe("../app/pages/a.tsx")
  expect(importPath(join(app, ".hamur/islands/x.js"), join(base, "packages/ui/src/x.ts"))).toBe(
    "../../../packages/ui/src/x.ts",
  )
})

test("importPath from a virtual module's path, whose directory does not exist, is relative to that directory", () => {
  expect(importPath(join(app, ".hamur/virtual/server/routes.ts"), join(app, "server/index.ts"))).toBe(
    "../../../server/index.ts",
  )
  expect(importPath(join(app, ".hamur/virtual/client/i18n/en.ts"), join(app, ".hamur/virtual/client/i18n/fr.ts"))).toBe(
    "./fr.ts",
  )
})

test("importPath reads both sides through their real paths, so the path is the one Bun resolves from", () => {
  expect(importPath(join(app, "server/index.ts"), join(app, "node_modules/@acme/ui/src/x.ts"))).toBe(
    "../../packages/ui/src/x.ts",
  )
  expect(importPath(join(app, "node_modules/@acme/ui/src/y.ts"), join(app, "server/index.ts"))).toBe(
    "../../../app/server/index.ts",
  )
})

test("importPath writes / for Windows paths and is never absolute", () => {
  expect(importPath("C:\\work\\app\\server\\index.ts", "C:\\work\\app\\app\\pages\\a.tsx")).toBe("../app/pages/a.tsx")
  expect(importPath("C:\\work\\app\\server\\index.ts", "C:\\work\\app\\server\\b.ts")).toBe("./b.ts")
  for (const from of [join(app, "server/index.ts"), join(app, ".hamur/virtual/server/a.ts")])
    expect(importPath(from, join(base, "packages/ui/src/x.ts"))).not.toStartWith("/")
})

test("importPath writes a file on another Windows drive by its absolute path with /", () => {
  const from = "C:\\Temp\\hamur-app-x\\app\\components\\Z20.vue"
  expect(importPath(from, "D:\\a\\hamur\\hamur\\packages\\adapter-vue\\src\\index.ts")).toBe(
    "D:/a/hamur/hamur/packages/adapter-vue/src/index.ts",
  )
  expect(importPath(from, "d:/a/hamur/hamur/node_modules/vue/index.mjs")).toBe(
    "d:/a/hamur/hamur/node_modules/vue/index.mjs",
  )
})

test("shownPath names an app file from rootDir", () => {
  expect(shownPath(app, join(app, "server/index.ts"))).toBe("server/index.ts")
})

test("shownPath names a package's file by its name and the path inside it, past a nested package.json without one", () => {
  expect(shownPath(app, join(app, "node_modules/@scope/name/dist/x.js"))).toBe("@scope/name/dist/x.js")
})

test("shownPath names a workspace package linked into node_modules by its name, as linked or as its real path", () => {
  expect(shownPath(app, join(app, "node_modules/@acme/ui/src/x.ts"))).toBe("@acme/ui/src/x.ts")
  expect(shownPath(app, join(base, "packages/ui/src/x.ts"))).toBe("@acme/ui/src/x.ts")
})

test("shownPath keeps the name of a virtual module, from any working directory", () => {
  expect(shownPath(app, "#hamur/routes")).toBe("#hamur/routes")
  expect(shownPath(app, "hamur-virtual:#hamur/routes")).toBe("hamur-virtual:#hamur/routes")
})

test("shownPath names any other file from rootDir", () => {
  expect(shownPath(app, join(base, "shared/db.ts"))).toBe("../shared/db.ts")
})

test("namespacePath names a file and its query from rootDir, the same in every checkout, and namespaceFile reads it back", () => {
  expect(namespacePath(app, join(app, "app/logo.svg?url"))).toBe("app/logo.svg?url")
  expect(namespacePath(app, join(app, "node_modules/@acme/ui/src/x.ts"))).toBe("../packages/ui/src/x.ts")
  expect(namespaceFile(app, "app/logo.svg?url")).toBe(join(app, "app/logo.svg?url"))
})

test("a metafile path is from the working directory, and an absolute one stays", () => {
  expect(metafilePath("packages/hamur/src/app/transition.ts", "/repo")).toBe(
    resolve("/repo", "packages/hamur/src/app/transition.ts"),
  )
  expect(metafilePath(resolve("/elsewhere/entry.ts"), "/repo")).toBe(resolve("/elsewhere/entry.ts"))
})
