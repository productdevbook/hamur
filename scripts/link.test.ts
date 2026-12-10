import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { link } from "./link.ts"

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function tree(packages: Record<string, Record<string, unknown> | null>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-link-"))
  roots.push(root)
  for (const [dir, json] of Object.entries(packages)) {
    mkdirSync(join(root, "packages", dir), { recursive: true })
    if (json) writeFileSync(join(root, "packages", dir, "package.json"), JSON.stringify(json))
  }
  return root
}

test("links hamur first, skips private packages and the UI libraries and prints one line each", async () => {
  const root = tree({
    "adapter-vue": { name: "@hamur/adapter-vue" },
    css: { name: "@hamur/css" },
    hamur: { name: "hamur" },
    scripts: { name: "@hamur/scripts", private: true },
    "ui-core": { name: "@hamur/ui-core" },
    notes: null,
  })
  const calls: { cmd: string[]; cwd: string }[] = []
  const out: string[] = []
  const lines = await link({
    root,
    spawn: async (cmd, cwd) => (calls.push({ cmd, cwd }), 0),
    log: (line) => out.push(line),
  })
  expect(calls.map((c) => c.cwd)).toEqual(["hamur", "adapter-vue", "css"].map((d) => join(root, "packages", d)))
  expect(calls.every((c) => c.cmd.join(" ") === "bun link")).toBe(true)
  expect(lines).toEqual(["bun link hamur", "bun link @hamur/adapter-vue", "bun link @hamur/css"])
  expect(out).toEqual(lines)
})

test("stops at the first failing bun link", async () => {
  const root = tree({ hamur: { name: "hamur" }, css: { name: "@hamur/css" } })
  const calls: string[] = []
  await expect(link({ root, spawn: async (_cmd, cwd) => (calls.push(cwd), 1), log: () => {} })).rejects.toThrow(
    "bun link failed in",
  )
  expect(calls).toHaveLength(1)
})

test("fails without packages/hamur", async () => {
  const root = tree({ css: { name: "@hamur/css" } })
  await expect(link({ root, spawn: async () => 0, log: () => {} })).rejects.toThrow("packages/hamur not found")
})
