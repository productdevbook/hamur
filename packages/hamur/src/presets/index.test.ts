import { afterEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { addBuildLogSink, type LogRecord } from "../log/index.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { loadConfig } from "../config/load.ts"
import type { HamurContext } from "../build/context.ts"
import type { StorageMount } from "../config/types.ts"
import { defineStorageDriver, fs, memory, nullDriver, overlay, redis, s3, sqlite } from "../storage/index.ts"
import {
  BUILT_IN,
  DETECTION,
  getPreset,
  HOST_ALIASES,
  platformRefusal,
  PRESETS,
  runtimeName,
  SCHEDULE_PRESETS,
  selectPreset,
  STORAGE_PRESETS,
} from "./index.ts"
import { checkPreset } from "./check.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { MIN_NODE_MAJOR } from "../shared/runtimes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
const ENV_KEYS = ["HAMUR_PRESET", "VERCEL", "NETLIFY", "CF_PAGES", "WORKERS_CI"]
const saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]))

afterEach(async () => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function app(
  files: Record<string, string>,
  config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
): Promise<FakeApp> {
  const created = await createApp({ "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ...files }, config)
  apps.push(created)
  return created
}

describe("BUILT_IN", () => {
  test("every row states the same members, naming the preset that lacks one", () => {
    const lacking = BUILT_IN.flatMap((row) =>
      ["detect", "storage", "schedule", "checks"].filter((key) => !(key in row)).map((key) => `${row.name}: ${key}`),
    )
    expect(lacking).toEqual([])
  })
})

describe("selectPreset", () => {
  test("HAMUR_PRESET, then the first DETECTION row that matches, else bun", () => {
    expect(selectPreset({})).toBe("bun")
    expect(selectPreset({ VERCEL: "1" })).toBe("vercel")
    expect(selectPreset({ NETLIFY: "true" })).toBe("netlify")
    expect(selectPreset({ CF_PAGES: "1" })).toBe("cloudflare-pages")
    expect(selectPreset({ WORKERS_CI: "1" })).toBe("cloudflare")
    expect(selectPreset({ HAMUR_PRESET: "node", VERCEL: "1" })).toBe("node")
    expect(selectPreset({ HAMUR_PRESET: "", NETLIFY: "1" })).toBe("netlify")
    expect(selectPreset({ VERCEL: "" })).toBe("bun")
  })

  test("every row of DETECTION selects its preset from its marker", () => {
    const markers: Record<string, Record<string, string>> = {
      vercel: { VERCEL: "1" },
      netlify: { NETLIFY: "true" },
      cloudflare: { WORKERS_CI: "1" },
      "cloudflare-pages": { CF_PAGES: "1" },
      "aws-amplify": { AWS_APP_ID: "d1" },
      "azure-swa": { INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN: "t" },
      "firebase-app-hosting": { FIREBASE_APP_HOSTING: "1" },
      "edgeone-pages": { EO_PAGES_CI: "1" },
      zeabur: { ZEABUR: "1" },
      stormkit: { STORMKIT: "1" },
      zephyr: { ZEPHYR_AUTH_TOKEN: "x" },
      "github-pages": { GITHUB_PAGES: "true", GITHUB_ACTIONS: "true" },
      render: { RENDER: "true" },
      koyeb: { KOYEB_APP_NAME: "app" },
      heroku: { DYNO: "web.1" },
      cleavr: { CLEAVR: "1" },
      flightcontrol: { FLIGHTCONTROL: "1" },
      upsun: { PLATFORM_APPLICATION_NAME: "app" },
      zerops: { ZEROPS_PROJECT_ID: "p" },
      alwaysdata: { ALWAYSDATA_HTTPD_PORT: "8100" },
      digitalocean: { APP_PLATFORM: "1" },
      "cloud-run": { K_SERVICE: "svc" },
    }
    expect(DETECTION.map((row) => row.preset)).toEqual(Object.keys(markers))
    for (const [preset, env] of Object.entries(markers)) {
      expect(selectPreset(env)).toBe(preset)
      expect(selectPreset(Object.fromEntries(Object.keys(env).map((key) => [key, ""])))).toBe("bun")
    }
    expect(selectPreset({ GITHUB_PAGES: "true" })).toBe("bun")
    expect(selectPreset({ GITHUB_ACTIONS: "true" })).toBe("bun")
    expect(selectPreset({ ZEPHYR_AUTH_TOKEN: "" })).toBe("bun")
    expect(selectPreset({ NOT_ZEPHYR_X: "x" })).toBe("bun")
  })

  test("overlapping markers: the earlier row wins, platform presets before host aliases", () => {
    expect(selectPreset({ RENDER: "true", VERCEL: "1" })).toBe("vercel")
    expect(selectPreset({ K_SERVICE: "svc", FIREBASE_APP_HOSTING: "1" })).toBe("firebase-app-hosting")
    expect(selectPreset({ DYNO: "web.1", GITHUB_PAGES: "true", GITHUB_ACTIONS: "true" })).toBe("github-pages")
    expect(selectPreset({ K_SERVICE: "svc", RENDER: "true" })).toBe("render")
    expect(selectPreset({ APP_PLATFORM: "1", DYNO: "web.1" })).toBe("heroku")
    for (let index = 0; index < DETECTION.length; index++) {
      for (let later = index + 1; later < DETECTION.length; later++) {
        const env = (row: (typeof DETECTION)[number]) => ({
          [row.env.replace("*", "X")]: "1",
          ...(row.also ? { [row.also]: "1" } : {}),
        })
        expect(selectPreset({ ...env(DETECTION[later]!), ...env(DETECTION[index]!) })).toBe(DETECTION[index]!.preset)
      }
    }
  })

  test("a host alias name is the node preset with the alias set, and HAMUR_PRESET names it too", () => {
    expect(selectPreset({ RENDER: "true" })).toBe("render")
    expect(selectPreset({ HAMUR_PRESET: "heroku", VERCEL: "1" })).toBe("heroku")
    for (const row of DETECTION.slice(12)) {
      const preset = getPreset(row.preset)
      expect({ name: preset.name, alias: preset.alias, entry: preset.entry }).toEqual({
        name: "node",
        alias: row.preset,
        entry: getPreset("node").entry,
      })
      expect(runtimeName(row.preset)).toBe("node")
    }
    expect(getPreset("node").alias).toBeUndefined()
    expect(PRESETS.some((preset) => "detect" in preset)).toBe(false)
  })

  test("--preset heroku builds node, logs the host and the Procfile line, and hamur.json records the alias", async () => {
    const created = await app(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "heroku" }));`,
    )
    const records: LogRecord[] = []
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    try {
      expect((await loadConfig({ rootDir: created.root })).preset).toBe("heroku")
      await build(await createContext({ rootDir: created.root }))
    } finally {
      remove()
    }
    const messages = records.map((record) => String(record.msg))
    expect(messages).toContain("Building for node, host heroku")
    expect(messages).toContain("Add to Procfile: web: node .output/server/index.mjs")
    const info = await Bun.file(join(created.root, ".output/hamur.json")).json()
    expect({ preset: info.preset, alias: info.alias }).toEqual({ preset: "node", alias: "heroku" })
  }, 60_000)

  test("--preset, then config, then HAMUR_PRESET, then the table, through loadConfig", async () => {
    const plain = await app({})
    const configured = await app(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node" }));`,
    )
    process.env.VERCEL = "1"
    expect((await loadConfig({ rootDir: plain.root })).preset).toBe("vercel")
    process.env.HAMUR_PRESET = "netlify"
    expect((await loadConfig({ rootDir: plain.root })).preset).toBe("netlify")
    expect((await loadConfig({ rootDir: configured.root })).preset).toBe("node")
    expect((await loadConfig({ rootDir: configured.root, overrides: { preset: "static" } })).preset).toBe("static")
    delete process.env.HAMUR_PRESET
    delete process.env.VERCEL
    expect((await loadConfig({ rootDir: plain.root })).preset).toBe("bun")
  })

  test("every preset has the preset fields and getPreset names the known ones", async () => {
    for (const preset of PRESETS) {
      expect(["bun", "node", "browser"]).toContain(preset.serverTarget)
      expect(preset.publicDir).toBe("public")
      expect(await Bun.file(preset.entry).exists()).toBe(true)
      expect(typeof preset.runtime === "string" && preset.runtime.length > 0).toBe(true)
      expect(["process", "request"]).toContain(preset.lifetime)
      expect(["load", "request"]).toContain(preset.startup)
      expect(typeof preset.ownsProcess).toBe("boolean")
    }
    for (const row of DETECTION.slice(12)) {
      const { runtime, lifetime, startup, ownsProcess } = getPreset(row.preset)
      expect({ runtime, lifetime, startup, ownsProcess }).toEqual({
        runtime: "node",
        lifetime: "process",
        startup: "load",
        ownsProcess: true,
      })
    }
    expect(PRESETS.map((preset) => preset.name)).toEqual([
      "bun",
      "node",
      "static",
      "vercel",
      "vercel-static",
      "netlify",
      "netlify-static",
      "netlify-edge",
      "cloudflare",
      "cloudflare-pages",
      "cloudflare-pages-static",
      "cloudflare-static",
      "standard",
      "node-middleware",
      "aws-lambda",
      "lambda-edge",
      "aws-amplify",
      "azure-swa",
      "azure-functions",
      "edgeone-pages",
      "zeabur",
      "zeabur-static",
      "stormkit",
      "zephyr",
      "firebase-app-hosting",
      "iis-node",
      "iis-handler",
      "github-pages",
      "gitlab-pages",
      "bun-compile",
    ])
    expect(() => getPreset("nope")).toThrow(
      'HAMUR_E2131 Unknown preset "nope". Known: bun, node, static, vercel, vercel-static, netlify, netlify-static, netlify-edge, cloudflare, cloudflare-pages, cloudflare-pages-static, cloudflare-static, standard, node-middleware, aws-lambda, lambda-edge, aws-amplify, azure-swa, azure-functions, edgeone-pages, zeabur, zeabur-static, stormkit, zephyr, firebase-app-hosting, iis-node, iis-handler, github-pages, gitlab-pages, bun-compile, render, koyeb, heroku, cleavr, flightcontrol, upsun, zerops, alwaysdata, digitalocean, cloud-run',
    )
  })
})

