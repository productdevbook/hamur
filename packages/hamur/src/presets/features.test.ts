import { describe, expect, test } from "bun:test"
import type { HamurContext } from "../build/context.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { addBuildLogSink, type LogRecord } from "../log/index.ts"
import { definePreset, FEATURES, type PresetInput } from "./define.ts"
import {
  DETECTION,
  getPreset,
  PRESETS,
  resolveFeatures,
  runtimeName,
  STORAGE_PRESETS,
  type PresetFeatures,
} from "./index.ts"
import { checkPreset } from "./check.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { driverFile } from "../storage/built-in.ts"

/** The feature matrix as built (S stable, E experimental, - unsupported), in `FEATURES` order; node and cloudflare keep their WebSockets. */
const MATRIX: Record<string, string> = {
  bun: "S S S S S S -",
  "bun-compile": "S S S S S S -",
  node: "S - S S - S -",
  "iis-node": "- - S S - S -",
  "iis-handler": "- - S S - S -",
  "firebase-app-hosting": "- - S - - S -",
  "aws-amplify": "- - S - - S -",
  "node-middleware": "- - S - - E -",
  standard: "- - S - - E -",
  cloudflare: "S - S - - S S",
  "cloudflare-pages": "- - S - - S -",
  vercel: "- - S - - S -",
  netlify: "- - S - - S -",
  "netlify-edge": "- - S - - E -",
  "aws-lambda": "- - - - - S -",
  "lambda-edge": "- - - - - - -",
  "azure-swa": "- - - - - S -",
  "azure-functions": "- - - - - S -",
  "edgeone-pages": "- - E - - E -",
  zeabur: "- - E - - E -",
  stormkit: "- - - - - E -",
  zephyr: "- - E - - E -",
  static: "- - - - - - -",
  "vercel-static": "- - - - - - -",
  "netlify-static": "- - - - - - -",
  "cloudflare-pages-static": "- - - - - - -",
  "cloudflare-static": "- - - - - - -",
  "zeabur-static": "- - - - - - -",
  "github-pages": "- - - - - - -",
  "gitlab-pages": "- - - - - - -",
}

const CELL = { stable: "S", experimental: "E", unsupported: "-" } as const
const cells = (features: PresetFeatures) => FEATURES.map((feature) => CELL[features[feature]]).join(" ")
const config = (options: Record<string, unknown>) => options as unknown as ResolvedConfig
const ALIASES = DETECTION.slice(12).map((row) => row.preset)

describe("Preset.features", () => {
  test("every built-in preset has a row of the matrix, and a host alias takes node's but cloud-run has no metrics", () => {
    expect(Object.keys(MATRIX).sort()).toEqual(PRESETS.map((preset) => preset.name).sort())
    for (const preset of PRESETS)
      expect(`${preset.name}: ${cells(resolveFeatures(preset))}`).toBe(`${preset.name}: ${MATRIX[preset.name]}`)
    for (const alias of ALIASES)
      expect(`${alias}: ${cells(resolveFeatures(getPreset(alias)))}`).toBe(
        `${alias}: ${alias === "cloud-run" ? "S - S - - S -" : MATRIX.node}`,
      )
  })

  test("server.metrics warns with the existing text on the autoscaled hosts and not on a long-lived process", async () => {
    const warning = (name: string) =>
      diagnostic(
        "HAMUR_W2079",
        `server.metrics is ignored on the ${name} preset: each request may run in another instance; use the platform's analytics`,
      )
    for (const name of ["firebase-app-hosting", "aws-amplify"])
      expect(
        await warnings(() => checkPreset(context({ server: { metrics: true } }), getPreset(name), true)),
      ).toContain(warning(name))
    expect(await warnings(() => checkPreset(context({ server: { metrics: true } }), getPreset("cloud-run")))).toContain(
      warning("node"),
    )
    for (const name of ["iis-node", "iis-handler", "heroku"]) {
      const logged = await warnings(() => checkPreset(context({ server: { metrics: true } }), getPreset(name)))
      expect(logged.filter((message) => message.startsWith("HAMUR_W2079 server.metrics"))).toEqual([])
    }
  })

  test("vercel.runtime and awsLambda.streaming move the values that depend on them", () => {
    const vercel = getPreset("vercel")
    expect(cells(resolveFeatures(vercel, config({ vercel: { runtime: "bun" } })))).toBe("- - S - - S -")
    expect(cells(resolveFeatures(vercel, config({ vercel: { runtime: "edge" } })))).toBe("- - S - - E -")
    expect(resolveFeatures(vercel, config({ vercel: { runtime: "edge" } })).imageService).toBe("vercel")
    expect(resolveFeatures(getPreset("aws-lambda"), config({ awsLambda: { streaming: true } })).streaming).toBe(
      "stable",
    )
    expect(resolveFeatures(getPreset("aws-lambda"), config({ awsLambda: {} })).streaming).toBe("unsupported")
  })

  test("definePreset needs every feature, and a features function's result is checked when the build reads it", () => {
    const base: PresetInput = {
      name: "mine",
      runtime: "mine",
      serverTarget: "node",
      lifetime: "process",
      startup: "load",
      ownsProcess: true,
      entry: "/entry.ts",
      features: unsupported(),
    }
    const { pubsub, ...withoutPubsub } = unsupported()
    void pubsub
    expect(() => definePreset({ ...base, features: withoutPubsub as PresetFeatures })).toThrow(
      'Preset "mine" has no features.pubsub',
    )
    const bad = definePreset({ ...base, features: () => ({ ...unsupported(), metrics: "sometimes" as never }) })
    expect(() => resolveFeatures(bad, config({}))).toThrow(
      'Preset "mine" features.metrics must be "stable", "experimental" or "unsupported" (got "sometimes")',
    )
  })
})

