import { afterEach, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { loadConfig } from "../config/load.ts"
import type { HamurContext } from "../build/context.ts"
import { builtPreset } from "../cli/commands/preview.ts"
import { definePreset, type PresetInput } from "./define.ts"
import { getPreset, presetSource, runsOn, runtimeName, type PresetFeatures } from "./index.ts"
import { checkPreset } from "./check.ts"
import type { StorageMount } from "../config/types.ts"
import {
  azureBlob,
  cloudflareKV,
  fs,
  github,
  http,
  memory,
  nullDriver,
  planetscale,
  redis,
  s3,
  sqlite,
} from "../storage/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const PAGES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
  "public/robots.txt": "User-agent: *\n",
}

const FEATURES: PresetFeatures = {
  websockets: "unsupported",
  pubsub: "unsupported",
  streaming: "stable",
  metrics: "unsupported",
  imageTransforms: "unsupported",
  envSecrets: "stable",
  durableObjects: "unsupported",
}

function echoPreset({
  name = "echo",
  entry = `fileURLToPath(new URL("../node_modules/hamur/src/presets/bun.ts", import.meta.url))`,
  extra = "",
  features = FEATURES,
}: { name?: string; entry?: string | false; extra?: string; features?: PresetFeatures } = {}): string {
  return `import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { definePreset } from "hamur/kit";

export default definePreset({
  name: ${JSON.stringify(name)},
  runtime: "bun",
  serverTarget: "bun",
  lifetime: "process",
  startup: "load",
  ownsProcess: true,
  ${entry === false ? "" : `entry: ${entry},`}
  serveStatic: true,
  features: ${JSON.stringify(features)},${extra}
  async finalize(ctx) {
    await writeFile(join(ctx.options.outputDir, "echo.json"), JSON.stringify({ entry: ctx.serverEntry, publicFiles: ctx.publicFiles, prerendered: ctx.prerendered, routeRules: Object.keys(ctx.routeRules), functions: ctx.functions }));
  },
});
`
}

