import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checkConsole } from "./check-console.ts"

const roots: string[] = []

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-console-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, "packages/hamur/src", path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const report = (root: string, pending: string[] = []) =>
  checkConsole(root, pending).map((v) => `${v.file}:${v.line} ${v.detail}`)

test("a console call outside the allowlist fails with file:line", () => {
  const root = tree({ "build/a.ts": `const a = 1;\nconsole.log(a);\n` })
  expect(report(root)).toEqual(["packages/hamur/src/build/a.ts:2 console. outside the logger; use a logger"])
})

test("the logger, the allowed files, test files, comments and generated-code strings pass", () => {
  const root = tree({
    "log/index.ts": `console.warn("x");\n`,
    "presets/telemetry.ts": `console.log("x");\n`,
    "app/client-log.ts": `console.error("x");\n`,
    "build/peer-probe.ts": `console.log("x");\n`,
    "build/a.test.ts": `console.log("x");\n`,
    "app/navigator/test-helpers.ts": `console.log("x");\n`,
    "build/server.ts":
      "const code = `if (x) { console.error(\"bun only\"); }`;\n// console.log\nconst s = 'console.warn(1)';\n",
    "build/b.ts": "const logger = { console: 1 }; logger.console;\n",
  })
  expect(report(root)).toEqual([])
})

test("a template expression is code", () => {
  const root = tree({ "dev/a.ts": "const s = `${console.log(1)}`;\n" })
  expect(report(root)).toHaveLength(1)
})

test("a pending file may keep its console calls until its issue empties it; a pending file without one fails", () => {
  const root = tree({ "server/a.ts": `console.error(1);\n`, "server/b.ts": `export {};\n` })
  expect(report(root, ["server/a.ts"])).toEqual([])
  expect(report(root, ["server/a.ts", "server/b.ts", "server/c.ts"])).toEqual([
    "packages/hamur/src/server/b.ts:1 has no console. left; remove it from PENDING in scripts/check-console.ts",
    "packages/hamur/src/server/c.ts:1 does not exist; remove it from PENDING in scripts/check-console.ts",
  ])
})

test("the tree passes with the empty pending list", () => {
  expect(checkConsole(join(import.meta.dir, ".."))).toEqual([])
})