function unsupported(): PresetFeatures {
  return Object.fromEntries(FEATURES.map((feature) => [feature, "unsupported"])) as unknown as PresetFeatures
}

function context(options: Record<string, unknown>, serverRoutes: unknown[] = []): HamurContext {
  return {
    options: {
      rootDir: "/",
      storage: {},
      routeRules: {},
      scheduledTasks: {},
      tasks: { runOnStart: [] },
      bunCompile: {},
      ...options,
    },
    serverRoutes,
  } as unknown as HamurContext
}

async function warnings(run: () => Promise<void>): Promise<string[]> {
  const records: LogRecord[] = []
  const remove = addBuildLogSink({ write: (record) => void records.push(record) })
  try {
    await run()
  } finally {
    remove()
  }
  return records.map((record) => record.msg)
}

describe("checkPreset against the features", () => {
  const preset = (features: Partial<PresetFeatures>) =>
    definePreset({
      name: "mine",
      runtime: "mine",
      serverTarget: "node",
      lifetime: "process",
      startup: "load",
      ownsProcess: true,
      entry: "/entry.ts",
      features: { ...unsupported(), ...features },
    })
  const socket = {
    path: "/ws/chat",
    file: "/server/x.ts",
    fn: { id: "a1", name: "chat", file: "/server/x.ts", export: "chat", raw: true, websocket: true },
  }

  test("an experimental feature the app uses warns and the build goes on", async () => {
    const logged = await warnings(() =>
      checkPreset(
        context({ server: { metrics: true } }, [socket]),
        preset({ websockets: "experimental", metrics: "experimental" }),
      ),
    )
    expect(logged).toContain(
      diagnostic("HAMUR_W2079", "WebSockets are experimental on the mine preset (server/x.ts#chat)"),
    )
    expect(logged).toContain(diagnostic("HAMUR_W2079", "server.metrics is experimental on the mine preset"))
  })

  test("an unsupported feature fails for websockets and warns for metrics, with the metrics text unchanged", async () => {
    await expect(checkPreset(context({}, [socket]), preset({}))).rejects.toThrow(
      new Error("WebSockets are not supported by the mine preset (server/x.ts#chat)"),
    )
    const logged = await warnings(() => checkPreset(context({ server: { metrics: true } }), preset({})))
    expect(logged).toContain(
      diagnostic(
        "HAMUR_W2079",
        "server.metrics is ignored on the mine preset: each request may run in another instance; use the platform's analytics",
      ),
    )
  })

  test("a stable feature says nothing", async () => {
    const logged = await warnings(() =>
      checkPreset(
        context({ server: { metrics: true } }, [socket]),
        preset({ websockets: "stable", metrics: "stable" }),
      ),
    )
    expect(logged.filter((message) => message.includes("mine preset"))).toEqual([])
  })

  test("a private env entry warns where the preset has no run-time environment or an experimental one", async () => {
    const env = {
      declarations: [{ name: "API_KEY", public: false, static: false, file: "/app/env.ts" }],
      staticValues: {},
    }
    const hamur = Object.assign(context({}), { env })
    expect(await warnings(() => checkPreset(hamur, getPreset("static")))).toContain(
      diagnostic("HAMUR_W2079", "private env variables need a run-time environment; the static preset has none"),
    )
    expect(await warnings(() => checkPreset(hamur, getPreset("standard")))).toContain(
      diagnostic("HAMUR_W2079", "private env variables are experimental on the standard preset"),
    )
    expect(
      (await warnings(() => checkPreset(hamur, getPreset("node")))).filter((message) =>
        message.startsWith("private env"),
      ),
    ).toEqual([])
  })
})

