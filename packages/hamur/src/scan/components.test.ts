import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  componentName,
  scanClientComponents,
  scanComponents,
  scanServerComponents,
  scanServerIslands,
} from "./components.ts"
import { posix } from "../../../../tests/utils/paths.ts"
import { ScanError } from "./pages.ts"

let dir: string | undefined
afterEach(() => dir && rm(dir, { recursive: true, force: true }))

async function tree(files: string[]): Promise<string> {
  dir = await mkdtemp(join(tmpdir(), "hamur-components-"))
  for (const file of files) await Bun.write(join(dir, file), "export default 1;\n")
  return dir
}

test("names join the PascalCase path segments; a nested index adds nothing", () => {
  expect(componentName("Button")).toBe("Button")
  expect(componentName("base/Button")).toBe("BaseButton")
  expect(componentName("form/input/text-field")).toBe("FormInputTextField")
  expect(componentName("base/index")).toBe("Base")
  expect(componentName("index")).toBe("Index")
})

test("scans nested files with the adapter extensions, skipping tests, _ and . entries", async () => {
  const root = await tree([
    "Button.tsx",
    "base/Card.tsx",
    "base/index.tsx",
    "base/Card.test.tsx",
    "_private/X.tsx",
    "notes.md",
    "util.ts",
  ])
  const found = await scanComponents({ componentsDir: root, extensions: [".tsx", ".jsx"] })
  expect(found.map(({ name, file }) => [name, posix(file.slice(root.length + 1))])).toEqual([
    ["Button", "Button.tsx"],
    ["BaseCard", "base/Card.tsx"],
    ["Base", "base/index.tsx"],
  ])
})

test("two files with one name fail the scan naming both", async () => {
  const root = await tree(["BaseButton.tsx", "base/Button.tsx"])
  const scan = scanComponents({ componentsDir: root, extensions: [".tsx"] })
  await expect(scan).rejects.toThrow(ScanError)
  await expect(scan).rejects.toThrow(
    `Component BaseButton is defined twice: BaseButton.tsx and base/Button.tsx in ${root}`,
  )
})

test("a missing directory has no components", async () => {
  expect(await scanComponents({ componentsDir: "/nonexistent/components", extensions: [".tsx"] })).toEqual([])
})

test("server-only components are the .server files with an adapter extension, named without .server", async () => {
  const root = await tree([
    "Highlight.server.tsx",
    "code/Block.server.tsx",
    "Plain.tsx",
    "util.server.ts",
    "Chart.client.tsx",
  ])
  const found = await scanServerComponents({ componentsDir: root, extensions: [".tsx", ".jsx"], rootDir: root })
  expect(found.map(({ name, file }) => [name, posix(file.slice(root.length + 1))]).sort()).toEqual([
    ["CodeBlock", "code/Block.server.tsx"],
    ["Highlight", "Highlight.server.tsx"],
  ])
})

test("two server-only components with one name fail the scan naming both", async () => {
  const root = await tree(["components/code/Highlight.server.tsx", "components/CodeHighlight.server.tsx"])
  const scan = scanServerComponents({ componentsDir: join(root, "components"), extensions: [".tsx"], rootDir: root })
  await expect(scan).rejects.toThrow(ScanError)
  await expect(scan).rejects.toThrow(
    /^HAMUR_E1102 Server-only component CodeHighlight is defined twice: components\/(code\/Highlight|CodeHighlight)\.server\.tsx and components\/(code\/Highlight|CodeHighlight)\.server\.tsx; see /,
  )
})

test("server islands are the files of app/server-islands with an adapter extension, named by their path", async () => {
  const root = await tree([
    "app/server-islands/Cart.tsx",
    "app/server-islands/user/Menu.tsx",
    "app/server-islands/notes.md",
  ])
  const found = await scanServerIslands({
    islandsDir: join(root, "app/server-islands"),
    extensions: [".tsx"],
    rootDir: root,
    enabled: true,
  })
  expect(found.map(({ name, file }) => [name, posix(file.slice(root.length + 1))]).sort()).toEqual([
    ["Cart", "app/server-islands/Cart.tsx"],
    ["UserMenu", "app/server-islands/user/Menu.tsx"],
  ])
})

test("a server island without islands, or two with one name, fail the scan", async () => {
  const root = await tree(["app/server-islands/Cart.tsx"])
  const off = scanServerIslands({
    islandsDir: join(root, "app/server-islands"),
    extensions: [".tsx"],
    rootDir: root,
    enabled: false,
  })
  await expect(off).rejects.toThrow(ScanError)
  await expect(off).rejects.toThrow("app/server-islands/Cart.tsx needs islands")
  await rm(root, { recursive: true, force: true })
  const twice = await tree(["app/server-islands/user/Menu.tsx", "app/server-islands/UserMenu.tsx"])
  await expect(
    scanServerIslands({
      islandsDir: join(twice, "app/server-islands"),
      extensions: [".tsx"],
      rootDir: twice,
      enabled: true,
    }),
  ).rejects.toThrow(
    /^HAMUR_E1106 Server island UserMenu is defined twice: app\/server-islands\/(user\/Menu|UserMenu)\.tsx and app\/server-islands\/(user\/Menu|UserMenu)\.tsx; see /,
  )
})

test("no app/server-islands folder has no server islands, with or without the key", async () => {
  expect(
    await scanServerIslands({
      islandsDir: "/nonexistent/server-islands",
      extensions: [".tsx"],
      rootDir: "/",
      enabled: false,
    }),
  ).toEqual([])
})

test("a server island name longer than its seal purpose allows fails the scan naming the file and the limit", async () => {
  const deep = `${"a".repeat(60)}/${"b".repeat(60)}`
  const root = await tree([`app/server-islands/${deep}.tsx`, "app/server-islands/Cart.tsx"])
  await expect(
    scanServerIslands({
      islandsDir: join(root, "app/server-islands"),
      extensions: [".tsx"],
      rootDir: root,
      enabled: true,
    }),
  ).rejects.toThrow(
    `app/server-islands/${deep}.tsx: HAMUR_E1105 the server island name ${"A" + "a".repeat(59)}${"B" + "b".repeat(59)} has 120 characters; the limit is 115`,
  )
})

test("client-only components are named without .client; a .client file and a .server file of one name fail the scan naming both", async () => {
  const root = await tree(["Map.client.tsx", "geo/Pin.client.tsx", "Card.tsx"])
  const found = await scanClientComponents({
    componentsDir: root,
    extensions: [".tsx"],
    rootDir: root,
    serverComponents: [],
  })
  expect(found.map(({ name }) => name).sort()).toEqual(["GeoPin", "Map"])
  const server = await scanServerComponents({ componentsDir: root, extensions: [".tsx"], rootDir: root })
  expect(server).toEqual([])

  await Bun.write(join(root, "Map.server.tsx"), "export default 1;\n")
  const both = await scanServerComponents({ componentsDir: root, extensions: [".tsx"], rootDir: root })
  const scan = scanClientComponents({
    componentsDir: root,
    extensions: [".tsx"],
    rootDir: root,
    serverComponents: both,
  })
  await expect(scan).rejects.toThrow(ScanError)
  await expect(scan).rejects.toThrow("Component Map is defined twice: Map.client.tsx and Map.server.tsx")
})
