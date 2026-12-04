import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checkSkips } from "./check-skips.ts"

const roots: string[] = []

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-skips-"))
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

test("lists every Windows skip with file:line and counts them", () => {
  const root = tree({
    "tests/a.test.ts": `import { test } from "bun:test";\ntest.skipIf(process.platform === "win32")("modes (skipped on Windows: POSIX file modes)", () => {});\n`,
    "packages/x/src/b.test.ts": `describe.skipIf(process.platform === "win32")("sockets (skipped on Windows: unix sockets)", () => {});\ntest("plain", () => {});\n`,
  })
  const { skips, violations } = checkSkips(root)
  expect(skips.map((skip) => `${skip.file}:${skip.line} ${skip.name}`)).toEqual([
    "tests/a.test.ts:2 modes (skipped on Windows: POSIX file modes)",
    "packages/x/src/b.test.ts:1 sockets (skipped on Windows: unix sockets)",
  ])
  expect(violations).toEqual([])
})

test("a Windows skip without a reason in its name fails", () => {
  const root = tree({ "tests/a.test.ts": `test.skipIf(process.platform === "win32")("modes", () => {});\n` })
  expect(checkSkips(root).violations.map((v) => `${v.file}:${v.line}`)).toEqual(["tests/a.test.ts:1"])
})

test("other skipIf conditions and non-test files are not Windows skips", () => {
  const root = tree({
    "tests/a.test.ts": `test.skipIf(!process.env.X)("needs x", () => {});\n`,
    "tests/helper.ts": `test.skipIf(process.platform === "win32")("modes", () => {});\n`,
  })
  expect(checkSkips(root)).toEqual({ skips: [], violations: [] })
})
