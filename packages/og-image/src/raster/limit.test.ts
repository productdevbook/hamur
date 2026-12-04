import { expect, test } from "bun:test"
import { createLimit, withTimeout } from "./limit.ts"

test("a limit runs at most max tasks at once, the waiting ones in call order, and goes on after a task fails", async () => {
  const limit = createLimit(2)
  let open = 0
  let peak = 0
  const started: number[] = []
  const task = (index: number) => async () => {
    started.push(index)
    peak = Math.max(peak, ++open)
    await Bun.sleep(2)
    open--
    if (index === 1) throw new Error("one")
    return index
  }
  const results = await Promise.allSettled([0, 1, 2, 3, 4].map((index) => limit(task(index))))
  expect(peak).toBe(2)
  expect(started).toEqual([0, 1, 2, 3, 4])
  expect(results.map((result) => result.status)).toEqual([
    "fulfilled",
    "rejected",
    "fulfilled",
    "fulfilled",
    "fulfilled",
  ])
})

test("withTimeout gives the work's value in time and rejects with the message after it", async () => {
  expect(await withTimeout(Promise.resolve(1), 50, "late")).toBe(1)
  await expect(withTimeout(new Promise(() => {}), 5, "late")).rejects.toThrow("late")
})
