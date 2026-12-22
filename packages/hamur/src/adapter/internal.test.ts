import { expect, test } from "bun:test"
import { compilerLimits } from "./internal.ts"

test("small hosts delay compiler workers and the pool stays within CPU and memory limits", () => {
  const gib = 1024 ** 3
  expect(compilerLimits(2, 8 * gib).workers).toBe(0)
  expect(compilerLimits(4, 8 * gib)).toEqual({ local: 4096, workers: 2 })
  expect(compilerLimits(7, 16 * gib)).toEqual({ local: 4096, workers: 3 })
  expect(compilerLimits(8, 8 * gib)).toEqual({ local: 512, workers: 2 })
  expect(compilerLimits(16, 32 * gib)).toEqual({ local: 512, workers: 4 })
})