describe("the rows of BUILT_IN", () => {
  test("every row states the same members, and the lists derived from them are the ones the presets ran on", () => {
    for (const row of BUILT_IN) {
      const missing = ["detect", "storage", "schedule"].filter((member) => !(member in row))
      expect({ preset: row.name, missing }).toEqual({ preset: row.name, missing: [] })
    }
    for (const preset of PRESETS)
      expect(["detect", "storage", "schedule"].some((member) => member in preset)).toBe(false)
    expect(SCHEDULE_PRESETS).toEqual(["bun", "node", "vercel", "netlify", "cloudflare"])
    expect(STORAGE_PRESETS.fs).toEqual(["bun", "node", "static"])
    expect(STORAGE_PRESETS.redis).toEqual(["bun", "node", "cloudflare", "cloudflare-pages", "static"])
    expect(STORAGE_PRESETS.sqlite).toEqual(["bun", "static"])
    expect(STORAGE_PRESETS["vercel-blob"]).toEqual(["vercel", "vercel-edge"])
    expect(STORAGE_PRESETS["vercel-runtime-cache"]).toEqual(["vercel"])
    expect(STORAGE_PRESETS["cloudflare-kv"]).toEqual(["cloudflare", "cloudflare-pages"])
    expect(STORAGE_PRESETS["netlify-blobs"]).toEqual(["netlify"])
    expect(STORAGE_PRESETS.memory).toContain("vercel-edge")
  })
})

