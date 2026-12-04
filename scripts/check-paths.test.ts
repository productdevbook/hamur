import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { checkPaths } from "./check-paths.ts"

const roots: string[] = []

function tree(workflows: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-paths-"))
  roots.push(root)
  mkdirSync(join(root, ".github/workflows"), { recursive: true })
  for (const [name, content] of Object.entries(workflows)) writeFileSync(join(root, ".github/workflows", name), content)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const FILES = ["packages/hamur/src/index.ts", "apps/web/content/a.md", ".github/workflows/a.yml"]

test("a passing tree counts its filters and workflows", () => {
  const root = tree({
    "a.yml": `on:\n  push:\n    paths:\n      - "packages/**"\n      - "!apps/web/**"\n      - ".github/workflows/a.yml"\n  pull_request:\n    paths-ignore:\n      - "apps/web/**"\n`,
    "b.yml": "on:\n  workflow_dispatch:\n",
  })
  const result = checkPaths(root, FILES)
  expect(result).toEqual({ count: 4, workflows: 2, violations: [] })
})

test("a filter that matches no tracked file is reported with its workflow", () => {
  const root = tree({ "a.yml": `on:\n  push:\n    paths:\n      - "packages/**"\n      - "apps/playground/**"\n` })
  expect(checkPaths(root, FILES).violations).toEqual([
    { file: ".github/workflows/a.yml", detail: 'paths entry "apps/playground/**" matches no tracked file' },
  ])
})

test("a negated filter that matches no tracked file is reported", () => {
  const root = tree({ "a.yml": `on:\n  pull_request:\n    paths:\n      - "**"\n      - "!test/**"\n` })
  expect(checkPaths(root, FILES).violations).toEqual([
    { file: ".github/workflows/a.yml", detail: 'paths entry "!test/**" matches no tracked file' },
  ])
})

test("paths-ignore entries are checked too", () => {
  const root = tree({ "a.yml": `on:\n  push:\n    paths-ignore:\n      - "gone/**"\n` })
  expect(checkPaths(root, FILES).violations.map((v) => v.detail)).toEqual([
    'paths entry "gone/**" matches no tracked file',
  ])
})

test("a missing workflows folder fails", () => {
  const root = mkdtempSync(join(tmpdir(), "hamur-paths-"))
  roots.push(root)
  expect(checkPaths(root, FILES).violations).toHaveLength(1)
})
