import { expect, test } from "bun:test"
import {
  createOptimizer,
  type SegmentAnalysis,
  type TransformModule,
  type TransformModulesOptions,
} from "@qwik.dev/core/optimizer"
import { RENDER_CONTEXTS } from "./segments.ts"

const PAGE = `import { component$, useSignal } from "@qwik.dev/core"
export default component$(() => {
  const count = useSignal(0)
  return <button onClick$={() => count.value++}>{count.value}</button>
})
`

type Used =
  | "input"
  | "srcDir"
  | "rootDir"
  | "entryStrategy"
  | "minify"
  | "sourceMaps"
  | "transpileTs"
  | "transpileJsx"
  | "explicitExtensions"
  | "preserveFilenames"
  | "mode"
  | "isServer"
  | "stripCtxName"
  | "regCtxName"
  | "stripEventHandlers"

const options = (isServer: boolean) =>
  ({
    input: [{ path: "app/pages/index.tsx", code: PAGE }],
    srcDir: "/app",
    rootDir: "/app",
    entryStrategy: { type: isServer ? "hoist" : "segment" },
    minify: "simplify",
    sourceMaps: false,
    transpileTs: true,
    transpileJsx: true,
    explicitExtensions: true,
    preserveFilenames: true,
    mode: "prod",
    isServer,
    stripCtxName: isServer ? ["useClient", "useBrowser", "useVisibleTask", "client", "browser", "event$"] : ["server"],
    regCtxName: isServer ? ["server"] : [],
    stripEventHandlers: isServer,
  }) satisfies Required<Pick<TransformModulesOptions, Used>>

const MODULE_FIELDS: Array<[keyof TransformModule, "string" | "boolean"]> = [
  ["path", "string"],
  ["isEntry", "boolean"],
  ["code", "string"],
]
const SEGMENT_FIELDS: Array<[keyof SegmentAnalysis, "string"]> = [
  ["name", "string"],
  ["ctxName", "string"],
  ["ctxKind", "string"],
  ["origin", "string"],
  ["hash", "string"],
  ["displayName", "string"],
]

test("createOptimizer() returns an optimizer with transformModules", async () => {
  expect(typeof createOptimizer, "createOptimizer").toBe("function")
  const optimizer = await createOptimizer()
  expect(typeof optimizer.transformModules, "Optimizer.transformModules").toBe("function")
})

test("transformModules' output keeps the fields the step reads, and an onClick$ still compiles to q-e:click", async () => {
  const optimizer = await createOptimizer()
  const client = await optimizer.transformModules(options(false))
  expect(Array.isArray(client.modules), "TransformOutput.modules").toBe(true)
  expect(Array.isArray(client.diagnostics), "TransformOutput.diagnostics").toBe(true)
  expect(client.diagnostics, "TransformOutput.diagnostics").toEqual([])
  for (const module of client.modules) {
    for (const [field, type] of MODULE_FIELDS) expect(typeof module[field], `TransformModule.${field}`).toBe(type)
    expect("segment" in module, "TransformModule.segment").toBe(true)
    expect("map" in module, "TransformModule.map").toBe(true)
  }
  const parent = client.modules.filter((module) => module.segment === null)
  expect(parent.length, "TransformModule.segment null on the parent").toBe(1)
  const segments = client.modules.filter((module) => module.segment !== null)
  expect(segments.length, "TransformModule.segment on each segment module").toBeGreaterThan(0)
  for (const module of segments) {
    expect(module.isEntry, "TransformModule.isEntry of a segment under segment").toBe(true)
    for (const [field, type] of SEGMENT_FIELDS)
      expect(typeof module.segment![field], `SegmentAnalysis.${field}`).toBe(type)
    expect(module.segment!.name, "SegmentAnalysis.name").toMatch(/^s_\w+$/)
    expect(module.path, "TransformModule.path").toStartWith("app/pages/index.tsx_")
  }
  expect(
    segments.some((module) => module.code.includes('"q-e:click"')),
    'the "q-e:click" attribute of an onClick$',
  ).toBe(true)
  const render = segments.find((module) => module.segment!.ctxName === "component$")
  expect(render, "the component$ segment's SegmentAnalysis.ctxName").toBeDefined()
  expect(render!.segment!.ctxKind, "SegmentAnalysis.ctxKind of a component$").toBe("function")
  expect(render!.segment!.parent, "SegmentAnalysis.parent of a top-level component$").toBe(null)
  const click = segments.find((module) => module.segment!.ctxKind === "eventHandler")
  expect(click, "SegmentAnalysis.ctxKind of an onClick$").toBeDefined()
  expect(click!.segment!.parent, "SegmentAnalysis.parent names the segment the handler was cut from").toBe(
    render!.segment!.name,
  )

  const server = await optimizer.transformModules(options(true))
  expect(server.diagnostics, "TransformOutput.diagnostics").toEqual([])
  const serverCode = server.modules.map((module) => module.code).join("\n")
  const serverSymbols = new Set([...serverCode.matchAll(/_noopQrl\("(s_\w+)"\)/g)].map((match) => match[1]))
  for (const module of segments)
    expect(serverSymbols.has(module.segment!.name), `_noopQrl("${module.segment!.name}") on the server`).toBe(true)
})

test("every render context the adapter reports render imports for is an export of @qwik.dev/core", async () => {
  const core = (await import("@qwik.dev/core")) as Record<string, unknown>
  for (const name of RENDER_CONTEXTS) expect(typeof core[name], name).toBe("function")
})

test("@qwik.dev/core still exports the internals the adapter's update and server read", async () => {
  const core = (await import("@qwik.dev/core")) as Record<string, unknown>
  for (const name of ["getClientManifest", "useOnDocument", "render"]) expect(typeof core[name], name).toBe("function")
  const internal = (await import("@qwik.dev/core/internal")) as Record<string, unknown>
  for (const name of ["_waitUntilRendered", "_getDomContainer", "_canSerialize"])
    expect(typeof internal[name], `@qwik.dev/core/internal ${name}`).toBe("function")
  expect(typeof internal._SERIALIZABLE_STATE, "@qwik.dev/core/internal _SERIALIZABLE_STATE").toBe("symbol")
  const global = globalThis as { __QWIK_MANIFEST__?: unknown }
  const before = global.__QWIK_MANIFEST__
  const manifest = { manifestHash: "00000000", mapping: {} }
  global.__QWIK_MANIFEST__ = manifest
  try {
    expect((core.getClientManifest as () => unknown)(), "getClientManifest reads globalThis.__QWIK_MANIFEST__").toBe(
      manifest,
    )
  } finally {
    global.__QWIK_MANIFEST__ = before
  }
})
