import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { detectFramework, findAdapterDependencies } from "./detect.ts"

const roots: string[] = []

afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function app(dependencies: string[], installed: Record<string, Record<string, string>>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-detect-"))
  roots.push(root)
  const write = async (file: string, value: unknown) => {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), JSON.stringify(value))
  }
  await write("package.json", {
    name: "app",
    dependencies: Object.fromEntries(dependencies.map((name) => [name, "*"])),
  })
  for (const [name, exports] of Object.entries(installed))
    await write(`node_modules/${name}/package.json`, { name, type: "module", exports })
  return root
}

const ADAPTER = { ".": "./index.js", "./adapter": "./adapter.js" }

test("@hamur/adapter-react with @hamur/i18n detects react: i18n has no ./adapter export", async () => {
  const root = await app(["@hamur/adapter-react", "@hamur/i18n"], {
    "@hamur/adapter-react": ADAPTER,
    "@hamur/i18n": { ".": "./src/index.ts", "./server": "./src/server/index.ts" },
  })
  expect(await detectFramework(root)).toBe("react")
})

test("@hamur/adapter-react with @hamur/adapter-vue still fails with several adapters", async () => {
  const root = await app(["@hamur/adapter-react", "@hamur/adapter-vue"], {
    "@hamur/adapter-react": ADAPTER,
    "@hamur/adapter-vue": ADAPTER,
  })
  await expect(detectFramework(root)).rejects.toThrow(
    "Several Hamur adapters found: @hamur/adapter-react, @hamur/adapter-vue",
  )
})

test("a @hamur/adapter-x dependency that is not installed is still counted", async () => {
  const root = await app(["@hamur/adapter-react", "@hamur/adapter-x"], { "@hamur/adapter-react": ADAPTER })
  await expect(detectFramework(root)).rejects.toThrow(
    "Several Hamur adapters found: @hamur/adapter-react, @hamur/adapter-x",
  )
})

test("a package installed in a parent directory's node_modules is read", async () => {
  const root = await app([], { "@hamur/adapter-react": ADAPTER, "@hamur/i18n": { ".": "./src/index.ts" } })
  await mkdir(join(root, "apps/web"), { recursive: true })
  await writeFile(
    join(root, "apps/web/package.json"),
    JSON.stringify({ dependencies: { "@hamur/adapter-react": "*", "@hamur/i18n": "*" } }),
  )
  expect(await detectFramework(join(root, "apps/web"))).toBe("react")
})

test("tests/fixtures/i18n-basic sets no framework key", async () => {
  const config = await Bun.file(join(import.meta.dir, "../../../../tests/fixtures/i18n-basic/hamur.config.ts")).text()
  expect(config).not.toContain("framework")
})

test("an app that depends on @hamur/adapter-angular alone detects angular", async () => {
  const root = await app(["@hamur/adapter-angular"], { "@hamur/adapter-angular": ADAPTER })
  expect(await detectFramework(root)).toBe("angular")
})

test("@hamur/adapter-angular beside @hamur/adapter-react fails with both listed", async () => {
  const root = await app(["@hamur/adapter-angular", "@hamur/adapter-react"], {
    "@hamur/adapter-angular": ADAPTER,
    "@hamur/adapter-react": ADAPTER,
  })
  await expect(detectFramework(root)).rejects.toThrow(
    "Several Hamur adapters found: @hamur/adapter-angular, @hamur/adapter-react",
  )
})

test("an app that depends on @hamur/adapter-qwik alone detects qwik", async () => {
  const root = await app(["@hamur/adapter-qwik"], { "@hamur/adapter-qwik": ADAPTER })
  expect(await findAdapterDependencies(root)).toEqual(["qwik"])
  expect(await detectFramework(root)).toBe("qwik")
})

test("no adapter fails with HAMUR_E0002 listing the eight first-party packages", async () => {
  const root = await app([], {})
  await expect(detectFramework(root)).rejects.toThrow(
    "No Hamur adapter found (looked for @hamur/adapter-react, @hamur/adapter-vue, @hamur/adapter-preact, @hamur/adapter-svelte, @hamur/adapter-solid, @hamur/adapter-html, @hamur/adapter-angular and @hamur/adapter-qwik in dependencies and devDependencies). ",
  )
})

test("@hamur/ui-react beside @hamur/adapter-react changes nothing", async () => {
  const root = await app(["@hamur/adapter-react", "@hamur/ui-react"], {
    "@hamur/adapter-react": ADAPTER,
    "@hamur/ui-react": { ".": "./index.js" },
  })
  expect(await findAdapterDependencies(root)).toEqual(["react"])
  expect(await detectFramework(root)).toBe("react")
})

test("@hamur/ui-react alone fails with HAMUR_E0002", async () => {
  const root = await app(["@hamur/ui-react"], { "@hamur/ui-react": { ".": "./index.js" } })
  expect(await findAdapterDependencies(root)).toEqual([])
  await expect(detectFramework(root)).rejects.toMatchObject({ code: "HAMUR_E0002" })
})
