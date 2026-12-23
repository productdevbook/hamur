import { expect, jest, test } from "bun:test"
import type { OnLoadArgs, OnLoadCallback, PluginBuilder } from "bun"
import { join } from "node:path"
import { setImmediate as turn } from "node:timers/promises"
import { createClientLoads } from "./client-loads.ts"

const loaded = (wake = async () => import.meta.path) => {
  const loads = createClientLoads(wake)
  let load: OnLoadCallback | undefined
  void loads.plugin.setup({
    onLoad: (_: unknown, callback: OnLoadCallback) => void (load = callback),
  } as unknown as PluginBuilder)
  return { loads, load: (path = import.meta.path) => load!({ path, namespace: "file", loader: "ts" } as OnLoadArgs) }
}

for (const eager of [false, true]) {
  test(`an already loaded edit waits for its own tick and settles on ${eager ? "load" : "the next poll"}`, async () => {
    const tick = join(import.meta.dir, "client-loads.ts")
    let writes = 0
    const { loads, load } = loaded(async () => {
      writes++
      return tick
    })
    await load()
    jest.useFakeTimers()
    try {
      const sent = loads.expect([import.meta.path], eager)
      if (!eager) {
        expect(jest.getTimerCount()).toBe(1)
        jest.advanceTimersByTime(100)
      }
      // Let the asynchronous file stamps resolve without advancing the clock. A count of turns can end before a slow stat.
      for (const end = Bun.nanoseconds() + 4e9; Bun.nanoseconds() < end && !jest.getTimerCount(); ) await turn()
      expect(writes).toBe(1)
      await load()
      expect(jest.getTimerCount()).toBe(1)
      await load(tick)
      expect(jest.getTimerCount()).toBe(eager ? 0 : 1)
      if (!eager) jest.advanceTimersByTime(100)
      await sent
    } finally {
      jest.useRealTimers()
    }
  })
}

/** Which settles first: `quiet`, or a timer of `ms`. */
const first = (quiet: Promise<void>, ms: number) =>
  Promise.race([quiet.then(() => "quiet"), Bun.sleep(ms).then(() => "timer")])

test("quiet resolves before any timer when the dev bundler has loaded nothing", async () => {
  const { loads } = loaded()
  expect(await first(loads.quiet(60_000), 0)).toBe("quiet")
})

test("quiet waits for the time asked after the last load, and once it passed, resolves before any timer", async () => {
  const { loads, load } = loaded()
  await load()
  expect(await first(loads.quiet(60_000), 50)).toBe("timer")
  await loads.quiet(100)
  expect(await first(loads.quiet(100), 0)).toBe("quiet")
})
