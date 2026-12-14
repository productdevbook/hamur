import { afterEach, expect, test } from "bun:test"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { replaceFile, type ReplaceIo } from "./replace-file.ts"

const dirs: string[] = []
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true })
})

const held = () =>
  Object.assign(new Error("EPERM: operation not permitted, rename 'staging/a.ts' -> 'virtual/a.ts'"), { code: "EPERM" })

function fakeIo(fails: number): ReplaceIo & { calls: string[] } {
  const calls: string[] = []
  let left = fails
  return {
    calls,
    rename(from, to) {
      calls.push(`rename ${from} ${to}`)
      if (left-- > 0) throw held()
    },
    write: (file, contents) => void calls.push(`write ${file} ${contents}`),
    remove: (file) => void calls.push(`remove ${file}`),
    wait: async (ms) => void calls.push(`wait ${ms}`),
  }
}

test("on Windows a rename refused twice while the file is open succeeds on the third try, with nothing written in place", async () => {
  const io = fakeIo(2)
  await replaceFile("staging/a.ts", "virtual/a.ts", "export {}", "win32", io)
  expect(io.calls).toEqual([
    "rename staging/a.ts virtual/a.ts",
    "wait 5",
    "rename staging/a.ts virtual/a.ts",
    "wait 10",
    "rename staging/a.ts virtual/a.ts",
  ])
})

test("on Windows a rename that is always refused is tried for a bounded time, then the file is written in place", async () => {
  const io = fakeIo(Infinity)
  await replaceFile("staging/a.ts", "virtual/a.ts", "export {}", "win32", io)
  expect(io.calls).toEqual([
    "rename staging/a.ts virtual/a.ts",
    "wait 5",
    "rename staging/a.ts virtual/a.ts",
    "wait 10",
    "rename staging/a.ts virtual/a.ts",
    "wait 20",
    "rename staging/a.ts virtual/a.ts",
    "wait 40",
    "rename staging/a.ts virtual/a.ts",
    "write virtual/a.ts export {}",
    "remove staging/a.ts",
  ])
})

test("off Windows a refused rename fails at once", async () => {
  const io = fakeIo(1)
  await expect(replaceFile("staging/a.ts", "virtual/a.ts", "export {}", "linux", io)).rejects.toThrow(
    "EPERM: operation not permitted, rename 'staging/a.ts' -> 'virtual/a.ts'",
  )
  expect(io.calls).toEqual(["rename staging/a.ts virtual/a.ts"])
})

test("a write in place that fails names the file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-replace-"))
  dirs.push(dir)
  const target = join(dir, "missing", "a.ts")
  const io: ReplaceIo = {
    rename: () => {
      throw held()
    },
    write: (file, contents) => writeFileSync(file, contents),
    remove: () => {},
    wait: async () => {},
  }
  await expect(replaceFile(join(dir, "staged.ts"), target, "export {}", "win32", io)).rejects.toThrow(target)
})

test("on Windows a stored value that stays held is written in place as the same bytes", async () => {
  const io = fakeIo(Infinity)
  const bytes = new Uint8Array([48, 10, 1, 2])
  const writes: unknown[] = []
  await replaceFile("dir/.t.tmp", "dir/k.data", bytes, "win32", {
    ...io,
    write: (_file, contents) => void writes.push(contents),
  })
  expect(writes).toEqual([bytes])
  expect(io.calls.filter((call) => call.startsWith("rename"))).toHaveLength(5)
})

test("a staged file replaces the file at its target", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-replace-"))
  dirs.push(dir)
  writeFileSync(join(dir, "staged.ts"), "export const next = 2;")
  writeFileSync(join(dir, "a.ts"), "export const next = 1;")
  await replaceFile(join(dir, "staged.ts"), join(dir, "a.ts"), "export const next = 2;")
  expect(readFileSync(join(dir, "a.ts"), "utf8")).toBe("export const next = 2;")
  expect(existsSync(join(dir, "staged.ts"))).toBe(false)
})
