import { expect, test } from "bun:test"
import type { ResolvedConfig, SourcemapMode, SourcemapSides } from "../config/types.ts"
import { validateConfig } from "../config/validate.ts"
import { definePreset, presetProblem } from "../presets/define.ts"
import { PRESETS, resolveServerSourcemap } from "../presets/index.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { clientSourcemap, resolveSourcemap, sourcemapWarning } from "./sourcemap.ts"

function options(
  sourcemap: SourcemapMode | SourcemapSides,
  preset = "bun",
  more: Partial<Pick<ResolvedConfig, "dev" | "vercel">> = {},
) {
  return { dev: false, preset, build: { sourcemap }, ...more } as Pick<
    ResolvedConfig,
    "dev" | "preset" | "build" | "vercel"
  >
}

const WITH = true
const WITHOUT = false

test.each([
  ["none", { client: "none", server: "none", serverSources: WITHOUT }],
  ["linked", { client: "linked", server: "linked", serverSources: WITH }],
  ["external", { client: "external", server: "linked", serverSources: WITH }],
] as const)('the string "%s" covers both bundles with sources, the server side never "external"', (value, expected) => {
  expect(resolveSourcemap(options(value))).toEqual(expected)
  expect(resolveSourcemap(options(value, "node"))).toEqual(expected)
})

test("the object sets each side; the client defaults to none and the server to the preset's", () => {
  expect(resolveSourcemap(options({ client: "external", server: "external", serverSources: true }))).toEqual({
    client: "external",
    server: "external",
    serverSources: WITH,
  })
  expect(resolveSourcemap(options({ client: "linked" }))).toEqual({
    client: "linked",
    server: "linked",
    serverSources: WITHOUT,
  })
  expect(resolveSourcemap(options({ client: "linked" }, "node"))).toEqual({
    client: "linked",
    server: "none",
    serverSources: WITHOUT,
  })
  expect(resolveSourcemap(options({ server: "linked" }, "node"))).toEqual({
    client: "none",
    server: "linked",
    serverSources: WITHOUT,
  })
  expect(resolveSourcemap(options({ server: "none" }))).toEqual({
    client: "none",
    server: "none",
    serverSources: WITHOUT,
  })
})

test("an unset key follows the preset: maps without sources on bun and cloudflare, none elsewhere", () => {
  for (const preset of PRESETS) {
    expect(resolveSourcemap(options({}, preset.name)), preset.name).toEqual({
      client: "none",
      server: preset.name === "bun" || preset.name === "cloudflare" ? "linked" : "none",
      serverSources: WITHOUT,
    })
  }
})

test("a static preset deploys no server, so it says so", () => {
  for (const preset of PRESETS.filter((candidate) => candidate.runtime === "static"))
    expect(resolveServerSourcemap(preset), preset.name).toEqual({ default: "none", ships: false })
})

test("serverSources alone turns the preset's maps on, with sources", () => {
  expect(resolveSourcemap(options({ serverSources: true }, "node"))).toEqual({
    client: "none",
    server: "linked",
    serverSources: WITH,
  })
  expect(resolveSourcemap(options({ serverSources: true }, "bun"))).toEqual({
    client: "none",
    server: "linked",
    serverSources: WITH,
  })
})

test("serverSources with server none is a load error and never reaches the resolver as maps with sources", () => {
  expect(validateConfig({ build: { sourcemap: { server: "none", serverSources: true } } } as never)).toEqual([
    'build.sourcemap.serverSources is true but build.sourcemap.server is "none"',
  ])
  expect(resolveSourcemap(options({ server: "none", serverSources: true }))).toEqual({
    client: "none",
    server: "none",
    serverSources: WITHOUT,
  })
})

test("dev always writes linked maps with sources on both sides, whatever the key holds", () => {
  for (const value of ["none", "external", {}, { client: "none", server: "none" }] as const)
    expect(resolveSourcemap(options(value, "node", { dev: true }))).toEqual({
      client: "linked",
      server: "linked",
      serverSources: WITH,
    })
})

test("the build of --debug-prerender sets the string linked, which keeps sources on a static preset too", () => {
  for (const preset of ["bun", "static", "node"])
    expect(resolveSourcemap(options("linked", preset))).toEqual({
      client: "linked",
      server: "linked",
      serverSources: WITH,
    })
  expect(sourcemapWarning(options("linked", "static"))).toBeUndefined()
})

