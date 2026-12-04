import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checkEsm } from "./check-esm.ts"

const roots: string[] = []

function tree(files: Record<string, string | object>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-esm-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, typeof content === "string" ? content : JSON.stringify(content, null, 2))
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const manifest = { name: "hamur", type: "module", exports: { ".": "./src/index.ts" } }

function report(root: string): string[] {
  return checkEsm(root).map((v) => `${v.file}:${v.line} ${v.detail}`)
}

test("a clean tree passes", () => {
  const root = tree({
    "packages/hamur/package.json": {
      ...manifest,
      exports: { ".": { types: "./a.d.ts", import: "./a.js", default: "./a.js" }, "./app": "./src/app.ts" },
    },
    "packages/hamur/src/index.ts": `export const dir = import.meta.dir;\nconst req = import.meta.require;\nconst obj = { require: 1 };\nobj.require(1);\nconst exportsList = [1];\n`,
    "packages/hamur/bin/hamur.ts": `#!/usr/bin/env bun\nexport {};\n`,
  })
  expect(report(root)).toEqual([])
})

test("CommonJS constructs fail with file:line", () => {
  const root = tree({
    "packages/hamur/package.json": manifest,
    "packages/hamur/src/a.ts": `const a = require("x");\n\nmodule.exports = {};\nexports.b = 1;\nconst d = __dirname;\n`,
    "packages/hamur/bin/hamur.ts": `console.log(__filename);\n`,
  })
  expect(report(root)).toEqual([
    "packages/hamur/src/a.ts:1 require(",
    "packages/hamur/src/a.ts:3 module.exports",
    "packages/hamur/src/a.ts:4 exports.x =",
    "packages/hamur/src/a.ts:5 __dirname",
    "packages/hamur/bin/hamur.ts:1 __filename",
  ])
})

test("comments and strings are excluded", () => {
  const root = tree({
    "packages/hamur/package.json": manifest,
    "packages/hamur/src/a.ts": [
      `// require("x") module.exports __dirname`,
      `/* exports.a = 1;\n __filename */`,
      `const s = "require(x) __dirname";`,
      `const t = 'module.exports';`,
      "const u = `exports.a = 1 ${1 + 1} __filename`;",
      "",
    ].join("\n"),
  })
  expect(report(root)).toEqual([])
})

test("code inside a template expression is still checked", () => {
  const root = tree({
    "packages/hamur/package.json": manifest,
    "packages/hamur/src/a.ts": "const s = `dir ${__dirname}`;\n",
  })
  expect(report(root)).toEqual(["packages/hamur/src/a.ts:1 __dirname"])
})

test("a package without type module fails", () => {
  const root = tree({ "packages/hamur/package.json": { name: "hamur" } })
  expect(report(root)).toEqual(['packages/hamur/package.json:1 missing "type": "module"'])
})

test("a package with type commonjs fails", () => {
  const root = tree({ "packages/hamur/package.json": { name: "hamur", type: "commonjs" } })
  expect(report(root)).toHaveLength(1)
})

test("exports conditions other than import, types, default fail", () => {
  const root = tree({
    "packages/hamur/package.json": {
      name: "hamur",
      type: "module",
      exports: {
        ".": { types: "./a.d.ts", import: "./a.js", require: "./a.cjs", default: "./a.js" },
        "./x": { bun: "./x.ts", node: { import: "./x.js", module: "./x.mjs" } },
      },
    },
  })
  expect(report(root).map((line) => line.replace(/^.*? /, ""))).toEqual([
    'exports condition "require"',
    'exports condition "bun"',
    'exports condition "node"',
    'exports condition "module"',
  ])
})