describe("a preset whose platform offers no stable Node that Hamur runs on", () => {
  const REFUSED = [...PRESETS.map(({ name }) => name), ...HOST_ALIASES].flatMap((name) => {
    const refused = platformRefusal(name)
    return refused ? [{ name, refused }] : []
  })
  const markers = (name: string) => DETECTION.filter((row) => row.preset === name).map((row) => row.env)

  const refusal = async (rootDir: string, overrides?: { preset: string }) => {
    const error = await build(await createContext({ rootDir, overrides })).then(
      () => undefined,
      (reason) => reason as Error,
    )
    expect(await readdir(join(rootDir, ".output")).catch(() => [])).toEqual([])
    return error?.message
  }

  test("each one's newest Node is below the minimum, and the preset itself does not carry the refusal", () => {
    expect(REFUSED.map(({ name }) => name)).toEqual([
      "aws-amplify",
      "azure-swa",
      "edgeone-pages",
      "zeabur",
      "stormkit",
      "koyeb",
      "cleavr",
      "flightcontrol",
    ])
    for (const { name, refused } of REFUSED) {
      expect([name, (refused.newest ?? 0) < MIN_NODE_MAJOR]).toEqual([name, true])
      expect([name, "refused" in getPreset(name)]).toEqual([name, false])
    }
  })

  test("the build stops with one error before it writes, named by --preset or found in the environment", async () => {
    for (const { name, refused } of REFUSED) {
      const { platform, newest, source, instead } = refused
      const known = newest ? `its newest is Node ${newest}` : "it states none for its functions"
      const message = diagnostic(
        "HAMUR_E2489",
        `The "${name}" preset is refused: ${platform} offers no stable Node 26 (${known}, ${source}), and Hamur's server needs Node 26 or newer. ${instead}`,
      )
      const created = await app({})
      expect(await refusal(created.root, { preset: name })).toBe(message)
      expect(markers(name)).toHaveLength(1)
      const [env] = markers(name) as [string]
      process.env[env] = "1"
      try {
        expect((await loadConfig({ rootDir: created.root })).preset).toBe(name)
        expect(await refusal(created.root)).toBe(message)
      } finally {
        delete process.env[env]
      }
    }
  }, 60_000)

  test("hamur generate builds the static preset there", async () => {
    const created = await app({})
    process.env.AWS_APP_ID = "d1"
    try {
      const hamur = await createContext({ rootDir: created.root, generate: true })
      expect(hamur.options.preset).toBe("static")
      await build(hamur)
    } finally {
      delete process.env.AWS_APP_ID
    }
    expect(await Bun.file(join(created.root, ".output/public/index.html")).exists()).toBe(true)
  }, 60_000)
})

