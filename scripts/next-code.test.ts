import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { PACKAGE_BLOCKS, PENDING_PACKAGES } from "../packages/hamur/src/shared/diagnostics/blocks.ts"
import { nextCode } from "./next-code.ts"

const roots: string[] = []
const DIR = "packages/hamur/src/shared/diagnostics"

const row = (code: string) => `  ${code}: { title: "${code}", cause: "The cause.", fix: "The fix." },`

function tree(files: Record<string, string[]>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-next-code-"))
  roots.push(root)
  mkdirSync(join(root, DIR), { recursive: true })
  for (const [name, rows] of Object.entries(files)) {
    const moved = Object.hasOwn(PACKAGE_BLOCKS, name) && !PENDING_PACKAGES.includes(name)
    const file = moved ? join(root, "packages", name, "src/diagnostics.ts") : join(root, DIR, `${name}.ts`)
    mkdirSync(join(file, ".."), { recursive: true })
    writeFileSync(file, `export const DIAGNOSTICS = {\n${rows.map(row).join("\n")}\n} as const\n`)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

test("the next code follows the last row of the block, in either letter", () => {
  const root = tree({ build: ["HAMUR_E1001", "HAMUR_W1002"], auth: ["HAMUR_E5101"] })
  expect(nextCode(root, "hamur", "E", "build")).toBe("HAMUR_E1003")
  expect(nextCode(root, "hamur", "W", "build")).toBe("HAMUR_W1003")
  expect(nextCode(root, "auth")).toBe("HAMUR_E5102")
})

test("an empty block starts at its first number", () => {
  const root = tree({})
  expect(nextCode(root, "hamur", "E", "server")).toBe("HAMUR_E2001")
  expect(nextCode(root, "adapter-react")).toBe("HAMUR_E4001")
})

test("a package that is not listed fails and names the packages", () => {
  expect(() => nextCode(tree({}), "x")).toThrow(/^next-code: unknown package "x"; use one of: hamur, adapter-react, /)
})

test("hamur needs a block", () => {
  expect(() => nextCode(tree({}), "hamur")).toThrow("next-code: hamur needs a block: config, build, server or client")
  expect(() => nextCode(tree({}), "hamur", "E", "ui")).toThrow('next-code: unknown block "ui" of hamur')
})

test("a full block fails", () => {
  const codes = Array.from({ length: 100 }, (_, at) => `HAMUR_E${5201 + at}`)
  const root = tree({ blob: codes })
  expect(() => nextCode(root, "blob")).toThrow("next-code: the block 5201 – 5300 of blob is full")
})
