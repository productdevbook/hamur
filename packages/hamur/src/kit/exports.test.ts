import { expect, test } from "bun:test"
import * as kit from "hamur/kit"
import {
  useHamur,
  type BuildOutputs,
  type DiagnosticRow,
  type DiagnosticText,
  type DiagnosticValues,
  type HamurContext,
  type ResolvedConfig,
} from "hamur/kit"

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

test("createDevServer names each override its own process would lose", async () => {
  const overrides = { hooks: { "build:before": () => {} }, importProtection: { client: { deny: [/secret/] } } }
  await expect(kit.createDevServer({ overrides })).rejects.toThrow(
    "hamur/kit: createDevServer() overrides.hooks.build:before, overrides.importProtection.client.deny[0] cannot be handed to the dev server",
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

test("hamur/kit's diagnostic and DiagnosticError take a package's text constant, whose code is not in Hamur's table", () => {
  const HAMUR_E4610 = { code: "HAMUR_E4610", message: "{name} must be used inside a Hamur app" } as const
  const values: DiagnosticValues<typeof HAMUR_E4610> = { name: "injectRoute()" }
  const line =
    "HAMUR_E4610 injectRoute() must be used inside a Hamur app; see https://server.hamur.dev/errors/HAMUR_E4610"
  expect(kit.diagnostic(HAMUR_E4610, values)).toBe(line)
  const error = new kit.DiagnosticError(HAMUR_E4610, values)
  const code: DiagnosticText["code"] = error.code
  expect([code, error.text, error.message]).toEqual([
    "HAMUR_E4610",
    "injectRoute() must be used inside a Hamur app",
    line,
  ])
  const PACKAGE_CODE = { code: "HAMUR_W5299", message: "The blob test is slow" } as const satisfies DiagnosticText
  expect(kit.diagnostic(PACKAGE_CODE, {})).toBe(
    "HAMUR_W5299 The blob test is slow; see https://server.hamur.dev/errors/HAMUR_W5299",
  )
  const row: DiagnosticRow = { title: "A row", cause: "The cause.", fix: "The fix." }
  expect(Object.keys(row)).toEqual(["title", "cause", "fix"])
})
