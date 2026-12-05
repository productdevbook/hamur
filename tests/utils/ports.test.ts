import { expect, test } from "bun:test"
import { freePort } from "./ports.ts"

test("two workers never get the same port, nor does one worker twice", () => {
  const ports = [1, 2, 3].flatMap((worker) => Array.from({ length: 20 }, () => freePort(worker)))
  expect(new Set(ports).size).toBe(60)
  const slots = new Set(ports.map((port) => (port >> 1) % 16))
  expect([...slots].sort()).toEqual([1, 2, 3])
})
