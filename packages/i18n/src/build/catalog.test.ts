import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { readCatalogFile } from "./catalog.ts"

let root: string
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-i18n-catalog-"))
  await mkdir(join(root, "server/i18n"), { recursive: true })
  await writeFile(
    join(root, "server/i18n/catalog.ts"),
    'import { defineCatalog } from "@hamur/i18n/server";\nexport default defineCatalog({ load: async () => ({}) });\n',
  )
  await writeFile(join(root, "server/i18n/other.ts"), "export default { load: async () => ({}) };\n")
})
afterAll(() => rm(root, { recursive: true, force: true }))

test("a file whose default export is defineCatalog({ … }) gives its path", async () => {
  expect(await readCatalogFile(root, "server/i18n/catalog.ts")).toBe(join(root, "server/i18n/catalog.ts"))
})

test("a path naming no file fails with the options table's message", async () => {
  await expect(readCatalogFile(root, "server/i18n/missing.ts")).rejects.toThrow(
    'i18n.catalog "server/i18n/missing.ts" does not exist',
  )
  await expect(readCatalogFile(root, "server/i18n")).rejects.toThrow('i18n.catalog "server/i18n" does not exist')
})

test("another default export fails without running the file", async () => {
  await expect(readCatalogFile(root, "server/i18n/other.ts")).rejects.toThrow(
    "server/i18n/other.ts must export default defineCatalog({ … })",
  )
})
