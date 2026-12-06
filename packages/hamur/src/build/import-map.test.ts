import { expect, test } from "bun:test"
import type { HamurContext } from "./context.ts"
import { importMapExternals } from "./import-map.ts"

function setup(importMap: Record<string, string>) {
  const found: Array<{ filter: RegExp; run: (args: { path: string }) => unknown }> = []
  const [plugin] = importMapExternals({ options: { app: { importMap } } } as unknown as HamurContext)
  plugin?.setup({
    onResolve: (options: { filter: RegExp }, run: (args: { path: string }) => unknown) =>
      found.push({ ...options, run }),
  } as unknown as Bun.PluginBuilder)
  return found
}

test("only the keys of app.importMap reach the plugin, whatever characters they hold", () => {
  const [rule] = setup({ "lib/a.js": "/a.js", "@x/y": "/y.js", "https://cdn.test/z": "/z.js" })
  expect(rule).toBeDefined()
  for (const key of ["lib/a.js", "@x/y", "https://cdn.test/z"]) expect(rule!.filter.test(key)).toBe(true)
  for (const other of ["lib/aXjs", "lib/a.js/b", "x@x/y", "react", "./lib/a.js", ""])
    expect(rule!.filter.test(other)).toBe(false)
  expect(rule!.run({ path: "@x/y" })).toEqual({ path: "@x/y", external: true })
})

test("no key, no plugin", () => {
  expect(setup({})).toEqual([])
})
