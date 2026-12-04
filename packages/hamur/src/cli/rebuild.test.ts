import { expect, test } from "bun:test"
import { rebuilds } from "./rebuild.ts"

test("two changes during a build give exactly one more build", async () => {
  let runs = 0
  let release!: () => void
  const gate = new Promise<void>((done) => (release = done))
  const queue = rebuilds(async () => {
    runs++
    if (runs === 1) await gate
  }, 5)
  queue.trigger()
  await Bun.sleep(30)
  expect(runs).toBe(1)
  queue.trigger()
  await Bun.sleep(20)
  queue.trigger()
  await Bun.sleep(20)
  release()
  await queue.idle()
  expect(runs).toBe(2)
})

test("a burst of changes inside the debounce runs one build, and a later change runs another", async () => {
  let runs = 0
  const queue = rebuilds(async () => void runs++, 20)
  for (let i = 0; i < 5; i++) queue.trigger()
  await queue.idle()
  expect(runs).toBe(1)
  queue.trigger()
  await queue.idle()
  expect(runs).toBe(2)
})
