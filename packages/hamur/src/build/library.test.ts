import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildModule, packageLibrary } from "./library.ts"

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

async function folder(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-library-"))
  roots.push(root)
  for (const [name, text] of Object.entries(files)) {
    await mkdir(join(root, name, ".."), { recursive: true })
    await writeFile(join(root, name), text)
  }
  return root
}

const out = () => {}

test("a folder without a package.json is refused", async () => {
  const root = await folder({})
  await expect(packageLibrary(root, out)).rejects.toThrow(
    `HAMUR_E1445 ${join(root, "package.json")} is missing or is not valid JSON`,
  )
})

test("a package without src/lib, or with an empty one, is refused", async () => {
  const none = await folder({ "package.json": "{}" })
  await expect(packageLibrary(none, out)).rejects.toThrow(
    "HAMUR_E1447 src/lib does not exist; hamur package builds src/lib/**",
  )
  const empty = await folder({ "package.json": "{}", "src/lib/.keep": "" })
  await rm(join(empty, "src/lib/.keep"))
  await expect(packageLibrary(empty, out)).rejects.toThrow(
    "HAMUR_E1448 src/lib has no files; hamur package builds src/lib/**",
  )
})

test("a typescript package without a bin is refused", async () => {
  const root = await folder({
    "package.json": "{}",
    "src/lib/index.ts": "export const a = 1\n",
    "node_modules/typescript/package.json": '{ "name": "typescript" }',
  })
  await expect(packageLibrary(root, out)).rejects.toThrow(
    /HAMUR_E1446 typescript in .*node_modules[\\/]typescript has no tsc binary/,
  )
})

for (const [dir, run, dist] of [
  ["src/lib", packageLibrary, "dist"],
  ["src/runtime", buildModule, "dist/runtime"],
] as const) {
  const files = { "package.json": "{}", "src/module.ts": "export default {}" }

  test(`${dir} rewrites JavaScript imports and preserves existing TypeScript configs on compiler failure`, async () => {
    const root = await folder({
      ...files,
      [`${dir}/format.ts`]: "export const format = 1",
      [`${dir}/index.js`]: 'export { format } from "./format.ts"',
      [`${dir}/read.mjs`]: 'import "./format.ts"',
      [`${dir}/load.cjs`]: 'import("./format.ts")',
      "tsconfig.hamur-library.json": '{"compilerOptions":{}}',
      "node_modules/typescript/package.json": '{"name":"typescript","bin":{"tsc":"tsc.js"}}',
      "node_modules/typescript/tsc.js": "process.exit(1)",
    })
    const messages: string[] = []
    await run(root, (line) => messages.push(line))
    expect(messages.some((line) => line.includes("tsc reported errors"))).toBe(true)
    expect(await readFile(join(root, "tsconfig.hamur-library.json"), "utf8")).toBe('{"compilerOptions":{}}')
    expect((await readdir(root)).filter((file) => file.startsWith("tsconfig."))).toEqual([
      "tsconfig.hamur-library.json",
    ])
    for (const name of ["index.js", "read.mjs", "load.cjs"]) {
      expect(await readFile(join(root, dist, name), "utf8")).toContain('"./format.js"')
    }
  })

  test(`${dir} rejects two sources for one output before clearing dist`, async () => {
    const root = await folder({
      ...files,
      [`${dir}/Button.ts`]: "export const a = 1",
      [`${dir}/Button.tsx`]: "export const b = 2",
      "dist/previous": "kept",
    })
    await expect(run(root, out)).rejects.toThrow(`HAMUR_E1510 Button.ts and Button.tsx both produce ${dist}/Button.js`)
    expect(await readFile(join(root, "dist/previous"), "utf8")).toBe("kept")
  })
}

test("two distinct files cannot publish the same library export", async () => {
  const root = await folder({
    "package.json": "{}",
    "src/lib/format.mts": "export const a = 1",
    "src/lib/format.ts": "export const b = 2",
    "dist/previous": "kept",
  })
  await expect(packageLibrary(root, out)).rejects.toThrow(
    'HAMUR_E1510 format.mts and format.ts both produce exports["./format"]',
  )
  expect(await readFile(join(root, "dist/previous"), "utf8")).toBe("kept")
  expect(await readFile(join(root, "package.json"), "utf8")).toBe("{}")
})
