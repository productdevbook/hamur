import { expect, test } from "bun:test"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext } from "./context.ts"
import { inspectModule } from "./inspect.ts"
import { enableInspect, inspectStoreOf } from "./transforms.ts"

test("a context records nothing until enableInspect, and asking twice gives the same store", () => {
  const hamur = {} as HamurContext
  expect(inspectStoreOf(hamur)).toBeUndefined()
  const store = enableInspect(hamur)
  expect(enableInspect(hamur)).toBe(store)
  expect(inspectStoreOf(hamur)).toBe(store)
  expect(inspectStoreOf({} as HamurContext)).toBeUndefined()
})

test("inspectModule leaves no temp folder when the context cannot be made", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-inspect-test-"))
  const before = process.env.TMPDIR
  process.env.TMPDIR = dir
  try {
    await expect(inspectModule(join(dir, "no-app"), "app/pages/index.ts", "client")).rejects.toThrow()
    expect(await readdir(dir)).toEqual([])
  } finally {
    if (before === undefined) delete process.env.TMPDIR
    else process.env.TMPDIR = before
    await rm(dir, { recursive: true, force: true })
  }
})
