import { expect, test } from "bun:test"
import { createPublicPatches, EDIT_FAILED, type PublicPatches } from "./public-patches.ts"

/** A fake server: each rebuild spawns a generation from the snapshot and serves it unless told to fail. */
function fakeServer() {
  const state = {
    serving: undefined as number | undefined,
    served: [] as unknown[],
    rebuilds: 0,
    running: 0,
    overlap: false,
    fail: false,
    gate: undefined as Promise<void> | undefined,
  }
  let patches!: PublicPatches
  patches = createPublicPatches(
    async () => {
      state.rebuilds++
      state.running++
      if (state.running > 1) state.overlap = true
      const { version, entries } = patches.snapshot()
      await state.gate
      state.running--
      if (state.fail) return false
      state.serving = version
      state.served.push(entries)
      return true
    },
    () => state.serving,
  )
  return { state, patches }
}

test("edits run one rebuild at a time, and the edits made during one go into the next together", async () => {
  const { state, patches } = fakeServer()
  let open!: () => void
  state.gate = new Promise((resolve) => (open = resolve))
  const first = patches.edit(["a"], 1)
  await Bun.sleep(0)
  const second = patches.edit(["b"], 2)
  const third = patches.edit(["a"], 3)
  open()
  await Promise.all([first, second, third])
  expect(state.overlap).toBe(false)
  expect(state.rebuilds).toBe(2)
  expect(state.served).toEqual([
    [[["a"], 1]],
    [
      [["b"], 2],
      [["a"], 3],
    ],
  ])
})

test("a failed rebuild rolls its edits back and rejects them; the next edit starts from the earlier values", async () => {
  const { state, patches } = fakeServer()
  await patches.edit(["a"], 1)
  state.fail = true
  await expect(patches.edit(["a"], 2)).rejects.toThrow(EDIT_FAILED)
  expect(patches.snapshot().entries).toEqual([[["a"], 1]])
  state.fail = false
  await patches.edit(["b"], 3)
  expect(patches.snapshot().entries).toEqual([
    [["a"], 1],
    [["b"], 3],
  ])
})

test("a snapshot is marked once its edit is rolled back; the ones before and after it are not", async () => {
  const { state, patches } = fakeServer()
  await patches.edit(["a"], 1)
  const before = patches.snapshot()
  let open!: () => void
  state.gate = new Promise((resolve) => (open = resolve))
  state.fail = true
  const edit = patches.edit(["a"], 2)
  await Bun.sleep(0)
  const during = patches.snapshot()
  expect(during).toEqual({ version: before.version + 1, entries: [[["a"], 2]] })
  open()
  await expect(edit).rejects.toThrow(EDIT_FAILED)
  expect(during.rolledBack).toBe(true)
  expect(before.rolledBack).toBeUndefined()
  expect(patches.snapshot()).toEqual({ version: during.version + 1, entries: [[["a"], 1]] })
})

test("an edit whose own generation was replaced by a newer one that holds it counts as done", async () => {
  let serving: number | undefined
  let patches!: PublicPatches
  patches = createPublicPatches(
    async () => {
      serving = patches.snapshot().version + 1
      return false
    },
    () => serving,
  )
  await patches.edit(["a"], 1)
  expect(patches.snapshot().entries).toEqual([[["a"], 1]])
})

test("reset drops every edit with one rebuild, rolls back on failure, and needs no rebuild when nothing was edited", async () => {
  const { state, patches } = fakeServer()
  await patches.reset()
  expect(state.rebuilds).toBe(0)
  await patches.edit(["a"], 1)
  await patches.edit(["b"], 2)
  state.fail = true
  await expect(patches.reset()).rejects.toThrow(EDIT_FAILED)
  expect(patches.snapshot().entries).toEqual([
    [["a"], 1],
    [["b"], 2],
  ])
  state.fail = false
  await patches.reset()
  expect(patches.snapshot().entries).toEqual([])
  expect(state.served.at(-1)).toEqual([])
})

test("a rejected parent edit preserves the order of earlier parent and child edits", async () => {
  const { state, patches } = fakeServer()
  await patches.edit(["theme"], { color: "red" })
  await patches.edit(["theme", "color"], "blue")
  const before = patches.snapshot().entries
  state.fail = true
  await expect(patches.edit(["theme"], {})).rejects.toThrow(EDIT_FAILED)
  expect(patches.snapshot().entries).toEqual(before)
})
