import { expect, test } from "bun:test"
import { createDevReads } from "./reads.ts"

const run = (name: string, ms: number) => ({ level: "page", name, cache: "miss", ms }) as const

test("a watch gives the last run of each read of its render, and nothing is kept without one", () => {
  const reads = createDevReads()
  reads.add("a", run("early", 1))
  const [a, b] = [reads.watch("a"), reads.watch("b")]
  reads.add("a", run("post", 1))
  reads.add("a", run("post", 2))
  reads.add("b", run("post", 3))
  expect(a()).toEqual([run("post", 2)])
  expect(b()).toEqual([run("post", 3)])
  reads.add("a", run("late", 4))
  expect(a()).toEqual([run("post", 2)])
})
