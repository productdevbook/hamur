import { expect, test } from "bun:test"
import type { OnLoadArgs, OnLoadCallback, PluginBuilder } from "bun"
import { join } from "node:path"
import { DEV_TICK_FILE } from "../runtime/hot-updates.ts"
import { createClientLoads } from "./client-loads.ts"

const loaded = () => {
  const loads = createClientLoads(async () => import.meta.path)
  let load: OnLoadCallback | undefined
  void loads.plugin.setup({
    onLoad: (_: unknown, callback: OnLoadCallback) => void (load = callback),
  } as unknown as PluginBuilder)
  return {
    loads,
    load: (path = import.meta.path) => load!({ path, namespace: "file", loader: "ts" } as OnLoadArgs),
  }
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

test("loadedSince is true once a file was loaded after the time asked, and the wake-up's file does not count", async () => {
  const { loads, load } = loaded()
  await load()
  await Bun.sleep(5)
  const asked = performance.now()
  expect(loads.loadedSince(asked)).toBe(false)
  await load(join(import.meta.dir, DEV_TICK_FILE))
  expect(loads.loadedSince(asked)).toBe(false)
  await Bun.sleep(5)
  await load()
  expect(loads.loadedSince(asked)).toBe(true)
})
