import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { packageLibrary } from "./library.ts"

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
    `HAMUR_E1446 typescript in ${join(root, "node_modules/typescript")} has no tsc binary`,
  )
})
