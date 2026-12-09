import { expect, test } from "bun:test"
import type { OnLoadArgs, OnLoadCallback, PluginBuilder } from "bun"
import { createClientLoads } from "./client-loads.ts"

const loaded = () => {
  const loads = createClientLoads(async () => import.meta.path)
  let load: OnLoadCallback | undefined
  void loads.plugin.setup({
    onLoad: (_: unknown, callback: OnLoadCallback) => void (load = callback),
  } as unknown as PluginBuilder)
  return { loads, load: () => load!({ path: import.meta.path, namespace: "file", loader: "ts" } as OnLoadArgs) }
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