test.each(["netlify-edge", "edgeone-pages", "zeabur", "stormkit", "bun-compile"])(
  "%s deploys no server maps: asked for them, it gets none and one warning",
  (preset) => {
    for (const [sourcemap, setting, value] of [
      ["linked", "build.sourcemap", '"linked"'],
      [{ server: "linked" }, "build.sourcemap.server", '"linked"'],
      [{ serverSources: true }, "build.sourcemap.serverSources", "true"],
    ] as const) {
      expect(resolveSourcemap(options(sourcemap, preset)).server).toBe("none")
      expect(resolveSourcemap(options(sourcemap, preset)).serverSources).toBe(WITHOUT)
      expect(sourcemapWarning(options(sourcemap, preset))).toBe(
        diagnostic(
          "HAMUR_W2124",
          `${setting} is ${value}, but the ${preset} preset deploys no server source maps; none are written`,
        ),
      )
    }
    expect(sourcemapWarning(options({}, preset))).toBeUndefined()
    expect(sourcemapWarning(options({ client: "linked" }, preset))).toBeUndefined()
    expect(resolveSourcemap(options({ client: "linked" }, preset)).client).toBe("linked")
  },
)

test("vercel copies the maps of its node and bun functions and writes none for the edge runtime", () => {
  for (const runtime of ["node", "bun", undefined] as const) {
    const vercel = (runtime ? { runtime } : {}) as ResolvedConfig["vercel"]
    expect(resolveSourcemap(options({ server: "linked" }, "vercel", { vercel })).server).toBe("linked")
    expect(resolveSourcemap(options({}, "vercel", { vercel })).server).toBe("none")
    expect(sourcemapWarning(options({ server: "linked" }, "vercel", { vercel }))).toBeUndefined()
  }
  const edge = { runtime: "edge" } as ResolvedConfig["vercel"]
  expect(resolveSourcemap(options({ server: "linked" }, "vercel", { vercel: edge })).server).toBe("none")
  expect(sourcemapWarning(options({ server: "linked" }, "vercel", { vercel: edge }))).toContain("HAMUR_W2124")
  expect(sourcemapWarning(options({}, "vercel", { vercel: edge }))).toBeUndefined()
})

test("the client mode needs no preset", () => {
  expect(clientSourcemap({ dev: false, build: { sourcemap: { client: "linked" } } } as never)).toBe("linked")
  expect(clientSourcemap({ dev: false, build: { sourcemap: "external" } } as never)).toBe("external")
  expect(clientSourcemap({ dev: false, build: { sourcemap: {} } } as never)).toBe("none")
  expect(clientSourcemap({ dev: true, build: { sourcemap: "none" } } as never)).toBe("linked")
})

test("the warning names what the app wrote", () => {
  const warning = (sourcemap: SourcemapMode | SourcemapSides) => sourcemapWarning(options(sourcemap, "zeabur"))
  const line = (setting: string, value: string) =>
    diagnostic(
      "HAMUR_W2124",
      `${setting} is ${value}, but the zeabur preset deploys no server source maps; none are written`,
    )
  expect(warning("linked")).toBe(line("build.sourcemap", '"linked"'))
  expect(warning("external")).toBe(line("build.sourcemap", '"external"'))
  expect(warning({ server: "external" })).toBe(line("build.sourcemap.server", '"external"'))
  expect(warning({ serverSources: true })).toBe(line("build.sourcemap.serverSources", "true"))
})

test("a serverSourcemap function that returns something else fails naming the preset", () => {
  const custom = definePreset({
    name: "custom",
    runtime: "custom",
    serverTarget: "node",
    lifetime: "process",
    startup: "load",
    ownsProcess: true,
    entry: "/x/entry.ts",
    features: PRESETS[0]!.features,
    serverSourcemap: (() => ({ default: "inline", ships: true })) as never,
  })
  expect(() => resolveServerSourcemap(custom)).toThrow(
    'Preset "custom" serverSourcemap must be { default: "none" | "linked", ships: boolean } or a function of the config',
  )
})

test("every built-in preset states its server source maps; one that does not gets none written and maps shipped", () => {
  for (const preset of PRESETS) expect(preset.serverSourcemap, preset.name).toBeDefined()
  const custom = definePreset({
    name: "custom",
    runtime: "custom",
    serverTarget: "node",
    lifetime: "process",
    startup: "load",
    ownsProcess: true,
    entry: "/x/entry.ts",
    features: PRESETS[0]!.features,
  })
  expect(resolveServerSourcemap(custom)).toEqual({ default: "none", ships: true })
})

test("a serverSourcemap that is not { default, ships } or a function breaks the preset contract", () => {
  const base = PRESETS.find((preset) => preset.name === "bun")!
  for (const bad of [
    null,
    {},
    { default: "inline", ships: true },
    { default: "none" },
    { default: "none", ships: "yes" },
  ])
    expect(presetProblem({ ...base, serverSourcemap: bad })).toContain("serverSourcemap must be")
  expect(presetProblem({ ...base, serverSourcemap: { default: "linked", ships: false } })).toBeUndefined()
  expect(presetProblem({ ...base, serverSourcemap: () => ({ default: "none", ships: true }) })).toBeUndefined()
})
