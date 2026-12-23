import { expect, test } from "bun:test"
import { compilerLimits, ServerComponents } from "./internal.ts"

test("small hosts delay compiler workers and the pool stays within CPU and memory limits", () => {
  const gib = 1024 ** 3
  expect(compilerLimits(2, 16 * gib).workers).toBe(0)
  expect(compilerLimits(4, 16 * gib)).toEqual({ local: 4096, workers: 2 })
  expect(compilerLimits(7, 16 * gib)).toEqual({ local: 4096, workers: 3 })
  expect(compilerLimits(8, 8 * gib).workers).toBe(0)
  expect(compilerLimits(16, 32 * gib)).toEqual({ local: 512, workers: 4 })
})

test("server components discard stale work and release the character budget on edits and deletion", () => {
  const cache = new ServerComponents(4)
  const output = { contents: "abc", loader: "js" as const }
  const first = () => cache.lookup("a", "1", "")
  const late = first()
  cache.delete("a")
  late.save!(output)
  expect(first().output).toBeUndefined()
  first().save!(output)
  expect(first().output).toEqual(output)
  const other = () => cache.lookup("b", "2", "")
  other().save!(output)
  expect(other().output).toBeUndefined()
  expect(cache.lookup("a", "3", "").output).toBeUndefined()
  other().save!(output)
  expect(other().output).toEqual(output)
  cache.delete("b")
  first().save!(output)
  expect(first().output).toEqual(output)
  expect(cache.lookup("a", "1", "changed").output).toBeUndefined()
})