const CONFIG = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "./presets/echo.ts", routeRules: { "/about": { prerender: true }, "/api/**": { function: { maxDuration: 30 } } } }));`

async function app(files: Record<string, string>, config = CONFIG): Promise<FakeApp> {
  const created = await createApp({ ...PAGES, ...files }, config)
  apps.push(created)
  return created
}

describe("a preset from a path", () => {
  test("./presets/echo.ts written with definePreset builds the app, and finalize(ctx) lists the entry, public files, prerendered pages, rules and functions", async () => {
    const created = await app({ "presets/echo.ts": echoPreset() })
    const hamur = await createContext({ rootDir: created.root })
    expect(hamur.options.preset).toBe("echo")
    await build(hamur)
    const echo = await Bun.file(join(created.root, ".output/echo.json")).json()
    expect(echo.entry).toBe(join(created.root, ".output/server/index.mjs"))
    expect(await Bun.file(echo.entry).exists()).toBe(true)
    expect(echo.prerendered.map((page: { path: string }) => page.path)).toEqual(["/about"])
    expect(echo.publicFiles).toContain(echo.prerendered[0].file)
    expect(echo.publicFiles).toContain("robots.txt")
    expect(echo.publicFiles).toEqual([...echo.publicFiles].sort())
    expect(echo.routeRules).toEqual(expect.arrayContaining(["/about", "/api/**"]))
    expect(echo.functions).toEqual([
      { hash: expect.stringMatching(/^[0-9a-f]{8}$/), setting: { maxDuration: 30 }, patterns: ["/api/**"] },
    ])
    const info = await Bun.file(join(created.root, ".output/hamur.json")).json()
    expect(info.preset).toBe("echo")
    expect(info.presetSource).toBe("./presets/echo.ts")
  }, 60_000)

  test("a preset of your own with runtime static is static to runtimeName and runsOn", async () => {
    const source = echoPreset({ name: "echo-static" }).replace('runtime: "bun"', 'runtime: "static"')
    const created = await app({ "presets/echo.ts": source })
    const hamur = await createContext({ rootDir: created.root })
    expect(hamur.options.preset).toBe("echo-static")
    expect(runtimeName("echo-static")).toBe("static")
    expect(runsOn(["static"], "echo-static")).toBe(true)
  })

  test("hamur preview loads the preset again from presetSource of hamur.json, in a process that never loaded it", async () => {
    const created = await app(
      { "presets/echo.ts": echoPreset({ name: "echo-preview" }) },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
    )
    expect(() => getPreset("echo-preview")).toThrow('Unknown preset "echo-preview"')
    const preset = await builtPreset(
      { preset: "echo-preview", presetSource: "./presets/echo.ts" },
      { preset: "bun", rootDir: created.root },
    )
    expect(preset.name).toBe("echo-preview")
    expect((await builtPreset({ preset: "node" }, { preset: "bun", rootDir: created.root })).name).toBe("node")
  })

  test("HAMUR_PRESET may name a path too, and the build records it as presetSource", async () => {
    const created = await app(
      { "presets/echo.ts": echoPreset({ name: "echo-env" }) },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
    )
    const saved = process.env.HAMUR_PRESET
    process.env.HAMUR_PRESET = "./presets/echo.ts"
    try {
      expect((await loadConfig({ rootDir: created.root })).preset).toBe("echo-env")
    } finally {
      if (saved === undefined) delete process.env.HAMUR_PRESET
      else process.env.HAMUR_PRESET = saved
    }
    expect(presetSource("echo-env")).toBe("./presets/echo.ts")
  })

  test("hamur generate keeps a loaded preset that prerenders, and takes static for one that does not", async () => {
    const prerendering = await app({
      "presets/echo.ts": echoPreset({ name: "echo-generate", extra: "\n  prerender: { crawl: true }," }),
    })
    expect((await loadConfig({ rootDir: prerendering.root, generate: true })).preset).toBe("echo-generate")
    const serving = await app({ "presets/echo.ts": echoPreset({ name: "echo-serving" }) })
    expect((await loadConfig({ rootDir: serving.root, generate: true })).preset).toBe("static")
  })

  test("the same preset without entry fails, naming the path", async () => {
    const created = await app({ "presets/echo.ts": echoPreset({ entry: false }) })
    await expect(loadConfig({ rootDir: created.root })).rejects.toThrow('Preset "./presets/echo.ts" has no entry')
  })

  test("a plain default export is checked the same way, and a path that does not load is named", async () => {
    const plain = await app({
      "presets/echo.ts": `export default { name: "plain", serverTarget: "bun", entry: "/x.ts" };`,
    })
    await expect(loadConfig({ rootDir: plain.root })).rejects.toThrow('Preset "./presets/echo.ts" has no runtime')
    const missing = await app(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "./presets/missing.ts" }));`,
    )
    await expect(loadConfig({ rootDir: missing.root })).rejects.toThrow(
      'Preset "./presets/missing.ts" failed to load: ',
    )
    const named = await app({ "presets/echo.ts": echoPreset({ name: "bun" }) })
    await expect(loadConfig({ rootDir: named.root })).rejects.toThrow(
      'Preset "./presets/echo.ts" is named "bun", which a built-in preset has; give it another name',
    )
  })
})

