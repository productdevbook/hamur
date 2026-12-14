import { expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { removeDirectory, removeDirectorySync, type RemoveIo } from "./remove.ts"

const busy = () => Object.assign(new Error("EBUSY: resource busy or locked, rm 'dir'"), { code: "EBUSY" })

function io(fails: number, code = "EBUSY"): RemoveIo & { calls: string[] } {
  const calls: string[] = []
  let left = fails
  return {
    calls,
    remove: async (dir) => {
      calls.push(`remove ${dir}`)
      if (left-- > 0) throw Object.assign(busy(), { code })
    },
    wait: async (ms) => void calls.push(`wait ${ms}`),
  }
}

test("a removal refused twice as busy succeeds on the third try", async () => {
  const fake = io(2)
  await removeDirectory("dir", fake)
  expect(fake.calls).toEqual(["remove dir", "wait 100", "remove dir", "wait 200", "remove dir"])
})

test("a removal that is always refused throws its error after ten tries", async () => {
  const fake = io(Infinity)
  await expect(removeDirectory("dir", fake)).rejects.toThrow("EBUSY: resource busy or locked, rm 'dir'")
  expect(fake.calls.filter((call) => call.startsWith("remove"))).toHaveLength(10)
})

test("another error is thrown at once", async () => {
  const fake = io(1, "EACCES")
  await expect(removeDirectory("dir", fake)).rejects.toThrow()
  expect(fake.calls).toEqual(["remove dir"])
})

test("a directory and a missing directory are both removed", async () => {
  const dir = mkdtempSync(join(tmpdir(), "hamur-remove-"))
  mkdirSync(join(dir, "a"))
  writeFileSync(join(dir, "a/b.txt"), "x")
  await removeDirectory(dir)
  expect(existsSync(dir)).toBe(false)
  await removeDirectory(dir)
  removeDirectorySync(dir)
})
