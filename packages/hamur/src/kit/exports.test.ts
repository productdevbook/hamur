import { expect, test } from "bun:test"
import * as kit from "hamur/kit"
import { useHamur, type BuildOutputs, type HamurContext, type ResolvedConfig } from "hamur/kit"

test("hamur/kit exports the HamurContext type that useHamur returns", () => {
  const same: ReturnType<typeof useHamur> extends HamurContext
    ? HamurContext extends ReturnType<typeof useHamur>
      ? true
      : false
    : false = true
  expect(same).toBe(true)
  expect(() => useHamur()).toThrow("hamur/kit used outside a module")
})

test("hamur/kit exports the programmatic API with its result types", () => {
  const names = [
    "loadHamurConfig",
    "loadHamur",
    "buildHamur",
    "createDevServer",
    "previewHamur",
    "createDevMiddleware",
  ] as const
  // oxlint-disable-next-line import/namespace -- the test reads each named export by its name
  expect(names.filter((name) => typeof kit[name] !== "function")).toEqual([])
  const config: ReturnType<typeof kit.loadHamurConfig> extends Promise<ResolvedConfig> ? true : false = true
  const outputs: ReturnType<typeof kit.buildHamur> extends Promise<BuildOutputs> ? true : false = true
  expect([config, outputs]).toEqual([true, true])
})

test("the programmatic API refuses a bad port before it starts anything", async () => {
  await expect(kit.createDevServer({ port: -1 })).rejects.toThrow(
    "hamur/kit: createDevServer() port must be an integer from 0 to 65535 (got -1)",
  )
  await expect(kit.previewHamur({ port: 1.5 })).rejects.toThrow(
    "hamur/kit: previewHamur() port must be an integer from 0 to 65535 (got 1.5)",
  )
})

test("buildHamur refuses an unknown analyze mode and still calls the close hook once", async () => {
  const called: string[] = []
  const hamur = { hooks: { callHook: async (name: string) => void called.push(name) } } as unknown as HamurContext
  await expect(kit.buildHamur(hamur, { analyze: "pdf" as "html" })).rejects.toThrow(
    'hamur/kit: buildHamur() analyze must be "text", "html" or "json" (got "pdf")',
  )
  expect(called).toEqual(["close"])
})