describe("a preset from a package", () => {
  test("a package name exporting a preset as its default export is loaded from rootDir", async () => {
    const created = await app(
      {
        "node_modules/hamur-preset-echo/package.json": JSON.stringify({
          name: "hamur-preset-echo",
          type: "module",
          exports: "./index.ts",
        }),
        "node_modules/hamur-preset-echo/index.ts": echoPreset({
          name: "echo-package",
          entry: `fileURLToPath(new URL("../hamur/src/presets/bun.ts", import.meta.url))`,
        }),
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "hamur-preset-echo" }));`,
    )
    expect((await loadConfig({ rootDir: created.root })).preset).toBe("echo-package")
    const preset = getPreset("echo-package")
    expect({
      runtime: preset.runtime,
      serverTarget: preset.serverTarget,
      publicDir: preset.publicDir,
      serveStatic: preset.serveStatic,
    }).toEqual({ runtime: "bun", serverTarget: "bun", publicDir: "public", serveStatic: true })
    expect(await Bun.file(preset.entry).exists()).toBe(true)
  })

  test("a name that is neither a preset, a path nor a package keeps the Unknown preset error of the build", async () => {
    const created = await app(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "nope" }));`,
    )
    const hamur = await createContext({ rootDir: created.root })
    expect(hamur.options.preset).toBe("nope")
    await expect(build(hamur)).rejects.toThrow('Unknown preset "nope". Known: bun, node, static')
  })
})

describe("features of a loaded preset", () => {
  test("a WebSocket door fails the build on a loaded preset whose websockets is unsupported", async () => {
    const created = await app({
      "presets/echo.ts": echoPreset(),
      "server/index.ts": `export { chat } from "./x.ts";\n`,
      "server/x.ts": `import { defineHandler } from "hamur/server";\nexport const chat = defineHandler({ route: "/ws/chat", websocket: { message(peer, m) { peer.send(m); } } });\n`,
    })
    await expect(build(await createContext({ rootDir: created.root }))).rejects.toThrow(
      new Error("WebSockets are not supported by the echo preset (server/x.ts#chat)"),
    )
  })
})

describe("definePreset", () => {
  const base: PresetInput = {
    name: "mine",
    runtime: "mine",
    serverTarget: "node",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    entry: "/entry.ts",
    features: FEATURES,
  }
  const without = (field: string) =>
    Object.fromEntries(Object.entries(base).filter(([key]) => key !== field)) as unknown as PresetInput

  test('returns the preset with publicDir "public" and serveStatic false unless set', () => {
    expect(definePreset(base)).toEqual({ ...base, publicDir: "public", serveStatic: false })
    expect(definePreset({ ...base, publicDir: "static", serveStatic: true })).toMatchObject({
      publicDir: "static",
      serveStatic: true,
    })
  })

  test('each required field missing throws Preset "<name>" has no <field>', () => {
    for (const field of ["serverTarget", "entry", "runtime", "lifetime", "startup", "ownsProcess", "features"]) {
      expect(() => definePreset(without(field))).toThrow(`Preset "mine" has no ${field}`)
    }
    expect(() => definePreset(without("name"))).toThrow("Preset has no name")
  })

  test("a relative entry is refused, pointing to fileURLToPath", async () => {
    expect(() => definePreset({ ...base, entry: "./entry.ts" })).toThrow(
      'Preset "mine" entry must be an absolute path (got "./entry.ts"); use fileURLToPath(new URL("./entry.ts", import.meta.url))',
    )
    const created = await app({ "presets/echo.ts": echoPreset({ entry: JSON.stringify("./entry.ts") }) })
    await expect(loadConfig({ rootDir: created.root })).rejects.toThrow(
      'Preset "./presets/echo.ts" entry must be an absolute path (got "./entry.ts")',
    )
  })

  test("a bad value names the field and what it takes, and detect is refused", () => {
    expect(() => definePreset({ ...base, serverTarget: "deno" as never })).toThrow(
      'Preset "mine" serverTarget must be "bun", "node" or "browser" (got "deno")',
    )
    expect(() => definePreset({ ...base, lifetime: "forever" as never })).toThrow(
      'Preset "mine" lifetime must be "process" or "request" (got "forever")',
    )
    expect(() => definePreset({ ...base, startup: "boot" as never })).toThrow(
      'Preset "mine" startup must be "load" or "request" (got "boot")',
    )
    expect(() => definePreset({ ...base, ownsProcess: "yes" as never })).toThrow(
      'Preset "mine" ownsProcess must be a boolean (got "yes")',
    )
    expect(() => definePreset({ ...base, features: { ...FEATURES, imageTransforms: "maybe" as never } })).toThrow(
      'Preset "mine" features.imageTransforms must be "stable", "experimental" or "unsupported" (got "maybe")',
    )
    expect(() => definePreset({ ...base, detect: () => true } as never)).toThrow(
      'Preset "mine" has detect: a preset outside Hamur is chosen by preset or --preset, never by the environment',
    )
  })
})