describe("build checks", () => {
  const ws = {
    "server/index.ts": `export { chat } from "./x.ts";\n`,
    "server/x.ts": `import { defineHandler } from ${JSON.stringify(join(import.meta.dir, "../server/index.ts"))};\nexport const chat = defineHandler({ route: "/ws/chat", websocket: { message(peer, m) { peer.send(m); } } });`,
  }

  test("a WebSocket door fails the netlify build, naming the preset and the door's file and export", async () => {
    const created = await app(
      ws,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "netlify" }));`,
    )
    const hamur = await createContext({ rootDir: created.root })
    await expect(build(hamur)).rejects.toThrow(
      new Error("WebSockets are not supported by the netlify preset (server/x.ts#chat)"),
    )
  })

  test("server.pubsub fails the build on every preset but bun, static included, naming the preset", async () => {
    for (const preset of ["node", "static"]) {
      const created = await app(
        {},
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, server: { pubsub: { driver: "redis" } } }));`,
      )
      await expect(build(await createContext({ rootDir: created.root }))).rejects.toThrow(
        `server.pubsub needs Bun.redis, which the "${preset}" preset cannot run (it runs on: bun)`,
      )
    }
    const bun = await app(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", server: { pubsub: { driver: "redis" } } }));`,
    )
    await build(await createContext({ rootDir: bun.root }))
  })

  test("a storage driver the preset cannot run fails the build, naming the mount", async () => {
    const created = await app(
      {},
      `import { fs } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", storage: { data: fs({ base: ".data" }) } }));`,
    )
    const hamur = await createContext({ rootDir: created.root })
    await expect(build(hamur)).rejects.toThrow(
      'Storage mount "data" uses the "fs" driver, which the "cloudflare" preset cannot run (it runs on: bun, node, static)',
    )
  })

  test("the layers of an overlay mount are checked against the preset, naming the layer", async () => {
    const check = (storage: Record<string, StorageMount>, preset: string) =>
      checkPreset(
        {
          options: { rootDir: "/", storage, routeRules: {}, scheduledTasks: {}, tasks: { runOnStart: [] } },
          serverRoutes: [],
        } as unknown as HamurContext,
        getPreset(preset),
      )
    const nested = overlay({ layers: [memory(), overlay({ layers: [sqlite({ path: "x" }), nullDriver()] })] })
    await check({ cache: nested }, "bun")
    await expect(check({ cache: nested }, "cloudflare")).rejects.toThrow(
      'Storage mount "cache" layer 2.1 uses the "sqlite" driver, which the "cloudflare" preset cannot run (it runs on: bun, static)',
    )
    await check({ cache: overlay({ layers: [memory(), nullDriver()] }) }, "vercel")
  })

  test('redis and sqlite run on vercel with vercel.runtime "bun" and are refused with "node"', async () => {
    const mounts: Record<string, StorageMount> = {
      redis: redis(),
      sqlite: sqlite({ path: "x" }),
      s3: s3(),
      fs: fs({ base: "x" }),
    }
    const check = (driver: string, runtime: string) =>
      checkPreset(
        {
          options: {
            rootDir: "/",
            storage: { data: mounts[driver] },
            routeRules: {},
            scheduledTasks: {},
            tasks: { runOnStart: [] },
            vercel: { runtime },
          },
          serverRoutes: [],
        } as unknown as HamurContext,
        getPreset("vercel"),
      )
    for (const driver of ["redis", "sqlite"]) {
      await check(driver, "bun")
      await expect(check(driver, "node")).rejects.toThrow(
        `Storage mount "data" uses the "${driver}" driver, which the "vercel" preset cannot run (it runs on: `,
      )
    }
    await check("s3", "node")
    await expect(check("fs", "bun")).rejects.toThrow('uses the "fs" driver')
  })

  test("a defineStorageDriver mount is refused on a preset outside its presets, with the built-in message", async () => {
    const mine = defineStorageDriver({ driver: "/app/drivers/mine.ts", presets: ["bun", "node"] })
    const hamur = {
      options: {
        rootDir: "/app",
        storage: { data: mine({}) },
        routeRules: {},
        scheduledTasks: {},
        tasks: { runOnStart: [] },
      },
      serverRoutes: [],
    } as unknown as HamurContext
    await checkPreset(hamur, getPreset("node"))
    await expect(checkPreset(hamur, getPreset("cloudflare"))).rejects.toThrow(
      'Storage mount "data" uses the "./drivers/mine.ts" driver, which the "cloudflare" preset cannot run (it runs on: bun, node)',
    )
  })

  test("checkPreset refuses, on every preset, a proxy whose ** could choose the upstream and a redirect with a scheme but no //", async () => {
    const check = (preset: (typeof PRESETS)[number], routeRules: Record<string, unknown>) =>
      checkPreset(
        {
          options: { rootDir: "/", storage: {}, scheduledTasks: {}, tasks: { runOnStart: [] }, bunCompile: {} },
          routeRules,
          serverRoutes: [],
        } as unknown as HamurContext,
        preset,
        true,
      )
    for (const preset of PRESETS) {
      for (const to of [
        "https://a.b**",
        "**",
        "/**",
        "https://**",
        "//api.internal**",
        "\\\\api.internal**",
        "/\\api.internal**",
        "\\/api.internal**",
        " //api.internal**",
      ]) {
        await expect(check(preset, { "/px/**": { proxy: to } })).rejects.toThrow(
          `Route rule "/px/**" proxy: Proxy target ${JSON.stringify(to)}`,
        )
      }
      await expect(check(preset, { "/px/**": { proxy: "**" } })).rejects.toThrow(
        "so the request would choose the upstream; put a host before **",
      )
      await check(preset, {
        "/px/**": { proxy: "https://a.b/**" },
        "/py/**": { proxy: "https://a.b/v1/**?token=x" },
        "/pz": { proxy: "https://a.b" },
        "/pr/**": { proxy: "//a.b/**" },
      })
      await expect(check(preset, { "/x": { redirect: "http:evil.com" } })).rejects.toThrow(
        'Route rule "/x" redirect: Redirect target "http:evil.com" has a scheme but no "//"',
      )
      await expect(check(preset, { "/a": { rewrite: "https://example.com/x" } })).rejects.toThrow(
        'Route rule "/a" rewrite: rewrite target must be an app path; use a proxy rule for https://example.com/x',
      )
      await expect(check(preset, { "/a": { rewrite: "//example.com/x" } })).rejects.toThrow(
        'Route rule "/a" rewrite: rewrite target must be an app path; use a proxy rule for //example.com/x',
      )
      await check(preset, { "/old/**": { rewrite: "/new/**" } })
    }
  })

  test('every preset builds a prerender: "shell" rule, static too: its shell is the written file', async () => {
    const routeRules = {
      "/offer": { prerender: "shell" },
      "/x": [{ when: { has: [{ type: "header", key: "x-a" }] }, prerender: "shell" }],
    }
    const check = (preset: string) =>
      checkPreset(
        {
          options: { rootDir: "/", storage: {}, scheduledTasks: {}, tasks: { runOnStart: [] }, bunCompile: {} },
          routeRules,
          serverRoutes: [],
        } as unknown as HamurContext,
        getPreset(preset),
      )
    for (const preset of ["static", "bun", "node", "vercel", "netlify", "cloudflare"]) await check(preset)
  })

  test("scheduledTasks fails the build on a preset with no scheduler, naming the presets that run it", async () => {
    const check = (preset: string) =>
      checkPreset(
        {
          options: {
            rootDir: "/",
            storage: {},
            routeRules: {},
            scheduledTasks: { "@daily": "report" },
            tasks: { runOnStart: [] },
          },
          serverRoutes: [],
        } as unknown as HamurContext,
        getPreset(preset),
      )
    await expect(check("static")).rejects.toThrow(
      'scheduledTasks is not supported on the "static" preset (it runs on: bun, node, vercel, netlify, cloudflare)',
    )
    await check("bun")
    await check("node")
    await check("vercel")
    await check("netlify")
    await check("cloudflare")
  })

  test("tasks.runOnStart fails the build on vercel and netlify pointing to hamur task run --prod, and on cloudflare pointing to tasks.http", async () => {
    const check = (preset: string) =>
      checkPreset(
        {
          options: {
            rootDir: "/",
            storage: {},
            routeRules: {},
            scheduledTasks: {},
            tasks: { runOnStart: ["db:seed"] },
          },
          serverRoutes: [],
        } as unknown as HamurContext,
        getPreset(preset),
      )
    for (const preset of ["vercel", "netlify"]) {
      await expect(check(preset)).rejects.toThrow(
        `tasks.runOnStart is not supported on the "${preset}" preset: a function has no server start; run the task from the deploy step with hamur task run --prod`,
      )
    }
    await expect(check("cloudflare")).rejects.toThrow(
      'tasks.runOnStart is not supported on the "cloudflare" preset: a worker has no server start; after deploy, run the task through tasks.http (POST /_hamur/tasks/<name>)',
    )
    for (const preset of ["bun", "node", "static"]) await check(preset)
  })

  test("on bun the same app builds and hamur.json names the preset", async () => {
    const created = await app(
      ws,
      `import { fs } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", storage: { data: fs({ base: ".data" }) } }));`,
    )
    const hamur = await createContext({ rootDir: created.root })
    await build(hamur)
    const info = await Bun.file(join(created.root, ".output/hamur.json")).json()
    expect(info.preset).toBe("bun")
    const entry = (await import(join(created.root, ".output/server/index.mjs"))).default
    expect(typeof entry.fetch).toBe("function")
    expect(typeof entry.websocket.message).toBe("function")
    const { idleTimeout, sendPings, backpressureLimit, closeOnBackpressureLimit, perMessageDeflate } = entry.websocket
    expect({ idleTimeout, sendPings, backpressureLimit, closeOnBackpressureLimit, perMessageDeflate }).toEqual({
      idleTimeout: 0,
      sendPings: false,
      backpressureLimit: 16 * 1024 * 1024,
      closeOnBackpressureLimit: true,
      perMessageDeflate: false,
    })
  })

  test("on cloudflare the build logs one line per socket route whose literal sets idleTimeout, ping, maxBackpressure or compress", async () => {
    const server = JSON.stringify(join(import.meta.dir, "../server/index.ts"))
    const created = await app(
      {
        "server/index.ts": `export { chat, plain, given } from "./chat.ts";\n`,
        "server/chat.ts": [
          `import { defineHandler } from ${server};`,
          `const hooks = { message(peer, m) { peer.send(m); } };`,
          `export const chat = defineHandler({ route: "/ws/chat", websocket: { compress: true, ping: 20, idleTimeout: 60, message(peer, m) { peer.send(m); } } });`,
          `export const plain = defineHandler({ route: "/ws/plain", websocket: { message(peer, m) { peer.send(m); } } });`,
          `export const given = defineHandler({ route: "/ws/given", websocket: hooks });`,
        ].join("\n"),
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    const records: LogRecord[] = []
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    try {
      await build(await createContext({ rootDir: created.root }))
    } finally {
      remove()
    }
    expect(records.map((record) => record.msg).filter((msg) => /^HAMUR_W\d{4} websocket /.test(String(msg)))).toEqual([
      diagnostic(
        "HAMUR_W2051",
        "websocket of /ws/given (server/chat.ts#given) is not an object literal the build can read; connectWebSocket treats it as raw frames: write schema in the literal",
      ),
      diagnostic(
        "HAMUR_W2052",
        "websocket idleTimeout, ping, compress of /ws/chat (server/chat.ts#chat) are ignored on the cloudflare preset: workerd decides them",
      ),
    ])
  }, 30_000)
})

