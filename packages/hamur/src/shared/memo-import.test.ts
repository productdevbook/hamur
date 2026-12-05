import { afterEach, expect, test } from "bun:test"
import { keepImports, keepsImports, memoImport } from "./memo-import.ts"

afterEach(() => keepImports(false))

test("an unbundled test does not keep, and the thunk is handed back as it is", () => {
  expect(keepsImports()).toBe(false)
  const thunk = async () => ({ default: 1 })
  expect(memoImport(thunk)).toBe(thunk)
})

test("kept, the thunk runs once and every caller gets the same promise", async () => {
  keepImports(true)
  let calls = 0
  const load = memoImport(async () => ({ default: ++calls }))
  const first = load()
  expect(load()).toBe(first)
  expect(await first).toEqual({ default: 1 })
  expect(await load()).toEqual({ default: 1 })
  expect(calls).toBe(1)
})

test("kept, a rejected import is dropped and the next call imports again", async () => {
  keepImports(true)
  let calls = 0
  const load = memoImport(async () => {
    calls++
    if (calls === 1) throw new Error("not yet")
    return { default: calls }
  })
  await expect(load()).rejects.toThrow("not yet")
  expect(await load()).toEqual({ default: 2 })
  expect(await load()).toEqual({ default: 2 })
  expect(calls).toBe(2)
})