describe("checkPreset on a loaded preset", () => {
  const traits = (
    lifetime: "process" | "request",
    startup: "load" | "request",
    serverTarget: "bun" | "node" | "browser" = "node",
  ) =>
    definePreset({
      name: "mine",
      runtime: "mine",
      serverTarget,
      lifetime,
      startup,
      ownsProcess: false,
      entry: "/entry.ts",
      features: FEATURES,
    })
  const check = (
    preset: ReturnType<typeof traits>,
    options: { storage?: Record<string, StorageMount>; runOnStart?: string[] },
  ) =>
    checkPreset(
      {
        options: {
          rootDir: "/",
          storage: options.storage ?? {},
          routeRules: {},
          scheduledTasks: {},
          tasks: { runOnStart: options.runOnStart ?? [] },
        },
        serverRoutes: [],
      } as unknown as HamurContext,
      preset,
    )

  test("tasks.runOnStart is refused unless lifetime is process and startup load, as runOnStartLines writes it", async () => {
    await check(traits("process", "load"), { runOnStart: ["db:seed"] })
    for (const [lifetime, startup] of [
      ["request", "load"],
      ["process", "request"],
      ["request", "request"],
    ] as const) {
      await expect(check(traits(lifetime, startup), { runOnStart: ["db:seed"] })).rejects.toThrow(
        `tasks.runOnStart is not supported on the "mine" preset: it runs only with lifetime "process" and startup "load" (this preset has lifetime "${lifetime}", startup "${startup}"); run the task from the deploy step with hamur task run --prod`,
      )
    }
  })

  test("the drivers that run everywhere run on it, and fs, sqlite, redis and the platform drivers follow its traits", async () => {
    const everywhere = {
      memory: memory(),
      s3: s3(),
      http: http({ base: "http://x" }),
      null: nullDriver(),
      github: github({ repo: "o/r" }),
      planetscale: planetscale({ url: "https://u:p@h" }),
      "azure-blob": azureBlob({ containerName: "c" }),
    }
    await check(traits("request", "request", "browser"), { storage: everywhere })
    await check(traits("process", "load", "node"), {
      storage: { data: fs({ base: ".data" }), cache: redis() },
    })
    await check(traits("process", "load", "bun"), { storage: { db: sqlite({ path: "x" }) } })
    await expect(check(traits("process", "load", "browser"), { storage: { cache: redis() } })).rejects.toThrow(
      new Error(
        'Storage mount "cache" uses the "redis" driver, which the "mine" preset cannot run (it runs on: bun, node, cloudflare, cloudflare-pages, static)',
      ),
    )
    await expect(
      check(traits("request", "request", "node"), { storage: { data: fs({ base: ".data" }) } }),
    ).rejects.toThrow(
      'Storage mount "data" uses the "fs" driver, which the "mine" preset cannot run (it runs on: bun, node, static)',
    )
    await expect(check(traits("process", "load", "node"), { storage: { db: sqlite({ path: "x" }) } })).rejects.toThrow(
      'uses the "sqlite" driver, which the "mine" preset cannot run',
    )
    await expect(
      check(traits("request", "request", "node"), { storage: { kv: cloudflareKV({ binding: "KV" }) } }),
    ).rejects.toThrow('uses the "cloudflare-kv" driver, which the "mine" preset cannot run')
  })
})