describe("server.metrics on a preset without one long-lived process", () => {
  for (const preset of ["cloudflare", "vercel", "netlify", "static"]) {
    test(`${preset}: the build warns once and the server bundle holds no metrics code, even with a route that calls useMetrics()`, async () => {
      const created = await app(
        {
          "/api/hello": `import { useMetrics } from "hamur/server";\nexport default () => { useMetrics().counter("app.hello").add(1); return "ok"; };`,
        },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, server: { metrics: { prometheus: { token: "t" } } } }));`,
      )
      const records: LogRecord[] = []
      const remove = addBuildLogSink({ write: (record) => void records.push(record) })
      try {
        await build(await createContext({ rootDir: created.root }))
      } finally {
        remove()
      }
      const warning = diagnostic(
        "HAMUR_W2079",
        `server.metrics is ignored on the ${preset} preset: each request may run in another instance; use the platform's analytics`,
      )
      expect(records.filter((record) => record.msg === warning)).toHaveLength(1)
      const bundles: string[] = []
      for (const file of await readdir(join(created.root, ".output"), { recursive: true })) {
        if (/\.(m?js)$/.test(file)) bundles.push(await Bun.file(join(created.root, ".output", file)).text())
      }
      expect(bundles.length).toBeGreaterThan(0)
      for (const text of bundles) expect(text).not.toContain("http.server.request.duration")
    }, 30_000)
  }

  for (const preset of ["cloudflare", "vercel", "netlify"]) {
    test(`${preset}: with server.metrics.otlp set the build does not warn and the bundle holds the metrics code`, async () => {
      const created = await app(
        {},
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, server: { metrics: { otlp: {} } } }));`,
      )
      const records: LogRecord[] = []
      const remove = addBuildLogSink({ write: (record) => void records.push(record) })
      try {
        await build(await createContext({ rootDir: created.root }))
      } finally {
        remove()
      }
      expect(records.filter((record) => record.msg.startsWith("server.metrics"))).toEqual([])
      let found = false
      for (const file of await readdir(join(created.root, ".output"), { recursive: true })) {
        if (
          /\.(m?js)$/.test(file) &&
          (await Bun.file(join(created.root, ".output", file)).text()).includes("http.server.request.duration")
        )
          found = true
      }
      expect(found).toBe(true)
    }, 30_000)
  }

  test("static keeps the warning with server.metrics.otlp set", async () => {
    const created = await app(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", server: { metrics: { otlp: {} } } }));`,
    )
    const records: LogRecord[] = []
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    try {
      await build(await createContext({ rootDir: created.root }))
    } finally {
      remove()
    }
    expect(
      records.filter(
        (record) =>
          record.msg ===
          diagnostic(
            "HAMUR_W2079",
            "server.metrics is ignored on the static preset: each request may run in another instance; use the platform's analytics",
          ),
      ),
    ).toHaveLength(1)
  }, 30_000)

  test("bun and node build without the warning and their bundle has the request histogram", async () => {
    for (const preset of ["bun", "node"]) {
      const created = await app(
        {},
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, server: { metrics: true } }));`,
      )
      const records: LogRecord[] = []
      const remove = addBuildLogSink({ write: (record) => void records.push(record) })
      try {
        await build(await createContext({ rootDir: created.root }))
      } finally {
        remove()
      }
      expect(records.filter((record) => record.msg.startsWith("server.metrics"))).toEqual([])
      let found = false
      for (const file of await readdir(join(created.root, ".output/server"), { recursive: true })) {
        if (
          file.endsWith(".mjs") &&
          (await Bun.file(join(created.root, ".output/server", file)).text()).includes("http.server.request.duration")
        )
          found = true
      }
      expect(found).toBe(true)
    }
  }, 30_000)
})

describe("the build log of server.http2 and server.http3", () => {
  const SSL = ["HAMUR_SSL_KEY", "HAMUR_SSL_CERT"] as const
  const savedSsl = Object.fromEntries(SSL.map((key) => [key, process.env[key]]))
  afterEach(() => {
    for (const key of SSL) {
      if (savedSsl[key] === undefined) delete process.env[key]
      else process.env[key] = savedSsl[key]
    }
  })

  async function warnings(preset: string, server: string): Promise<string[]> {
    const created = await app(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", server: ${server} }));`,
    )
    const records: LogRecord[] = []
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    try {
      await checkPreset(await createContext({ rootDir: created.root }), getPreset(preset))
    } finally {
      remove()
    }
    return records.filter((record) => record.level === "warn").map((record) => record.msg)
  }

  test("every preset but bun and bun-compile says each key is read by the bun preset only, node included", async () => {
    for (const preset of ["node", "cloudflare"]) {
      expect(await warnings(preset, "{ http2: true, http3: true }")).toEqual([
        diagnostic("HAMUR_W2080", "server.http2 is read by the bun preset only"),
        diagnostic("HAMUR_W2080", "server.http3 is read by the bun preset only"),
      ])
    }
    expect(await warnings("node", "{ http2: true }")).toEqual([
      diagnostic("HAMUR_W2080", "server.http2 is read by the bun preset only"),
    ])
    expect(await warnings("bun-compile", "{ http2: true }")).toEqual([])
  }, 60_000)

  test("server.http3 without server.https warns unless the build's environment holds both variables", async () => {
    const warning = diagnostic(
      "HAMUR_W2083",
      "server.http3 needs TLS and server.https is not set; the server starts only with HAMUR_SSL_KEY and HAMUR_SSL_CERT set",
    )
    delete process.env.HAMUR_SSL_KEY
    delete process.env.HAMUR_SSL_CERT
    expect(await warnings("bun", "{ http3: true }")).toEqual([warning])
    expect(await warnings("bun-compile", "{ http3: true }")).toEqual([warning])
    process.env.HAMUR_SSL_KEY = "/tls/key.pem"
    expect(await warnings("bun", "{ http3: true }")).toEqual([warning])
    process.env.HAMUR_SSL_CERT = "/tls/cert.pem"
    expect(await warnings("bun", "{ http3: true }")).toEqual([])
    delete process.env.HAMUR_SSL_KEY
    delete process.env.HAMUR_SSL_CERT
    expect(await warnings("bun", "{ http3: true, https: { key: '/k', cert: '/c' } }")).toEqual([])
    expect(await warnings("bun", "{ http2: true }")).toEqual([])
  }, 60_000)
})
