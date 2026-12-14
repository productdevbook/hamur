import { expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkOnce } from "./links.ts"
import { posix, real } from "./paths.ts"

test("posix turns every backslash into a slash and passes undefined through", () => {
  expect(posix("a\\b\\c.ts")).toBe("a/b/c.ts")
  expect(posix("a/b")).toBe("a/b")
  expect(posix(undefined)).toBeUndefined()
})

test("real resolves a link to the path the file system names", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-paths-"))
  try {
    await mkdir(join(dir, "target"))
    await symlink(join(dir, "target"), join(dir, "link"), "junction")
    expect(real(join(dir, "link"))).toBe(real(join(dir, "target")))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("linkOnce leaves a path that exists and fails on any other error", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-links-"))
  try {
    await mkdir(join(dir, "target"))
    await linkOnce(join(dir, "target"), join(dir, "modules/link"))
    await linkOnce(join(dir, "target"), join(dir, "modules/link"))
    expect(real(join(dir, "modules/link"))).toBe(real(join(dir, "target")))
    await Bun.write(join(dir, "file"), "x")
    await expect(linkOnce(join(dir, "target"), join(dir, "file/inside"))).rejects.toThrow()
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
