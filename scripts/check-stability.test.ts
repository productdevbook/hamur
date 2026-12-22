import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { EXPERIMENTAL_CONFIG } from "../packages/hamur/src/config/schema.ts"
import { checkStability } from "./check-stability.ts"
import { readPackageJson } from "./lib/source.ts"
import { tierOf, type StabilityManifest } from "./lib/stability.ts"

const roots: string[] = []

function tree(stability: Record<string, string>, source = ""): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-stability-"))
  roots.push(root)
  const exports = { ".": "./src/index.ts", "./cli": "./src/cli.ts", "./server/internal": "./src/internal.ts" }
  const files = {
    "packages/m/package.json": JSON.stringify({ name: "@hamur/m", exports, hamur: { stability } }),
    "packages/m/src/index.ts": source,
  }
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

test("an entry that ends in internal has no other tier", () => {
  expect(checkStability(tree({ "./server/internal": "experimental" }), [])).toEqual([
    "packages/m/package.json: ./server/internal ends in internal but its tier is experimental",
  ])
  expect(
    checkStability(tree({ "./server/internal": "internal", "./cli": "internal", ".": "experimental" }), []),
  ).toEqual([])
})

test("a tier that does not exist and an entry that does not exist fail", () => {
  expect(checkStability(tree({ ".": "stable", "./gone": "internal" }), [])).toEqual([
    'packages/m/package.json: the tier of . is stable; write "experimental" or "internal", and leave out a stable entry',
    "packages/m/package.json: hamur.stability lists ./gone, which exports lacks",
  ])
})

test("an @experimental tag names keys of experimental", () => {
  const source = (tag: string) => `export const a = 1\n/** One. ${tag} */\nexport const b = 2\n`
  const keys = ["webmcp", "mcp"]
  for (const tag of ["experimental.webmcp", "experimental.webmcp, experimental.mcp", "experimental.*"])
    expect(checkStability(tree({}, source(`@experimental ${tag}`)), keys)).toEqual([])
  for (const tag of ["", " experimental.gone", " webmcp"])
    expect(checkStability(tree({}, source(`@experimental${tag}`)), keys)).toEqual([
      'packages/m/src/index.ts:2: @experimental names no key of experimental; write "@experimental experimental.<key>"',
    ])
})

test("the tiers of the repository are valid, and the experimental packages leave no entry stable", () => {
  const root = join(import.meta.dir, "..")
  expect(checkStability(root, Object.keys(EXPERIMENTAL_CONFIG))).toEqual([])
  for (const dir of ["adapter-qwik", "fumadocs", "vite-compat"]) {
    const pkg = readPackageJson(join(root, "packages", dir)) as StabilityManifest
    for (const key of Object.keys(pkg.exports!)) expect(tierOf(pkg, key), `${dir} ${key}`).not.toBe("stable")
  }
})
