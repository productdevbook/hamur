import { expect, test } from "bun:test"
import { withNetworkRetry } from "./retry.ts"

const run = (attempt: () => Promise<void>, changes: number[]) => {
  const lines: string[] = []
  return { done: withNetworkRetry("K1", attempt, changes, (line) => lines.push(line)), lines }
}

test("a failure with a network change in its window is retried once", async () => {
  const changes: number[] = []
  let runs = 0
  const { done, lines } = run(async () => {
    if (++runs === 1) {
      changes.push(performance.now())
      throw new Error("two documents")
    }
  }, changes)
  await done
  expect(runs).toBe(2)
  expect(lines).toEqual(["[runner] retried K1 after ERR_NETWORK_CHANGED"])
})

test("a failure without a network change is not retried", async () => {
  let runs = 0
  const { done, lines } = run(async () => {
    runs++
    throw new Error("real failure")
  }, [performance.now() - 10_000])
  await expect(done).rejects.toThrow("real failure")
  expect(runs).toBe(1)
  expect(lines).toEqual([])
})

test("a retry that fails again fails, with no third run", async () => {
  const changes: number[] = []
  let runs = 0
  const { done } = run(async () => {
    runs++
    changes.push(performance.now())
    throw new Error(`failure ${runs}`)
  }, changes)
  await expect(done).rejects.toThrow("failure 2")
  expect(runs).toBe(2)
})

test("a passing run records nothing and is not retried", async () => {
  let runs = 0
  const { done } = run(async () => void runs++, [performance.now()])
  await done
  expect(runs).toBe(1)
})