/** `STORAGE_PRESETS` and the decision of `checkPreset` before it changed, frozen: a name list per driver, a variant running where its `static` or `bun` base runs, and `redis`/`sqlite` added for `vercel.runtime: "bun"`. */
const OLD_EVERYWHERE = ["memory", "s3", "azure-blob", "planetscale", "overlay", "null", "github", "http"]
const OLD_STORAGE: Record<string, string[]> = {
  fs: ["bun", "node", "static"],
  redis: ["bun", "node", "cloudflare", "cloudflare-pages", "static"],
  sqlite: ["bun", "static"],
  "cloudflare-kv": ["cloudflare", "cloudflare-pages"],
  "cloudflare-r2": ["cloudflare", "cloudflare-pages"],
  "cloudflare-cache": ["cloudflare", "cloudflare-pages"],
  "netlify-blobs": ["netlify"],
  "vercel-blob": ["vercel", "vercel-edge"],
  "vercel-runtime-cache": ["vercel"],
}

function oldRuns(driver: string, target: string, vercelRuntime?: string): boolean {
  if (OLD_EVERYWHERE.includes(driver)) return true
  if (target === "vercel" && vercelRuntime === "bun" && (driver === "redis" || driver === "sqlite")) return true
  const list = OLD_STORAGE[driver]!
  const runtime = runtimeName(target)
  return list.includes(target) || ((runtime === "static" || runtime === "bun") && list.includes(runtime))
}

/** Pairs the trait rule runs and the lists refused: Node processes that are not named `node`. */
const WIDENED = ["fs", "redis"].flatMap((driver) =>
  ["node-middleware", "aws-amplify", "firebase-app-hosting", "iis-node", "iis-handler"].map(
    (preset) => `${driver} on ${preset}`,
  ),
)

describe("storage drivers by preset trait", () => {
  test("the trait rule refuses nothing the lists ran, on every preset, alias and vercel runtime, and runs more only on the frozen pairs", async () => {
    expect([...OLD_EVERYWHERE, ...Object.keys(OLD_STORAGE)].sort()).toEqual(Object.keys(STORAGE_PRESETS).sort())
    const cases: { name: string; target: string; runtime?: string }[] = [
      ...PRESETS.map((preset) => ({ name: preset.name, target: preset.name })),
      ...ALIASES.map((alias) => ({ name: alias, target: "node" })),
      { name: "vercel", target: "vercel", runtime: "bun" },
      { name: "vercel", target: "vercel-edge", runtime: "edge" },
    ]
    const refused: string[] = []
    const widened: string[] = []
    for (const { name, target, runtime } of cases) {
      for (const driver of Object.keys(STORAGE_PRESETS)) {
        const mount = { driver: driverFile(driver), options: {}, presets: STORAGE_PRESETS[driver]!, builtIn: driver }
        const options = { storage: { data: mount }, ...(runtime ? { vercel: { runtime } } : {}) }
        const runs = await checkPreset(context(options), getPreset(name), true).then(
          () => true,
          (error: Error) => !error.message.includes('Storage mount "data"'),
        )
        const before = oldRuns(driver, target, runtime)
        const label = `${driver} on ${name}${runtime ? ` (vercel.runtime ${runtime})` : ""}`
        if (before && !runs) refused.push(label)
        if (!before && runs) widened.push(label)
      }
    }
    expect(refused).toEqual([])
    expect(widened.sort()).toEqual(WIDENED.sort())
  })
})
