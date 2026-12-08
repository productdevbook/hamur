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

test("quiet resolves at once when the dev bundler has loaded nothing for the time asked", async () => {
  const { loads } = loaded()
  const start = performance.now()
  await loads.quiet(2_000)
  expect(performance.now() - start).toBeLessThan(500)
})

test("quiet waits for the time asked after the last load, and only once", async () => {
  const { loads, load } = loaded()
  await load()
  const start = performance.now()
  await loads.quiet(300)
  expect(performance.now() - start).toBeGreaterThanOrEqual(250)
  const again = performance.now()
  await loads.quiet(300)
  expect(performance.now() - again).toBeLessThan(250)
})
