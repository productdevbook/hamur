import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checkMigrationNames, migrationNames } from "./check-migration-names.ts"

const roots: string[] = []

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-migration-names-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const table =
  "| Next | Hamur | Differences |\n|---|---|---|\n| `next/link` | `Link`, `useHead` from `@hamur/adapter-react` | a named import |\n| `x` | `hamur.config.ts` | |\n"

test("reads the names a Hamur column imports from a Hamur package", () => {
  expect(migrationNames(table).map((use) => use.name)).toEqual(["Link", "useHead"])
})

test("passes when every name has a heading in the API reference", () => {
  const root = tree({
    "apps/web/content/15.5-migrating-from-next.md": table,
    "apps/web/content/14-api-reference/adapters.md": "## `Link`\n\n## `useHead(input)`\n",
  })
  expect(checkMigrationNames(root)).toEqual([])
})

test("fails naming the page, the row and the name", () => {
  const root = tree({
    "apps/web/content/15.5-migrating-from-next.md": table,
    "apps/web/content/14-api-reference/adapters.md": "## `Link`\n",
  })
  const [violation, ...rest] = checkMigrationNames(root)
  expect(rest).toEqual([])
  expect(violation).toMatchObject({ file: "apps/web/content/15.5-migrating-from-next.md", line: 3 })
  expect(violation!.detail).toContain("`next/link`")
  expect(violation!.detail).toContain("`useHead`")
})
