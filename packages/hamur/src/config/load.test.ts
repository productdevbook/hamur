import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createHead } from "../app/head.ts"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"
import { buildLogger, setBuildLogLevel } from "../log/index.ts"
import { wasSet } from "./explicit.ts"
import { loadConfig, openConfig } from "./load.ts"
import type { ConfigError } from "./errors.ts"
import type { ResolvedConfig, HamurConfig } from "./types.ts"
import { unknownKeyWarnings } from "./validate.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { defineStorageDriver, fs, memory, redis } from "../storage/index.ts"

const dirs: string[] = []
async function app(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-config-"))
  dirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    await mkdir(join(dir, name, ".."), { recursive: true })
    await writeFile(join(dir, name), content)
  }
  return dir
}
const pkg = (deps: Record<string, string>, key = "dependencies") => JSON.stringify({ [key]: deps })

const BUILD_OBSERVABILITY: Pick<
  ResolvedConfig["server"],
  | "logLevel"
  | "logFormat"
  | "logRedact"
  | "logOtlp"
  | "requestLog"
  | "requestIdHeader"
  | "tracing"
  | "metrics"
  | "serverTiming"
  | "clientReports"
  | "health"
  | "maintenance"
> = {
  logLevel: "info",
  logFormat: "json",
  logRedact: [],
  logOtlp: false,
  requestLog: false,
  requestIdHeader: "x-request-id",
  tracing: false,
  metrics: false,
  serverTiming: false,
  clientReports: false,
  health: false,
  maintenance: false,
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })))
})

test("build.envPrefix, experimental.envExpansion and a { runtimeConfig } secret fail at load, each naming its replacement", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  await expect(loadConfig({ rootDir: root, overrides: { build: { envPrefix: "PUBLIC_" } } } as never)).rejects.toThrow(
    "build.envPrefix was removed: declare the variable in app/env.ts with public: true and static: true, and read import.meta.env.<NAME>",
  )
  await expect(
    loadConfig({ rootDir: root, overrides: { experimental: { envExpansion: true } } } as never),
  ).rejects.toThrow('experimental.envExpansion was removed: write env("NAME") as the value')
  await expect(
    loadConfig({
      rootDir: root,
      overrides: { storage: { cache: { ...redis(), options: { url: { runtimeConfig: "redisUrl" } } } } } as never,
    }),
  ).rejects.toThrow('storage.cache.options.url: { runtimeConfig } was removed; write env("NAME")')
})

test('{ driver: "redis" } fails at load naming redis() of hamur/storage', async () => {
  const root = await app({
    "package.json": pkg({ "@hamur/adapter-react": "1" }),
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ storage: { cache: { driver: "redis" } } }));`,
  })
  await expect(loadConfig({ rootDir: root })).rejects.toThrow(
    'storage.cache: { driver: "redis" } was removed; write redis({ … }) from "hamur/storage"',
  )
})

test("a relative driver resolves from the folder of the config that wrote it, a layer's and an override's too", async () => {
  const define = (driver: string) => `defineStorageDriver({ driver: ${JSON.stringify(driver)}, presets: ["bun"] })`
  const root = await app({
    "package.json": pkg({ "@hamur/adapter-react": "1" }),
    "hamur.config.ts": `import { defineStorageDriver, overlay, memory } from ${JSON.stringify(STORAGE)}
import { defineConfig } from ${USE}
import base from "./base/hamur.config.ts"
export default defineConfig(({ dev }) => ({
  use: [base()],
  storage: { mine: ${define("./drivers/mine.ts")}({ a: 1 }), layered: overlay({ layers: [memory(), ${define("../up.ts")}({})] }) },
  ...(dev ? { devStorage: { mine: ${define("./drivers/dev.ts")}({}) } } : {}),
}));`,
    "base/hamur.config.ts": `import { defineStorageDriver } from ${JSON.stringify(STORAGE)}
import { defineConfig } from ${USE}
export default defineConfig(() => ({ storage: { below: ${define("./driver.ts")}({}), pkg: ${define("some-driver")}({}) } }));`,
  })
  const config = await loadConfig({
    rootDir: root,
    dev: true,
    overrides: { storage: { over: defineStorageDriver({ driver: "./over.ts", presets: ["bun"] })({}) } },
  })
  const layered = config.storage.layered!.options as { layers: Array<{ driver: string }> }
  expect([
    config.storage.mine!.driver,
    layered.layers[1]!.driver,
    config.devStorage.mine!.driver,
    config.storage.below!.driver,
    config.storage.pkg!.driver,
    config.storage.over!.driver,
  ]).toEqual([
    join(root, "drivers/mine.ts"),
    join(root, "../up.ts"),
    join(root, "drivers/dev.ts"),
    join(root, "base/driver.ts"),
    "some-driver",
    join(root, "over.ts"),
  ])
  expect([config.storage.mine!.options, config.storage.mine!.presets]).toEqual([{ a: 1 }, ["bun"]])
})

test("build.keyedComposables fails at load", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  await expect(loadConfig({ rootDir: root, overrides: { build: { keyedComposables: [] } } } as never)).rejects.toThrow(
    "build.keyedComposables was removed; pass the key in the call",
  )
})

test("no config file is valid and every default applies", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const c = await loadConfig({ rootDir: root })
  expect(c.rootDir).toBe(root)
  expect(c.srcDir).toBe(join(root, "app"))
  expect(c.serverDir).toBe(join(root, "server"))
  expect(c.publicDir).toBe(join(root, "public"))
  expect(c.buildDir).toBe(join(root, ".hamur"))
  expect(c.outputDir).toBe(join(root, ".output"))
  expect(c.framework).toBe("react")
  expect(c.ssr).toBe(true)
  expect(c.dev).toBe(false)
  expect(c.app).toEqual({
    baseURL: "/",
    buildAssetsDir: "/_hamur/",
    cdnURL: "",
    head: { meta: [{ charset: "utf-8" }, { name: "viewport", content: "width=device-width, initial-scale=1" }] },
    rootId: "__hamur",
    rootTag: "div",
    rootAttrs: {},
    spaLoader: { tag: "div", attrs: {}, location: "body", html: "" },
    importMap: {},
    trailingSlash: "ignore",
    caseSensitive: true,
    history: "browser",
    routeDiscovery: "initial",
    notFoundMode: "root",
    linkProtocols: ["http", "https", "mailto", "tel", "sms"],
    teleportId: "teleports",
    teleportTag: "div",
    teleportAttrs: {},
    scripts: true,
    hydrate: "full",
    crossOrigin: false,
    cookieStore: true,
    data: { staleTime: 0, gcTime: 300000, staleReload: "background", refreshOnFocus: false, refreshOnReconnect: false },
    asyncData: { pendingWhenIdle: false },
    pageTransition: false,
    layoutTransition: false,
    viewTransition: false,
    keepalive: false,
    navigation: { pendingMs: 1000, pendingMinMs: 500, focus: "heading", scrollKey: "entry", repaint: true },
    update: { pollInterval: 3600000, reloadOnNavigate: true },
    restoreState: false,
    offlineRetry: false,
    chunkErrors: "reload",
    routeAnnouncer: { politeness: "polite" },
    link: {
      activeClass: "router-link-active",
      exactActiveClass: "router-link-exact-active",
      pendingClass: "router-link-pending",
      externalRelAttribute: "noopener noreferrer",
      prefetch: true,
      prefetchDelay: 0,
    },
    speculationRules: false,
    htmlLimitedBots: HTML_LIMITED_BOTS,
    streamTimeout: 10000,
  })
  expect(c.runtimeConfig).toEqual({ public: {} })
  expect(c.routeRules).toEqual({})
  expect(c.modules).toEqual([])
  expect(c.storage).toEqual({})
  expect(c.server).toEqual({
    trustProxy: false,
    allowedHosts: true,
    maxBodySize: 1048576,
    maxRequestBodySize: 134217728,
    staticRoutesMax: 52428800,
    openapi: false,
    graphql: false,
    securityHeaders: {
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "x-frame-options": "SAMEORIGIN",
    },
    originCheck: { allow: [] },
    csp: false,
    asyncContext: true,
    passwordHash: { algorithm: "pbkdf2-sha256", iterations: 600000 },
    cache: { profiles: {}, defaults: {}, statusHeader: false },
    revalidate: false,
    cdnPurge: {},
    pubsub: false,
    syncedState: false,
    etag: false,
    earlyHints: false,
    compress: { threshold: 1024, encodings: ["zstd", "br", "gzip"] },
    ...BUILD_OBSERVABILITY,
  })
  expect(c.prerender).toEqual({
    crawl: false,
    ignore: [],
    failOnError: true,
    concurrency: 8,
    workers: 1,
    conflict: "warn",
    staticPages: false,
    onMissingId: "warn",
    onUnseenRoutes: "warn",
    sharedData: true,
    errorPages: [404],
    cache: false,
    format: "directory",
  })
  expect(c.build.compressPublic).toBe(false)
  expect(c.build.assetsInlineLimit).toBe(4096)
  expect(c.build.assetsInclude).toEqual([])
  expect([c.build.conditions, c.build.dedupe, c.build.features]).toEqual([{}, [], []])
  expect(c.build.importProtection).toEqual({})
  expect(c.build.minify).toBe(true)
  expect(c.build.sourcemap).toEqual({})
  expect(c.build).not.toHaveProperty("target")
  expect(c.build.define).toEqual({})
  expect(c.build.plugins).toEqual([])
  expect(c.build.external).toEqual([])
  expect(c.build.sri).toBe(false)
  expect(c).not.toHaveProperty("imports")
  expect(c).not.toHaveProperty("components")
  expect(c.preset).toBe("bun")
  expect(c.devServer).toEqual({
    port: 3000,
    host: "localhost",
    open: false,
    allowedHosts: [],
    prefetch: false,
    tasks: false,
    hmr: true,
    timing: true,
    console: true,
    ssrLogs: true,
    logFetches: true,
    indicator: { position: "bottom-left" },
    hydrationMismatch: "overlay",
    chromeWorkspace: true,
    updateCheck: false,
    slowWarning: 4000,
    inspect: false,
    mcp: true,
    handlers: [],
    warmup: [],
    watch: { poll: false },
  })
  expect(c.scheduledTasks).toEqual({})
  expect("alias" in c).toBe(false)
  expect(c.hooks).toEqual({})
  expect(c.experimental).toEqual({
    webmcp: false,
    svelteAsync: false,
    reactCompiler: false,
    islandLibraries: [],
    runtimeBaseURL: false,
    mcp: false,
  })
})

test("appId names the default app.rootId; a configured app.rootId stays", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const plain = await loadConfig({ rootDir: root })
  expect([plain.appId, plain.app.rootId]).toEqual(["hamur", "__hamur"])
  const named = await loadConfig({ rootDir: root, overrides: { appId: "shop" } })
  expect([named.appId, named.app.rootId]).toEqual(["shop", "__shop"])
  expect((await loadConfig({ rootDir: root, overrides: { appId: "shop", app: { rootId: "app" } } })).app.rootId).toBe(
    "app",
  )
  await expect(loadConfig({ rootDir: root, overrides: { appId: "My App" } })).rejects.toThrow(
    'appId must be lower-case letters, digits and "-", starting with a letter (got "My App")',
  )
})

test("dev flips minify and sourcemap defaults", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-vue": "1" }) })
  const c = await loadConfig({ rootDir: root, dev: true })
  expect(c.dev).toBe(true)
  expect(c.build.minify).toBe(false)
  expect(c.build.sourcemap).toBe("linked")
})

test("hamur.config.ts is merged over defaults and paths become absolute", async () => {
  const root = await app({
    "src/.keep": "",
    "m.ts": `import { defineModule } from ${KIT};\nexport default defineModule({ meta: { name: "m" }, setup() {} });`,
    "hamur.config.ts": `import m from "./m.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "svelte", srcDir: "src", outputDir: "dist", ssr: false,
      app: { baseURL: "/x/" }, runtimeConfig: { secret: "s", public: { a: 1 } }, use: [m({ a: 1 })] }));`,
  })
  const c = await loadConfig({ rootDir: root })
  expect(c.framework).toBe("svelte")
  expect(c.srcDir).toBe(join(root, "src"))
  expect(c.outputDir).toBe(join(root, "dist"))
  expect(c.ssr).toBe(false)
  expect(c.app.baseURL).toBe("/x/")
  expect(c.app.rootId).toBe("__hamur")
  expect(c.runtimeConfig).toEqual({ secret: "s", public: { a: 1 } })
  expect(c.modules.map((use) => [(use["~use"] as { meta?: { name?: string } }).meta?.name, use.options])).toEqual([
    ["m", { a: 1 }],
  ])
})

test("config files are tried in the order ts, js, mjs", async () => {
  const root = await app({
    "hamur.config.mjs": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "mjs" }));`,
    "hamur.config.js": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "js" }));`,
  })
  expect((await loadConfig({ rootDir: root })).framework).toBe("js")
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "ts" }));`,
  )
  expect((await loadConfig({ rootDir: root })).framework).toBe("ts")
})

test("a config without a default export is an empty config", async () => {
  const root = await app({
    "hamur.config.ts": `export const x = 1;`,
    "package.json": pkg({ "@hamur/adapter-html": "1" }),
  })
  expect((await loadConfig({ rootDir: root })).framework).toBe("html")
})

test("overrides win over the config file", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", preset: "node" }));`,
  })
  const c = await loadConfig({ rootDir: root, overrides: { preset: "static", devServer: { port: 4000 } } })
  expect(c.preset).toBe("static")
  expect(c.devServer).toEqual({
    port: 4000,
    host: "localhost",
    open: false,
    allowedHosts: [],
    prefetch: false,
    tasks: false,
    hmr: true,
    timing: true,
    console: true,
    ssrLogs: true,
    logFetches: true,
    indicator: { position: "bottom-left" },
    hydrationMismatch: "overlay",
    chromeWorkspace: true,
    updateCheck: false,
    slowWarning: 4000,
    inspect: false,
    mcp: true,
    handlers: [],
    warmup: [],
    watch: { poll: false },
  })
})

test("devServer.allowedHosts entries are lower-cased at load", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", devServer: { allowedHosts: ["My-Box.LAN", ".Ngrok.app"] } }));`,
  })
  expect((await loadConfig({ rootDir: root })).devServer.allowedHosts).toEqual(["my-box.lan", ".ngrok.app"])
})

test('devServer.open loads true as "/", keeps a path, and refuses a path without a leading slash', async () => {
  const load = async (open: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", devServer: { open: ${open} } }));`,
      }),
    })
  expect((await load("true")).devServer.open).toBe("/")
  expect((await load('"/about"')).devServer.open).toBe("/about")
  expect((await load("false")).devServer.open).toBe(false)
  await expect(load('"about"')).rejects.toThrow(
    'devServer.open must be a boolean or a path starting with "/" (got "about")',
  )
  await expect(load("1")).rejects.toThrow('devServer.open must be a boolean or a path starting with "/" (got 1)')
})

test("a rule's cache.maxResolveTime of Infinity loads as 0, so it survives JSON", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", routeRules: { "/a": { cache: { maxAge: 5, maxResolveTime: Infinity } }, "/b": { cache: { maxAge: 5, maxResolveTime: 3 } } } }));`,
  })
  const { routeRules } = await loadConfig({ rootDir: root })
  expect(routeRules).toEqual({
    "/a": { cache: { maxAge: 5, maxResolveTime: 0 } },
    "/b": { cache: { maxAge: 5, maxResolveTime: 3 } },
  })
})

test("server.cache.defaults.staleIfError and a rule's cache.staleIfError load as written; a negative one fails the load", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", server: { cache: { defaults: { staleIfError: 600 } } }, routeRules: { "/a": { cache: { maxAge: 5, staleIfError: 60 } } } }));`,
  })
  const { server, routeRules } = await loadConfig({ rootDir: root })
  expect([server.cache.defaults, routeRules]).toEqual([
    { staleIfError: 600 },
    { "/a": { cache: { maxAge: 5, staleIfError: 60 } } },
  ])
  const bad = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", routeRules: { "/a": { cache: { maxAge: 5, staleIfError: -1 } } } }));`,
  })
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow(
    'routeRules["/a"].cache.staleIfError must be a non-negative number of seconds (got -1)',
  )
})

test("a rule's cors.origin RegExp that is not anchored or uses g or y fails the load, naming the rule", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", routeRules: { "/api/**": { cors: { origin: [/example\\.com$/, "https://a.test"] } }, "/b": { cors: { origin: /^https:\\/\\/b\\.test$/g } }, "/c": { cors: { origin: [/^https:\\/\\/c\\.test$/] } } } }));`,
  })
  const error = await loadConfig({ rootDir: root }).then(
    () => undefined,
    (error: Error) => error,
  )
  expect((error as ConfigError).code).toBe("HAMUR_E0018")
  expect((error as ConfigError).text.split("\n").slice(1)).toEqual([
    '  routeRules["/api/**"].cors: origin /example\\.com$/ must start with ^ and end with $',
    '  routeRules["/b"].cors: origin /^https:\\/\\/b\\.test$/g must not use the g or y flag',
  ])
})

test("every option of a rule's cors fails the load with handleCors's message, naming the rule", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", routeRules: {
      "/a": { cors: { methods: ["GET\\r\\nX: y"] } },
      "/b": { cors: { headers: ["a b"] } },
      "/c": { cors: { exposeHeaders: ["x y"] } },
      "/d": { cors: { preflight: { status: 201 } } },
      "/e": { cors: { maxAge: -1 } },
      "/f": { cors: { credentials: true } },
      "/g": { cors: { origin: ["example.com"] } },
      "/h": { cors: { origin: () => true } },
      "/i": { cors: "yes" },
      "/ok": { cors: { origin: [/^https:\\/\\/a\\.test$/], methods: ["GET"], exposeHeaders: ["x-total"], preflight: { status: 200 }, maxAge: 60, credentials: true } },
    } }));`,
  })
  const error = await loadConfig({ rootDir: root }).then(
    () => undefined,
    (error: Error) => error,
  )
  expect((error as ConfigError).code).toBe("HAMUR_E0018")
  expect((error as ConfigError).text.split("\n").slice(1)).toEqual([
    '  routeRules["/a"].cors: invalid method "GET\\r\\nX: y"',
    '  routeRules["/b"].cors: invalid header "a b"',
    '  routeRules["/c"].cors: invalid exposed header "x y"',
    '  routeRules["/d"].cors: preflight.status must be 200 or 204',
    '  routeRules["/e"].cors: maxAge must be a non-negative integer of seconds',
    '  routeRules["/f"].cors: credentials cannot be used with origin "*"; list the allowed origins',
    '  routeRules["/g"].cors: "example.com" is not an origin like "https://example.com"',
    '  routeRules["/h"].cors.origin cannot be a function in a route rule; list origins or RegExps',
    '  routeRules["/i"].cors must be a boolean or CORS options (got "yes")',
  ])
})

test("with credentials, a rule's RegExp not starting ^https: warns once at load", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const root = await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", routeRules: { "/api/**": { cors: { origin: [/^.*\\.example\\.com$/, /^https:\\/\\/a\\.test$/], credentials: true } }, "/open": { cors: { origin: /^.*\\.other\\.com$/ } } } }));`,
    })
    await loadConfig({ rootDir: root })
    expect(warn.mock.calls.map((call) => call.join(" "))).toEqual([
      "[hamur] " +
        diagnostic(
          "HAMUR_W2005",
          'routeRules["/api/**"].cors: origin /^.*\\.example\\.com$/ with credentials also matches http: origins; start it with ^https:',
        ),
    ])
  } finally {
    warn.mockRestore()
  }
})

test("app.keepalive in an html app warns at load; in a component app and when off it does not", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const load = async (framework: string, keepalive: string) =>
      loadConfig({
        rootDir: await app({
          "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "${framework}", app: { keepalive: ${keepalive} } }));`,
        }),
      })
    await load("html", "{ max: 3 }")
    expect(warn.mock.calls.map((call) => call.join(" "))).toEqual([
      "[hamur] " + diagnostic("HAMUR_W0197", "app.keepalive has no effect in html apps (no component state)"),
    ])
    warn.mockClear()
    await load("html", "false")
    await load("svelte", "true")
    expect(warn).not.toHaveBeenCalled()
  } finally {
    warn.mockRestore()
  }
})

test("a bodyLimit rule above the default server.maxRequestBodySize fails the load", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", routeRules: { "/upload/**": { bodyLimit: 200000000 } } }));`,
  })
  await expect(loadConfig({ rootDir: root })).rejects.toThrow(
    'Route rule "/upload/**" bodyLimit 200000000 is above server.maxRequestBodySize 134217728; the platform refuses the body first',
  )
})

test("server.allowedHosts entries are lower-cased at load", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", server: { allowedHosts: ["A.Example.com", ".Example.ORG"] } }));`,
  })
  expect((await loadConfig({ rootDir: root })).server.allowedHosts).toEqual(["a.example.com", ".example.org"])
})

test("framework is detected from devDependencies too", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-solid": "1", react: "1" }, "devDependencies") })
  expect((await loadConfig({ rootDir: root })).framework).toBe("solid")
})

test("experimental.islandLibraries may not list the detected framework", async () => {
  const root = await app({
    "package.json": pkg({ "@hamur/adapter-react": "1" }),
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ experimental: { islandLibraries: ["react"] } }));`,
  })
  await expect(loadConfig({ rootDir: root })).rejects.toThrow(
    "experimental.islandLibraries lists react, which is the framework",
  )
})

test("zero adapters is an error", async () => {
  const root = await app({ "package.json": pkg({ react: "1" }) })
  await expect(loadConfig({ rootDir: root })).rejects.toThrow("No Hamur adapter found")
})

test("several adapters is an error listing them", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1", "@hamur/adapter-vue": "1" }) })
  await expect(loadConfig({ rootDir: root })).rejects.toThrow("@hamur/adapter-react, @hamur/adapter-vue")
})

test("--dotenv loads the file before the config", async () => {
  const root = await app({
    ".env.custom": "HAMUR_TEST_PRESET=edge\n",
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", preset: process.env.HAMUR_TEST_PRESET }));`,
  })
  delete process.env.HAMUR_TEST_PRESET
  try {
    expect((await loadConfig({ rootDir: root, dotenv: ".env.custom" })).preset).toBe("edge")
  } finally {
    delete process.env.HAMUR_TEST_PRESET
  }
})

test("onResolved sees a mutable config, then the config is frozen", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const c = await loadConfig({
    rootDir: root,
    onResolved: (config) => {
      config.runtimeConfig.added = true
    },
  })
  expect(c.runtimeConfig.added).toBe(true)
  expect(Object.isFrozen(c)).toBe(true)
  expect(Object.isFrozen(c.app.head.meta)).toBe(true)
  expect(() => {
    ;(c as any).ssr = false
  }).toThrow()
})

test("app.head.titleTemplate as a function fails naming the key; a string loads", async () => {
  const fn = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", app: { head: { titleTemplate: (title) => title } } }));`,
  })
  await expect(loadConfig({ rootDir: fn })).rejects.toThrow(
    "app.head.titleTemplate must be a string in hamur.config.ts; use useHead({ titleTemplate }) for a function",
  )
  const str = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", app: { head: { titleTemplate: "%s | Site" } } }));`,
  })
  expect((await loadConfig({ rootDir: str })).app.head.titleTemplate).toBe("%s | Site")
})

test("vercel.functions and netlify.functions default to {}, load as given, and anything but a plain object fails naming the key", async () => {
  const none = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react" }));`,
  })
  const defaults = await loadConfig({ rootDir: none })
  expect([defaults.vercel, defaults.netlify]).toEqual([
    { functions: {}, config: {}, runtime: "node" },
    { functions: {}, config: {} },
  ])
  const set = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", vercel: { functions: { maxDuration: 60 } }, netlify: { functions: { region: "fra" } } }));`,
  })
  const loaded = await loadConfig({ rootDir: set })
  expect([loaded.vercel.functions, loaded.netlify.functions]).toEqual([{ maxDuration: 60 }, { region: "fra" }])
  for (const [key, value] of [
    ["vercel", "60"],
    ["vercel", "[]"],
    ["netlify", "null"],
    ["netlify", `"fra"`],
  ] as const) {
    const bad = await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", ${key}: { functions: ${value} } }));`,
    })
    await expect(loadConfig({ rootDir: bad })).rejects.toThrow(`${key}.functions must be an object`)
  }
})

test('vercel.runtime loads "edge", and netlify.edge turns the preset into netlify-edge', async () => {
  const edge = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", vercel: { runtime: "edge" }, netlify: { edge: true } }));`,
    }),
  })
  expect([edge.vercel.runtime, edge.preset]).toEqual(["edge", "netlify-edge"])
  const other = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", preset: "vercel", netlify: { edge: true } }));`,
    }),
  })
  expect(other.preset).toBe("vercel")
  const bad = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", netlify: { edge: "yes" } }));`,
  })
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow('netlify.edge must be a boolean (got "yes")')
})

test('vercel.runtime loads "bun" and any other value fails the load', async () => {
  const set = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", vercel: { runtime: "bun" } }));`,
    }),
  })
  expect(set.vercel.runtime).toBe("bun")
  const bad = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", vercel: { runtime: "deno" } }));`,
  })
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow(
    'vercel.runtime must be "node", "bun" or "edge" (got "deno")',
  )
})

test('cloudflare.websocket defaults to "durable", loads "worker" beside cloudflare.env, and any other value fails the load', async () => {
  const defaults = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react" }));`,
    }),
  })
  expect(defaults.cloudflare).toEqual({ websocket: "durable", devBindings: true, observability: false })
  const set = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", cloudflare: { env: "staging", websocket: "worker" } }));`,
    }),
  })
  expect(set.cloudflare).toEqual({ env: "staging", websocket: "worker", devBindings: true, observability: false })
  const bad = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", cloudflare: { websocket: "pool" } }));`,
  })
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow(
    'cloudflare.websocket must be "durable" or "worker" (got "pool")',
  )
})

test("cloudflare.observability loads true and a non-boolean fails the load", async () => {
  const on = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", cloudflare: { observability: true } }));`,
    }),
  })
  expect(on.cloudflare.observability).toBe(true)
  const bad = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", cloudflare: { observability: "yes" } }));`,
  })
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow('cloudflare.observability must be a boolean (got "yes")')
})

test("a configured app.head.meta keeps the default charset and viewport; a configured viewport replaces the default one", async () => {
  const extra = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", app: { head: { meta: [{ name: "description", content: "My site" }] } } }));`,
  })
  expect((await loadConfig({ rootDir: extra })).app.head.meta).toEqual([
    { charset: "utf-8" },
    { name: "viewport", content: "width=device-width, initial-scale=1" },
    { name: "description", content: "My site" },
  ])
  const own = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", app: { head: { meta: [{ name: "viewport", content: "width=800" }] } } }));`,
  })
  const head = createHead()
  head.push((await loadConfig({ rootDir: own })).app.head)
  const html = head.render().head.join("")
  expect(html).toContain(`content="width=800"`)
  expect(html).not.toContain("initial-scale=1")
  expect(html).toContain(`charset="utf-8"`)
})

test("server.openapi: true resolves to the default path; an object keeps its fields and fills path", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const on = await loadConfig({ rootDir: root, overrides: { server: { openapi: true } } })
  expect(on.server).toEqual({
    trustProxy: false,
    allowedHosts: true,
    maxBodySize: 1048576,
    maxRequestBodySize: 134217728,
    staticRoutesMax: 52428800,
    openapi: { path: "/_hamur/openapi.json", ui: false, prerender: false },
    graphql: false,
    securityHeaders: {
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "x-frame-options": "SAMEORIGIN",
    },
    originCheck: { allow: [] },
    csp: false,
    asyncContext: true,
    passwordHash: { algorithm: "pbkdf2-sha256", iterations: 600000 },
    cache: { profiles: {}, defaults: {}, statusHeader: false },
    revalidate: false,
    cdnPurge: {},
    pubsub: false,
    syncedState: false,
    etag: false,
    earlyHints: false,
    compress: { threshold: 1024, encodings: ["zstd", "br", "gzip"] },
    ...BUILD_OBSERVABILITY,
  })
  const object = await loadConfig({
    rootDir: root,
    overrides: { server: { openapi: { info: { title: "Shop API", version: "1.4.0" }, security: [{ session: [] }] } } },
  })
  expect(object.server.openapi).toEqual({
    info: { title: "Shop API", version: "1.4.0" },
    security: [{ session: [] }],
    path: "/_hamur/openapi.json",
    ui: false,
    prerender: false,
  })
  const custom = await loadConfig({ rootDir: root, overrides: { server: { openapi: { path: "/docs/api.json" } } } })
  expect(custom.server.openapi).toEqual({ path: "/docs/api.json", ui: false, prerender: false })
  const shown = await loadConfig({
    rootDir: root,
    overrides: { server: { openapi: { ui: "scalar", prerender: true } } },
  })
  expect(shown.server.openapi).toEqual({
    path: "/_hamur/openapi.json",
    ui: { provider: "scalar", path: "/_hamur/api-docs" },
    prerender: true,
  })
  const placed = await loadConfig({
    rootDir: root,
    overrides: { server: { openapi: { ui: { provider: "swagger", path: "/docs" } } } },
  })
  expect(placed.server.openapi).toEqual({
    path: "/_hamur/openapi.json",
    ui: { provider: "swagger", path: "/docs" },
    prerender: false,
  })
  const off = await loadConfig({ rootDir: root, overrides: { server: { openapi: false } } })
  expect(off.server.openapi).toBe(false)
})

test("server.csp with script-src false or empty fails at load", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (list: string[] | false) =>
    loadConfig({ rootDir: root, overrides: { server: { csp: { directives: { "script-src": list } } } } })
  await expect(load(false)).rejects.toThrow(
    `server.csp.directives["script-src"] cannot be false: the nonce or the hashes of the document's own scripts go into it; list at least "'self'"`,
  )
  await expect(load([])).rejects.toThrow(`server.csp.directives["script-src"] cannot be empty`)
  expect((await load(["'self'", "https://cdn.example"])).server.csp).toMatchObject({
    directives: { "script-src": ["'self'", "https://cdn.example"] },
  })
})

test("server.csp.report points at <baseURL>_hamur/reports, or at server.clientReports.path under the base", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const plain = await loadConfig({
    rootDir: root,
    overrides: { app: { baseURL: "/docs/" }, server: { csp: { report: true } } },
  })
  expect(plain.server.csp).toMatchObject({
    report: "/docs/_hamur/reports",
    directives: { "report-uri": ["/docs/_hamur/reports"], "report-to": ["hamur"] },
  })
  const moved = await loadConfig({
    rootDir: root,
    overrides: { server: { csp: { report: true }, clientReports: { path: "/telemetry" } } },
  })
  expect(moved.server.csp).toMatchObject({ report: "/telemetry" })
})

test("server.openapi with a reserved root key or a bad path fails at load naming the key", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (openapi: unknown) => loadConfig({ rootDir: root, overrides: { server: { openapi: openapi as true } } })
  for (const key of ["openapi", "paths", "jsonSchemaDialect"]) {
    await expect(load({ [key]: "x" })).rejects.toThrow(`server.openapi.${key} cannot be set; Hamur writes it`)
  }
  for (const path of ["openapi.json", "/api?x=1", "/api#top"]) {
    await expect(load({ path })).rejects.toThrow('server.openapi.path must start with "/"')
  }
  await expect(load("yes")).rejects.toThrow("server.openapi must be true, false or an object")
  await expect(load({ ui: "redoc" })).rejects.toThrow(
    'server.openapi.ui must be false, "scalar", "swagger" or { provider, path } (got "redoc")',
  )
  await expect(load({ ui: { provider: "scalar", path: "/_hamur/openapi.json" } })).rejects.toThrow(
    "server.openapi.ui.path must differ from server.openapi.path",
  )
  await expect(load({ prerender: "yes" })).rejects.toThrow('server.openapi.prerender must be a boolean (got "yes")')
})

test("app.baseURL and app.buildAssetsDir get a leading and a trailing slash", async () => {
  const load = async (section: string) =>
    (
      await loadConfig({
        rootDir: await app({
          "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", app: ${section} }));`,
        }),
      })
    ).app
  expect(await load(`{ baseURL: "docs" }`)).toMatchObject({ baseURL: "/docs/", buildAssetsDir: "/_hamur/" })
  expect(await load(`{ baseURL: "/docs" }`)).toMatchObject({ baseURL: "/docs/" })
  expect(await load(`{ baseURL: "" }`)).toMatchObject({ baseURL: "/" })
  expect(await load(`{ buildAssetsDir: "assets" }`)).toMatchObject({ baseURL: "/", buildAssetsDir: "/assets/" })
  expect(await load(`{ buildAssetsDir: "_hamur" }`)).toMatchObject({ buildAssetsDir: "/_hamur/" })
})

test("app.baseURL with a scheme, a query or a fragment is a load error", async () => {
  for (const baseURL of ["https://x.test/", "//cdn.test/", "/docs?x=1", "/docs#top"]) {
    const root = await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", app: { baseURL: ${JSON.stringify(baseURL)} } }));`,
    })
    await expect(loadConfig({ rootDir: root })).rejects.toThrow(
      `app.baseURL must be a path such as "/docs/" (got ${JSON.stringify(baseURL)})`,
    )
  }
})

test("app.cdnURL ends in a slash, makes crossOrigin anonymous outside dev, and a path or a query is a load error", async () => {
  const load = async (section: string, dev = false) =>
    (
      await loadConfig({
        rootDir: await app({
          "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", app: ${section} }));`,
        }),
        dev,
      })
    ).app
  expect(await load(`{ cdnURL: "https://cdn.test" }`)).toMatchObject({
    cdnURL: "https://cdn.test/",
    crossOrigin: "anonymous",
  })
  expect(await load(`{ cdnURL: "https://cdn.test/assets" }`)).toMatchObject({ cdnURL: "https://cdn.test/assets/" })
  expect(await load(`{ cdnURL: "https://cdn.test/", crossOrigin: false }`)).toMatchObject({ crossOrigin: false })
  expect(await load(`{ cdnURL: "https://cdn.test/", crossOrigin: "use-credentials" }`)).toMatchObject({
    crossOrigin: "use-credentials",
  })
  expect(await load(`{ cdnURL: "https://cdn.test/" }`, true)).toMatchObject({ crossOrigin: false })
  expect(await load(`{}`)).toMatchObject({ cdnURL: "", crossOrigin: false })
  for (const cdnURL of ["/cdn", "cdn.test", "ftp://cdn.test/", "https://cdn.test/?v=1", "https://cdn.test/#x"]) {
    await expect(load(`{ cdnURL: ${JSON.stringify(cdnURL)} }`)).rejects.toThrow(
      `app.cdnURL must be an absolute URL such as "https://cdn.example.com/" (got ${JSON.stringify(cdnURL)})`,
    )
  }
})

test("app.origin is kept as written, and anything but an http(s) origin is a load error", async () => {
  const load = async (section: string) =>
    (
      await loadConfig({
        rootDir: await app({
          "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", app: ${section} }));`,
        }),
      })
    ).app
  expect((await load(`{ origin: "https://example.com" }`)).origin).toBe("https://example.com")
  expect((await load(`{ origin: "http://127.0.0.1:8080" }`)).origin).toBe("http://127.0.0.1:8080")
  expect((await load(`{}`)).origin).toBeUndefined()
  await expect(load(`{ origin: "https://a.test/x" }`)).rejects.toThrow(
    'app.origin must be an origin such as "https://example.com" (got "https://a.test/x")',
  )
  for (const origin of [
    "https://a.test?q=1",
    "https://a.test#h",
    "https://user:pass@a.test",
    "ftp://a.test",
    "a.test",
    "",
  ]) {
    await expect(load(`{ origin: ${JSON.stringify(origin)} }`)).rejects.toThrow(
      'app.origin must be an origin such as "https://example.com" (got ' + JSON.stringify(origin) + ")",
    )
  }
})

test("server.maintenance is off, true is the data mount, and an object names the mount", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const maintenance = async (value: unknown) =>
    (await loadConfig({ rootDir: root, overrides: { server: { maintenance: value } } as never })).server.maintenance
  expect((await loadConfig({ rootDir: root })).server.maintenance).toBe(false)
  expect(await maintenance(true)).toEqual({ storage: "data" })
  expect(await maintenance({})).toEqual({ storage: "data" })
  expect(await maintenance({ storage: "flags" })).toEqual({ storage: "flags" })
  await expect(maintenance({ storage: "" })).rejects.toThrow(
    'server.maintenance.storage must be a storage mount name (got "")',
  )
  await expect(maintenance({ path: "/x" })).rejects.toThrow("server.maintenance.path is not an option")
  await expect(maintenance("yes")).rejects.toThrow("server.maintenance must be a boolean or { storage? } (got")
})

test("a runtimeConfig key named like a Hamur variable loads, since no key reads HAMUR_<KEY>", async () => {
  const load = async (runtimeConfig: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts":
          "import { defineConfig } from " +
          USE +
          '\nexport default defineConfig(() => ({ framework: "react", runtimeConfig: ' +
          runtimeConfig +
          " }));",
      }),
    })
  expect((await load(`{ origin: "x" }`)).runtimeConfig).toMatchObject({ origin: "x" })
  expect((await load(`{ public: { origin: "x" } }`)).runtimeConfig.public).toMatchObject({ origin: "x" })
})

test("experimental.runtimeBaseURL is a boolean and needs a preset that serves its own files", async () => {
  const load = async (config: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", ${config} }));`,
      }),
    })
  expect((await load(`preset: "bun", experimental: { runtimeBaseURL: true }`)).experimental.runtimeBaseURL).toBe(true)
  expect((await load(`preset: "node", experimental: { runtimeBaseURL: true }`)).experimental.runtimeBaseURL).toBe(true)
  await expect(load(`preset: "bun", experimental: { runtimeBaseURL: "yes" }`)).rejects.toThrow(
    'experimental.runtimeBaseURL must be a boolean (got "yes")',
  )
  for (const preset of ["cloudflare", "static"]) {
    await expect(load(`preset: "${preset}", experimental: { runtimeBaseURL: true }`)).rejects.toThrow(
      `experimental.runtimeBaseURL needs a preset that serves its own files (bun, node); preset "${preset}" does not`,
    )
  }
})

test("a runtimeConfig.app.cdnURL or .baseURL key loads without a warning", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", runtimeConfig: { app: { cdnURL: "", baseURL: "/" } } }));`,
      }),
    })
    expect(warn.mock.calls).toEqual([])
  } finally {
    warn.mockRestore()
  }
})

test('app.hydrate "islands" turns an unset islands on and needs islands and ssr', async () => {
  const load = async (config: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", ${config} }));`,
      }),
    })
  expect((await load(`app: { hydrate: "islands" }`)).islands).toBe(true)
  expect((await load(`app: { hydrate: "full" }`)).islands).toBe(false)
  await expect(load(`app: { hydrate: "islands" }, islands: false`)).rejects.toThrow(
    'app.hydrate: "islands" needs islands, but islands is false',
  )
  await expect(load(`app: { hydrate: "islands" }, experimental: { islands: false }`)).rejects.toThrow(
    'app.hydrate: "islands" needs islands, but islands is false',
  )
  for (const ssr of ["false", '"data-only"'])
    await expect(load(`app: { hydrate: "islands" }, ssr: ${ssr}`)).rejects.toThrow(
      `app.hydrate: "islands" needs ssr, but ssr is ${ssr}`,
    )
})

test('app.history "hash" needs ssr: false; app.history and app.caseSensitive are checked', async () => {
  const load = async (config: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", ${config} }));`,
      }),
    })
  await expect(load(`app: { history: "hash" }`)).rejects.toThrow('app.history "hash" needs ssr: false')
  expect(
    (await load(`ssr: false, app: { history: "hash", caseSensitive: false, trailingSlash: "strict" }`)).app,
  ).toMatchObject({ history: "hash", caseSensitive: false, trailingSlash: "strict" })
  await expect(load(`app: { history: "memory" }`)).rejects.toThrow(
    'app.history must be "browser" or "hash" (got "memory")',
  )
  await expect(load(`app: { caseSensitive: "no" }`)).rejects.toThrow('app.caseSensitive must be a boolean (got "no")')
})

test('app.routeDiscovery is "initial" or "lazy"', async () => {
  const load = async (config: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", ${config} }));`,
      }),
    })
  expect((await load(`app: { routeDiscovery: "lazy" }`)).app.routeDiscovery).toBe("lazy")
  await expect(load(`app: { routeDiscovery: "eager" }`)).rejects.toThrow(
    'app.routeDiscovery must be "initial" or "lazy" (got "eager")',
  )
})

test("prerender.conflict takes error, warn or ignore", async () => {
  const load = async (value: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", prerender: { conflict: ${value} } }));`,
      }),
    })
  expect((await load(`"error"`)).prerender.conflict).toBe("error")
  await expect(load(`"fail"`)).rejects.toThrow(
    `prerender.conflict must be one of "error", "warn", "ignore" (got "fail")`,
  )
})

test("prerender.onMissingId and onUnseenRoutes take fail, warn or ignore", async () => {
  const load = async (key: string, value: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", prerender: { ${key}: ${value} } }));`,
      }),
    })
  expect((await load("onMissingId", `"fail"`)).prerender.onMissingId).toBe("fail")
  expect((await load("onUnseenRoutes", `"ignore"`)).prerender.onUnseenRoutes).toBe("ignore")
  await expect(load("onMissingId", `"error"`)).rejects.toThrow(
    `prerender.onMissingId must be one of "fail", "warn", "ignore" (got "error")`,
  )
  await expect(load("onUnseenRoutes", `true`)).rejects.toThrow(
    `prerender.onUnseenRoutes must be one of "fail", "warn", "ignore" (got true)`,
  )
})

test("prerender.sharedData is a boolean, true by default", async () => {
  const load = async (value: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", prerender: { sharedData: ${value} } }));`,
      }),
    })
  expect((await load("false")).prerender.sharedData).toBe(false)
  await expect(load(`"yes"`)).rejects.toThrow(`prerender.sharedData must be a boolean (got "yes")`)
})

test("every type and enum problem is thrown together, one line each", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", devServer: { port: "3000" }, app: { trailingSlash: "yes", notFoundMode: "deep" }, build: { sourcemap: "inline" }, routeRules: { "/a": { redirect: 5 } } }));`,
  })
  const error = await loadConfig({ rootDir: root }).then(
    () => undefined,
    (e: Error) => e,
  )
  expect((error as ConfigError).code).toBe("HAMUR_E0018")
  expect((error as ConfigError).text.split("\n")).toEqual([
    "Invalid config (hamur.config.ts):",
    `  build.sourcemap must be "none", "linked", "external" or an object { client?, server?, serverSources? } (got "inline")`,
    `  devServer.port must be an integer from 0 to 65535 (got "3000")`,
    `  app.trailingSlash must be "ignore", "redirect", "always" or "strict" (got "yes")`,
    `  app.notFoundMode must be "root" or "fuzzy" (got "deep")`,
    `  routeRules["/a"].redirect must be a string or { to: string, status?: 301 | 302 | 303 | 307 | 308 } (got 5)`,
  ])
})

test("booleans, positive integers, prerender lists and redirect objects are checked", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", ssr: "no", build: { minify: 1 }, server: { maxBodySize: 0 }, prerender: { concurrency: 1.5, routes: ["about"], ignore: [1], crawl: "yes" },
      routeRules: { "/b": { redirect: { to: "/c", status: 200 } }, "/ok": { redirect: { to: "/c", status: 301 } }, "/s": { redirect: "/d" } } }));`,
  })
  const error = await loadConfig({ rootDir: root }).then(
    () => undefined,
    (e: Error) => e,
  )
  expect((error as ConfigError).code).toBe("HAMUR_E0018")
  expect(
    (error as ConfigError).text
      .split("\n")
      .slice(1)
      .map((line) => line.trim()),
  ).toEqual([
    `ssr must be true, false or "data-only" (got "no")`,
    "build.minify must be a boolean (got 1)",
    "server.maxBodySize must be a positive integer (got 0)",
    `prerender.routes entries must be strings starting with "/" (got "about")`,
    `prerender.crawl must be a boolean (got "yes")`,
    "prerender.ignore entries must be strings, RegExps or functions (got 1)",
    "prerender.concurrency must be a positive integer (got 1.5)",
    expect.stringContaining(`routeRules["/b"].redirect`),
  ])
})

test("valid values load: RegExp and function ignores, redirect objects, port 0", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", devServer: { port: 0 }, prerender: { routes: ["/a"], ignore: ["/x", /y/, () => false] }, routeRules: { "/b": { redirect: { to: "/c", status: 308 } } } }));`,
  })
  const config = await loadConfig({ rootDir: root })
  expect(config.devServer.port).toBe(0)
  expect(config.prerender.ignore).toHaveLength(3)
})

test("srcDir set to a missing directory is an error; the missing default app/ is not", async () => {
  const missing = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", srcDir: "nonexistent" }));`,
  })
  await expect(loadConfig({ rootDir: missing })).rejects.toThrow(
    `srcDir does not exist: ${join(missing, "nonexistent")}`,
  )
  const fine = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  expect((await loadConfig({ rootDir: fine })).srcDir).toBe(join(fine, "app"))
})

test("a missing root and a root that is a file are named before the adapter is looked for", async () => {
  const root = await app({ "file.txt": "x" })
  await expect(loadConfig({ rootDir: join(root, "nope") })).rejects.toThrow(
    `Root directory not found: ${join(root, "nope")}`,
  )
  await expect(loadConfig({ rootDir: join(root, "file.txt") })).rejects.toThrow(
    `Root is not a directory: ${join(root, "file.txt")}`,
  )
})

test("a syntax error in the config names the file, line and column; a thrown error names its frame", async () => {
  const syntax = await app({ "hamur.config.ts": "export default {{{\n" })
  const error = await loadConfig({ rootDir: syntax }).then(
    () => undefined,
    (e: Error) => e,
  )
  expect(error?.message).toStartWith("HAMUR_E0014 Cannot load hamur.config.ts:\nhamur.config.ts:1:17: ")
  expect(error?.message).toContain("  1 | export default {{{")
  expect(error?.message).not.toContain("errors building")
  const thrown = await app({
    "hamur.config.ts": `const a = 1;\n\nexport default (() => { throw new Error("boom"); })();\n`,
  })
  const second = await loadConfig({ rootDir: thrown }).then(
    () => undefined,
    (e: Error) => e,
  )
  expect(second?.message).toMatch(
    /^HAMUR_E0014 Cannot load hamur\.config\.ts:\nboom\n {2}at hamur\.config\.ts:3:\d+; see /,
  )
})

test("a config that default-exports an object, or a function defineConfig did not make, is HAMUR_E0015", async () => {
  const object = await app({ "hamur.config.ts": `export default { framework: "react" };` })
  await expect(loadConfig({ rootDir: object })).rejects.toThrow(
    "hamur.config.ts exports an object; export a function: export default defineConfig(() => ({ … }))",
  )
  const js = await app({ "hamur.config.js": `export default { framework: "react" };` })
  await expect(loadConfig({ rootDir: js })).rejects.toThrow("hamur.config.js exports an object; export a function")
  const bare = await app({ "hamur.config.ts": `export default () => ({ framework: "react" });` })
  await expect(loadConfig({ rootDir: bare })).rejects.toThrow(
    "hamur.config.ts exports a function that defineConfig did not make; export a function: export default defineConfig(() => ({ … }))",
  )
})

test("defineConfig given an object throws at the call", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig({ framework: "react" });`,
  })
  await expect(loadConfig({ rootDir: root })).rejects.toThrow(
    "defineConfig takes a function: defineConfig(() => ({ … }))",
  )
})

test("a config opened, read and then finished gives onResolved an unfrozen config, a list of the file's own too", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nconst ignore = ["/one"];\nexport default defineConfig(() => ({ framework: "html", prerender: { ignore } }));`,
  })
  const opened = await openConfig({ rootDir: root })
  expect(opened.config.prerender.ignore).toEqual(["/one"])
  const config = await opened.finish((open) => void open.prerender.ignore.push("/two"))
  expect(config).toBe(opened.config)
  expect(config.prerender.ignore).toEqual(["/one", "/two"])
  expect(Object.isFrozen(config.prerender.ignore)).toBe(true)
})

test("onResolved gets the top-level keys the config files set", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", runtimeconfig: {}, ssr: true }));`,
  })
  let keys: string[] = []
  await loadConfig({ rootDir: root, onResolved: (_config, info) => void (keys = info.userKeys) })
  expect(keys).toEqual(["framework", "runtimeconfig", "ssr"])
})

test("node defaults to {}, loads as given and warns no unknown key", async () => {
  const none = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react" }));`,
  })
  expect((await loadConfig({ rootDir: none })).node).toEqual({})
  const set = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", node: { requestTimeout: 1000, headersTimeout: 500, maxConnections: 10, cluster: "auto" } }));`,
  })
  const loaded = await loadConfig({ rootDir: set })
  expect(loaded.node).toEqual({ requestTimeout: 1000, headersTimeout: 500, maxConnections: 10, cluster: "auto" })
  expect(unknownKeyWarnings(["node"])).toEqual([])
})

test("each bad node value is one line of Invalid config", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", node: { requestTimeout: -1, headersTimeout: "10", maxConnections: 0, cluster: 0 } }));`,
  })
  const error = await loadConfig({ rootDir: root }).then(
    () => undefined,
    (e: Error) => e,
  )
  expect((error as ConfigError).code).toBe("HAMUR_E0018")
  expect((error as ConfigError).text.split("\n")).toEqual([
    "Invalid config (hamur.config.ts):",
    "  node.requestTimeout must be a non-negative integer in ms (got -1)",
    `  node.headersTimeout must be a non-negative integer in ms (got "10")`,
    "  node.maxConnections must be a positive integer (got 0)",
    '  node.cluster must be a positive integer or "auto" (got 0)',
  ])
  const word = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", node: { cluster: "all" } }));`,
  })
  await expect(loadConfig({ rootDir: word })).rejects.toThrow(
    `node.cluster must be a positive integer or "auto" (got "all")`,
  )
  const order = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", node: { requestTimeout: 60000, headersTimeout: 70000 } }));`,
  })
  await expect(loadConfig({ rootDir: order })).rejects.toThrow(
    "node.headersTimeout must not be above node.requestTimeout (got 70000 > 60000)",
  )
  const zero = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", node: { requestTimeout: 0, headersTimeout: 70000 } }));`,
  })
  expect((await loadConfig({ rootDir: zero })).node).toEqual({ requestTimeout: 0, headersTimeout: 70000 })
  const text = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", node: "fast" }));`,
  })
  await expect(loadConfig({ rootDir: text })).rejects.toThrow(`node must be an object (got "fast")`)
})

test("experimental.islands and experimental.offlineRetry still load as islands and app.offlineRetry, each with one warning; a value the new key sets wins", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const old = await loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", experimental: { islands: true, offlineRetry: true } }));`,
      }),
    })
    expect([
      old.islands,
      old.app.offlineRetry,
      "islands" in old.experimental,
      "offlineRetry" in old.experimental,
    ]).toEqual([true, true, false, false])
    expect(warn.mock.calls.map((call) => call.join(" "))).toEqual([
      "[hamur] " + diagnostic("HAMUR_W0262", "experimental.islands is now islands; rename it in hamur.config.ts"),
      "[hamur] " +
        diagnostic("HAMUR_W0262", "experimental.offlineRetry is now app.offlineRetry; rename it in hamur.config.ts"),
    ])
    warn.mockClear()
    const both = await loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", islands: false, app: { offlineRetry: false }, experimental: { islands: true, offlineRetry: true } }));`,
      }),
    })
    expect([both.islands, both.app.offlineRetry]).toEqual([false, false])
    const fresh = await loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", islands: true, app: { offlineRetry: true } }));`,
      }),
    })
    expect([fresh.islands, fresh.app.offlineRetry]).toEqual([true, true])
    expect(warn).toHaveBeenCalledTimes(2)
    await expect(
      loadConfig({
        rootDir: await app({
          "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", experimental: { offlineRetry: 1 } }));`,
        }),
      }),
    ).rejects.toThrow("app.offlineRetry must be a boolean (got 1)")
  } finally {
    warn.mockRestore()
  }
})

test("a config that sets build.target logs its removal line; an unknown experimental key logs its own line; neither stops the load", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const root = await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", build: { target: "es2020", minify: false }, experimental: { x: 1 } }));`,
    })
    const loaded = await loadConfig({ rootDir: root })
    expect(warn.mock.calls.map((call) => call.join(" "))).toEqual([
      "[hamur] " + diagnostic("HAMUR_W0190", "build.target was removed: Bun.build has no language level"),
      "[hamur] " + diagnostic("HAMUR_W0191", `Unknown experimental key "x"`),
    ])
    expect(loaded.build.minify).toBe(false)
    expect(warn.mock.calls.flat().join("\n")).not.toContain("experimental was removed")
    warn.mockClear()
    await loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react" }));`,
      }),
    })
    expect(warn).not.toHaveBeenCalled()
    const typo = await loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", experimental: { webmcpp: true } }));`,
      }),
    })
    expect(warn.mock.calls.map((call) => call.join(" "))).toEqual([
      "[hamur] " + diagnostic("HAMUR_W0191", `Unknown experimental key "webmcpp" (did you mean "webmcp"?)`),
    ])
    expect(typo.experimental.webmcp).toBe(false)
    await expect(
      loadConfig({
        rootDir: await app({
          "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", experimental: { webmcp: "yes" } }));`,
        }),
      }),
    ).rejects.toThrow(`experimental.webmcp must be a boolean (got "yes")`)
    await expect(
      loadConfig({
        rootDir: await app({
          "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", experimental: 1 }));`,
        }),
      }),
    ).rejects.toThrow("experimental must be an object (got 1)")
  } finally {
    warn.mockRestore()
  }
})

test("a hooks name that HamurHooks lacks warns with a suggestion; a known name does not", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const root = await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", hooks: { "build:dne": () => {}, "build:done": () => {}, "zzz:other": () => {} } }));`,
    })
    await loadConfig({ rootDir: root, onResolved: () => [] })
    expect(warn.mock.calls.map((call) => call.join(" "))).toEqual([
      "[hamur] " + diagnostic("HAMUR_W0195", `Unknown hook "build:dne" (did you mean "build:done"?)`),
      "[hamur] " + diagnostic("HAMUR_W0195", `Unknown hook "zzz:other"`),
    ])
  } finally {
    warn.mockRestore()
  }
})

test("a hooks name is checked only when the caller loads modules, and a module's name is known", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const root = await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", hooks: { "content:file:afterParse": () => {} } }));`,
    })
    await loadConfig({ rootDir: root })
    await loadConfig({ rootDir: root, onResolved: () => ["content:file:afterParse"] })
    expect(warn).not.toHaveBeenCalled()
    await loadConfig({ rootDir: root, onResolved: () => [] })
    expect(warn).toHaveBeenCalledTimes(1)
  } finally {
    warn.mockRestore()
  }
})

test("the observability keys default to a JSON logger at info in a build and add the request log and Server-Timing in dev", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const { server } = await loadConfig({ rootDir: root })
  expect(server).toMatchObject(BUILD_OBSERVABILITY)
  const dev = await loadConfig({ rootDir: root, dev: true })
  expect(dev.server).toMatchObject({
    ...BUILD_OBSERVABILITY,
    logFormat: "pretty",
    requestLog: { query: false, assets: false, skip: [] },
    serverTiming: true,
  })
  expect(server.cache.statusHeader).toBe(false)
  expect(dev.server.cache.statusHeader).toBe(true)
})

test("the observability objects resolve with their defaults filled", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const on = await loadConfig({
    rootDir: root,
    overrides: {
      server: {
        requestLog: true,
        tracing: true,
        metrics: { prometheus: true },
        clientReports: true,
        logRedact: ["ssn"],
      },
    },
  })
  expect(on.server.requestLog).toEqual({ query: false, assets: false, skip: [] })
  expect(on.server.tracing).toEqual({ sample: 1, trustIncoming: true, propagate: true, otlp: {}, bodyTiming: false })
  expect(on.server.metrics).toEqual({ interval: 60000, prometheus: { path: "/_hamur/metrics" } })
  expect(on.server.clientReports).toEqual({
    path: "/_hamur/reports",
    errors: true,
    vitals: true,
    maxPerPage: 10,
    navigations: true,
    chunks: false,
    traces: false,
  })
  expect(on.server.logRedact).toEqual(["ssn"])
  const set = await loadConfig({
    rootDir: root,
    overrides: {
      server: {
        requestLog: { query: true, skip: ["/health"] },
        tracing: { sample: 0.5, propagate: ["https://api.example.com"], serviceName: "shop", otlp: false },
        metrics: {
          interval: 5000,
          prometheus: { token: false },
          otlp: { endpoint: "http://collector:4318/v1/metrics" },
        },
        clientReports: { vitals: 0.25 },
      },
    },
  })
  expect(set.server.requestLog).toEqual({ query: true, assets: false, skip: ["/health"] })
  expect(set.server.tracing).toEqual({
    sample: 0.5,
    trustIncoming: true,
    propagate: ["https://api.example.com"],
    serviceName: "shop",
    otlp: false,
    bodyTiming: false,
  })
  expect(set.server.metrics).toEqual({
    interval: 5000,
    prometheus: { path: "/_hamur/metrics", token: false },
    otlp: { endpoint: "http://collector:4318/v1/metrics" },
  })
  const off = await loadConfig({ rootDir: root, overrides: { server: { metrics: { otlp: false } } } })
  expect(off.server.metrics).toEqual({ interval: 60000, prometheus: false, otlp: false })
  expect((await loadConfig({ rootDir: root, overrides: { server: { logOtlp: true } } })).server.logOtlp).toEqual({})
  expect(
    (await loadConfig({ rootDir: root, overrides: { server: { logOtlp: { batch: 64 } } } })).server.logOtlp,
  ).toEqual({ batch: 64 })
  expect((await loadConfig({ rootDir: root, overrides: { server: { logOtlp: false } } })).server.logOtlp).toBe(false)
  expect(set.server.clientReports).toEqual({
    path: "/_hamur/reports",
    errors: true,
    vitals: 0.25,
    maxPerPage: 10,
    navigations: true,
    chunks: false,
    traces: false,
  })
})

test("server.clientReports.traces defaults to false and needs server.tracing", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const on = await loadConfig({
    rootDir: root,
    overrides: { server: { tracing: true, clientReports: { traces: true } } },
  })
  expect(on.server.clientReports).toMatchObject({ traces: true })
  await expect(
    loadConfig({ rootDir: root, overrides: { server: { clientReports: { traces: true } } } }),
  ).rejects.toThrow("server.clientReports.traces needs server.tracing")
  await expect(
    loadConfig({ rootDir: root, overrides: { server: { tracing: false, clientReports: { traces: true } } } }),
  ).rejects.toThrow("server.clientReports.traces needs server.tracing")
})

test("server.health is off, true is /_hamur/health, and an object sets the path", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  expect((await loadConfig({ rootDir: root })).server.health).toBe(false)
  expect((await loadConfig({ rootDir: root, overrides: { server: { health: true } } })).server.health).toEqual({
    path: "/_hamur/health",
  })
  expect((await loadConfig({ rootDir: root, overrides: { server: { health: {} } } })).server.health).toEqual({
    path: "/_hamur/health",
  })
  expect(
    (await loadConfig({ rootDir: root, overrides: { server: { health: { path: "/up" } } } })).server.health,
  ).toEqual({ path: "/up" })
  await expect(loadConfig({ rootDir: root, overrides: { server: { health: { path: "up" } } } })).rejects.toThrow(
    'server.health.path must be a path starting with "/" (got "up")',
  )
})

test("a runtimeConfig key named like the logger's or the metrics endpoint's variable loads without a warning", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const root = await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", runtimeConfig: { logLevel: "x", metricsToken: "t", apiBase: "/api" } }));`,
    })
    await loadConfig({ rootDir: root })
    expect(warn.mock.calls).toEqual([])
  } finally {
    warn.mockRestore()
  }
})

test("app.scripts: false loads in every adapter and only a non-boolean fails", async () => {
  const html = await app({
    "package.json": pkg({ "@hamur/adapter-html": "1" }),
    "hamur.config.ts":
      "import { defineConfig } from " + USE + "\nexport default defineConfig(() => ({ app: { scripts: false } }));",
  })
  expect((await loadConfig({ rootDir: html })).app.scripts).toBe(false)
  const react = await app({
    "package.json": pkg({ "@hamur/adapter-react": "1" }),
    "hamur.config.ts":
      "import { defineConfig } from " + USE + "\nexport default defineConfig(() => ({ app: { scripts: false } }));",
  })
  expect((await loadConfig({ rootDir: react })).app.scripts).toBe(false)
  const bad = await app({
    "package.json": pkg({ "@hamur/adapter-html": "1" }),
    "hamur.config.ts":
      "import { defineConfig } from " + USE + '\nexport default defineConfig(() => ({ app: { scripts: "no" } }));',
  })
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow('app.scripts must be true or false (got "no")')
})

test('app.scripts: false adds scripts: false to a "/**" rule, kept in an entry list\'s first entry', async () => {
  const plain = await app({
    "package.json": pkg({ "@hamur/adapter-html": "1" }),
    "hamur.config.ts":
      "import { defineConfig } from " +
      USE +
      '\nexport default defineConfig(() => ({ app: { scripts: false }, routeRules: { "/**": { noindex: true } } }));',
  })
  expect((await loadConfig({ rootDir: plain })).routeRules["/**"]).toEqual({ noindex: true, scripts: false })
  const list = await app({
    "package.json": pkg({ "@hamur/adapter-html": "1" }),
    "hamur.config.ts":
      "import { defineConfig } from " +
      USE +
      '\nexport default defineConfig(() => ({ app: { scripts: false }, routeRules: { "/**": [{ noindex: true }, { when: { has: [{ type: "header", key: "x" }] }, noindex: false }] } }));',
  })
  expect((await loadConfig({ rootDir: list })).routeRules["/**"]).toEqual([
    { noindex: true, scripts: false },
    { when: { has: [{ type: "header", key: "x" }] }, noindex: false },
  ])
})

test("server.csp.trustedTypes resolves to the app's policies with every adapter, solid included", async () => {
  const solid = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "solid", server: { csp: { trustedTypes: true } } }));`,
  })
  expect((await loadConfig({ rootDir: solid })).server.csp).toMatchObject({ trustedTypes: [] })
  const solidPolicies = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "solid", server: { csp: { trustedTypes: { policies: ["dompurify"] } } } }));`,
  })
  expect((await loadConfig({ rootDir: solidPolicies })).server.csp).toMatchObject({ trustedTypes: ["dompurify"] })
  const malformed = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "solid", server: { csp: { trustedTypes: "on" } } }));`,
  })
  const refusal = await loadConfig({ rootDir: malformed }).then(
    () => "",
    (error: Error) => error.message,
  )
  expect(refusal).toContain(`server.csp.trustedTypes must be a boolean or { policies: string[] } (got "on")`)
  expect(refusal).not.toContain("@hamur/adapter-solid")
  const notObject = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "solid", server: { csp: true } }));`,
  })
  await expect(loadConfig({ rootDir: notObject })).rejects.toThrow(
    `server.csp must be false or an object such as { mode: "auto" } (got true)`,
  )
  const solidOff = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "solid", server: { csp: { trustedTypes: false } } }));`,
  })
  expect((await loadConfig({ rootDir: solidOff })).server.csp).toMatchObject({ trustedTypes: false })
  const react = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", server: { csp: { trustedTypes: { policies: ["dompurify"] } } } }));`,
  })
  expect((await loadConfig({ rootDir: react })).server.csp).toMatchObject({ trustedTypes: ["dompurify"] })
})

test("app.linkProtocols entries are lower-cased at load", async () => {
  const root = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", app: { linkProtocols: ["HTTPS", "Web+Hamur"] } }));`,
  })
  expect((await loadConfig({ rootDir: root })).app.linkProtocols).toEqual(["https", "web+hamur"])
})

test("app.data merges over its defaults and refuses a negative time or an unknown staleReload", async () => {
  const root = await app({
    "package.json": pkg({ "@hamur/adapter-react": "1" }),
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ app: { data: { staleTime: 10000, staleReload: "background" } } }));`,
  })
  expect((await loadConfig({ rootDir: root })).app.data).toEqual({
    staleTime: 10000,
    gcTime: 300000,
    staleReload: "background",
    refreshOnFocus: false,
    refreshOnReconnect: false,
  })
  const bad = await app({
    "package.json": pkg({ "@hamur/adapter-react": "1" }),
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ app: { data: { gcTime: -1, staleReload: "eager" } } }));`,
  })
  const loading = loadConfig({ rootDir: bad })
  await expect(loading).rejects.toThrow("app.data.gcTime must be a finite number of milliseconds, 0 or more (got -1)")
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow(
    'app.data.staleReload must be "blocking" or "background" (got "eager")',
  )
})

test("app.data.refreshOnFocus is false or a finite number of ms, refreshOnReconnect and offlineRetry booleans", async () => {
  const root = await app({
    "package.json": pkg({ "@hamur/adapter-react": "1" }),
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ app: { data: { refreshOnFocus: 5000, refreshOnReconnect: true }, offlineRetry: true } }));`,
  })
  const config = await loadConfig({ rootDir: root })
  expect([config.app.data.refreshOnFocus, config.app.data.refreshOnReconnect, config.app.offlineRetry]).toEqual([
    5000,
    true,
    true,
  ])
  const defaults = await loadConfig({ rootDir: await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) }) })
  expect([defaults.app.data.refreshOnFocus, defaults.app.data.refreshOnReconnect, defaults.app.offlineRetry]).toEqual([
    false,
    false,
    false,
  ])
  const bad = await app({
    "package.json": pkg({ "@hamur/adapter-react": "1" }),
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ app: { data: { refreshOnFocus: true, refreshOnReconnect: "yes" }, offlineRetry: 1 } }));`,
  })
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow(
    "app.data.refreshOnFocus must be false or a finite number of milliseconds, 0 or more (got true)",
  )
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow(
    'app.data.refreshOnReconnect must be a boolean (got "yes")',
  )
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow("app.offlineRetry must be a boolean (got 1)")
  const infinite = await app({
    "package.json": pkg({ "@hamur/adapter-react": "1" }),
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ app: { data: { refreshOnFocus: Infinity } } }));`,
  })
  await expect(loadConfig({ rootDir: infinite })).rejects.toThrow(
    "app.data.refreshOnFocus must be false or a finite number of milliseconds, 0 or more (got Infinity)",
  )
})

test("app.data refuses Infinity, which the client config could not carry", async () => {
  const root = await app({
    "package.json": pkg({ "@hamur/adapter-react": "1" }),
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ app: { data: { staleTime: Infinity, gcTime: Number.POSITIVE_INFINITY } } }));`,
  })
  await expect(loadConfig({ rootDir: root })).rejects.toThrow(
    "app.data.staleTime must be a finite number of milliseconds, 0 or more (got Infinity)",
  )
  await expect(loadConfig({ rootDir: root })).rejects.toThrow(
    "app.data.gcTime must be a finite number of milliseconds, 0 or more (got Infinity)",
  )
})

async function withNodeEnv<T>(value: string, run: () => Promise<T>): Promise<T> {
  const before = process.env.NODE_ENV
  process.env.NODE_ENV = value
  try {
    return await run()
  } finally {
    process.env.NODE_ENV = before
  }
}

const STORAGE = join(import.meta.dir, "../storage/index.ts")

const USE = JSON.stringify(join(import.meta.dir, "use.ts"))
const KIT = JSON.stringify(join(import.meta.dir, "../kit/module.ts"))
const REACT = { "package.json": pkg({ "@hamur/adapter-react": "1" }) }

const MODES = {
  ...REACT,
  "hamur.config.ts": `import { defineConfig } from ${USE}
import { fs, memory } from ${JSON.stringify(STORAGE)}
export default defineConfig(({ mode, dev, test, command }) => ({
  build: { minify: !dev },
  app: { baseURL: test ? "/test/" : mode === "staging" ? "/staging/" : dev ? "/dev/" : "/prod/" },
  storage: { cache: dev ? memory() : fs({ base: ".data/cache" }) },
  runtimeConfig: { public: { command: command ?? "none" } },
}));`,
}

test("a config function reads mode, dev, test and command from the config context", async () => {
  const root = await app(MODES)
  const [build, dev, under, staging] = await withNodeEnv("production", async () => [
    await loadConfig({ rootDir: root }),
    await loadConfig({ rootDir: root, dev: true }),
    await withNodeEnv("test", () => loadConfig({ rootDir: root, dev: true })),
    await loadConfig({ rootDir: root, mode: "staging", command: "build" }),
  ])
  expect([build!.build.minify, build!.app.baseURL, build!.storage.cache!.driver, build!.runtimeConfig.public]).toEqual([
    true,
    "/prod/",
    fs({ base: "" }).driver,
    { command: "none" },
  ])
  expect([dev!.build.minify, dev!.app.baseURL, dev!.storage.cache!.driver]).toEqual([false, "/dev/", memory().driver])
  expect([dev!.mode, under!.app.baseURL]).toEqual(["development", "/test/"])
  expect([staging!.mode, staging!.app.baseURL, staging!.runtimeConfig.public]).toEqual([
    "staging",
    "/staging/",
    { command: "build" },
  ])
})

test("a layer's function runs once per load with the app's context, and its keys merge under the app's", async () => {
  const root = await app({
    ...REACT,
    "hamur.config.ts": `import base from "./base/hamur.config.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ use: [base()], app: { linkProtocols: ["https"] } }));`,
    "base/hamur.config.ts": `import { defineConfig } from ${USE}
export default defineConfig(({ mode, dev }) => {
  globalThis.__hamurLayerCalls = (globalThis.__hamurLayerCalls ?? 0) + 1;
  return { app: { baseURL: dev ? "/layer-dev/" : \`/layer-\${mode}/\`, linkProtocols: ["http", "ftp"] } };
});`,
  })
  const calls = () => (globalThis as Record<string, unknown>).__hamurLayerCalls
  const config = await loadConfig({ rootDir: root, mode: "staging" })
  expect([config.app.baseURL, config.app.linkProtocols, calls()]).toEqual(["/layer-staging/", ["https"], 1])
  expect((await loadConfig({ rootDir: root, dev: true })).app.baseURL).toBe("/layer-dev/")
  expect(calls()).toBe(2)
  delete (globalThis as Record<string, unknown>).__hamurLayerCalls
})

test("the app's function is called a second time with mode production, and an outputDir that depends on the mode fails", async () => {
  const root = await app({
    ...REACT,
    "hamur.config.ts": `import { defineConfig } from ${USE}
export default defineConfig(({ mode }) => ({ outputDir: mode === "staging" ? "out-staging" : ".output" }));`,
  })
  expect((await loadConfig({ rootDir: root })).outputDir).toBe(join(root, ".output"))
  expect((await loadConfig({ rootDir: root, mode: "other" })).outputDir).toBe(join(root, ".output"))
  await expect(loadConfig({ rootDir: root, mode: "staging" })).rejects.toThrow(
    diagnostic(
      "HAMUR_E0018",
      "Invalid config (hamur.config.ts):\n  outputDir depends on mode; hamur preview reads hamur.json from outputDir before it knows the mode",
    ),
  )
})

test("extends, modules, the env blocks and dev fail the load with the line that says what replaces each, a layer's too", async () => {
  const failing = (config: string) =>
    app({
      ...REACT,
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => (${config}));`,
    }).then((rootDir) => loadConfig({ rootDir }))
  const lines: Array<[string, string]> = [
    [
      `{ extends: ["./base"] }`,
      'extends was removed; import the layer and use it: import base from "./layers/base/hamur.config.ts" and use: [base()]',
    ],
    [
      `{ modules: [] }`,
      "modules was removed; list each module in use and pass its options to it: use: [sitemap({ … })]",
    ],
    [
      `{ moduleDependencies: {} }`,
      "moduleDependencies was removed; a module lists the modules it needs in its own use: defineModule({ use: [sitemap({ … })] })",
    ],
    [
      `{ $production: {} }`,
      "$production was removed; export a function and read the context: defineConfig(({ mode }) => ({ … }))",
    ],
    [
      `{ $development: {} }`,
      "$development was removed; export a function and read the context: defineConfig(({ dev }) => ({ … }))",
    ],
    [`{ $env: {} }`, "$env was removed; export a function and read the context: defineConfig(({ mode }) => ({ … }))"],
    [`{ $test: {} }`, "$test was removed; export a function and read the context: defineConfig(({ test }) => ({ … }))"],
    [`{ dev: true }`, "dev is set by the command; read it from the context: defineConfig(({ dev }) => ({ … }))"],
  ]
  for (const [config, line] of lines)
    await expect(failing(config)).rejects.toThrow(
      diagnostic("HAMUR_E0018", `Invalid config (hamur.config.ts):\n  ${line}`),
    )
  const layered = await app({
    ...REACT,
    "hamur.config.ts": `import base from "./base/hamur.config.ts";\nimport { defineConfig } from ${USE}\nexport default defineConfig(() => ({ use: [base()] }));`,
    "base/hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ $production: { ssr: false } }));`,
  })
  await expect(loadConfig({ rootDir: layered })).rejects.toThrow(
    "base/hamur.config.ts: $production was removed; export a function and read the context: defineConfig(({ mode }) => ({ … }))",
  )
  await expect(loadConfig({ rootDir: await app(REACT), overrides: { modules: [] } as never })).rejects.toThrow(
    "overrides: modules was removed; list each module in use and pass its options to it: use: [sitemap({ … })]",
  )
})

test("a layer's srcDir, serverDir, publicDir and name are its own; rootDir, buildDir, outputDir and cacheDir stay the app's", async () => {
  const root = await app({
    ...REACT,
    "hamur.config.ts": `import base from "./base/hamur.config.ts";\nimport { defineConfig } from ${USE}\nexport default defineConfig(() => ({ use: [base()] }));`,
    "base/hamur.config.ts": `import { defineConfig } from ${USE}
export default defineConfig(() => ({ srcDir: "base-src", publicDir: "static", buildDir: ".layer-build", outputDir: "out", cacheDir: "c", name: "x" }));`,
  })
  const config = await loadConfig({ rootDir: root })
  expect([config.srcDir, config.publicDir, config.buildDir, config.outputDir, config.cacheDir]).toEqual([
    join(root, "app"),
    join(root, "public"),
    join(root, ".hamur"),
    join(root, ".output"),
    join(root, "node_modules/.cache/hamur"),
  ])
  expect((config as unknown as Record<string, unknown>).name).toBeUndefined()
  expect(config.layers).toEqual([
    {
      name: "x",
      rootDir: join(root, "base"),
      srcDir: join(root, "base/base-src"),
      serverDir: join(root, "base/server"),
      publicDir: join(root, "base/static"),
    },
  ])
})

test("imports and components were removed: each key fails the load with its line, a layer's too", async () => {
  const base = { "package.json": pkg({ "@hamur/adapter-react": "1" }) }
  const failing = (files: Record<string, string>) =>
    app({ ...base, ...files }).then((rootDir) => loadConfig({ rootDir }))
  const autoImport = "imports.autoImport was removed: import each name in the file that uses it"
  const dirs = "imports.dirs was removed: import each name in the file that uses it"
  const components = "components was removed: import each component in the file that uses it"
  await expect(
    failing({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ imports: { autoImport: true } }));`,
    }),
  ).rejects.toThrow(autoImport)
  await expect(
    failing({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ imports: { autoImport: false } }));`,
    }),
  ).rejects.toThrow(autoImport)
  await expect(
    failing({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ imports: { dirs: ["app/stores"] } }));`,
    }),
  ).rejects.toThrow(dirs)
  await expect(
    failing({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ imports: {} }));`,
    }),
  ).rejects.toThrow("imports was removed: import each name in the file that uses it")
  await expect(
    failing({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ components: true }));`,
    }),
  ).rejects.toThrow(components)
  await expect(
    failing({
      "hamur.config.ts": `import base from "./base/hamur.config.ts";\nimport { defineConfig } from ${USE}\nexport default defineConfig(() => ({ use: [base()] }));`,
      "base/hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ components: false }));`,
    }),
  ).rejects.toThrow(components)
  const both = await failing({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ imports: { autoImport: true, dirs: ["x"] }, components: true }));`,
  }).catch((error: Error) => error.message)
  expect(both).toBe(
    diagnostic("HAMUR_E0018", `Invalid config (hamur.config.ts):\n  ${autoImport}\n  ${dirs}\n  ${components}`),
  )
  await expect(loadConfig({ rootDir: await app(base), overrides: { components: true } as never })).rejects.toThrow(
    components,
  )
})

test("build.sri becomes sha384 where hash pages take 'strict-dynamic', implies crossOrigin anonymous, and false there fails at load", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  const subresources = (config: ResolvedConfig) => ({ sri: config.build.sri, crossOrigin: config.app.crossOrigin })

  expect(subresources(await load({ server: { csp: {} } }))).toEqual({ sri: "sha384", crossOrigin: "anonymous" })
  expect(subresources(await load({ server: { csp: { mode: "hash" } } }))).toEqual({
    sri: "sha384",
    crossOrigin: "anonymous",
  })
  expect(subresources(await load({ server: { csp: { mode: "nonce" } } }))).toEqual({ sri: false, crossOrigin: false })
  expect(subresources(await load({ server: { csp: { strictDynamic: false } } }))).toEqual({
    sri: false,
    crossOrigin: false,
  })
  expect(subresources(await load({ build: { sri: "sha512" } }))).toEqual({ sri: "sha512", crossOrigin: "anonymous" })
  expect(subresources(await load({ build: { sri: "sha256" }, app: { crossOrigin: "use-credentials" } }))).toEqual({
    sri: "sha256",
    crossOrigin: "use-credentials",
  })
  expect(subresources(await load({ build: { sri: "sha384" }, app: { crossOrigin: false } }))).toEqual({
    sri: "sha384",
    crossOrigin: false,
  })
  expect(subresources(await load({ app: { crossOrigin: "anonymous" } }))).toEqual({
    sri: false,
    crossOrigin: "anonymous",
  })
  expect(subresources(await load({ build: { sri: false }, server: { csp: { mode: "nonce" } } }))).toEqual({
    sri: false,
    crossOrigin: false,
  })

  const message =
    "server.csp.strictDynamic on hash pages needs build.sri; set build.sri or server.csp.strictDynamic: false"
  await expect(load({ build: { sri: false }, server: { csp: {} } })).rejects.toThrow(message)
  await expect(load({ build: { sri: false }, server: { csp: { mode: "hash" } } })).rejects.toThrow(message)
  await expect(load({ build: { sri: "md5" as "sha256" } })).rejects.toThrow(
    `build.sri must be "sha256", "sha384", "sha512" or false (got "md5")`,
  )
  await expect(load({ app: { crossOrigin: true as unknown as false } })).rejects.toThrow(
    `app.crossOrigin must be "anonymous", "use-credentials" or false (got true)`,
  )
})

test("a devServer.handlers file that does not exist fails at load, one that does loads", async () => {
  const ok = await app({
    "dev/mock.ts": "export default () => undefined;\n",
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", devServer: { handlers: [{ route: "/__mock/", handler: "./dev/mock.ts" }] } }));\n`,
  })
  expect((await loadConfig({ rootDir: ok })).devServer.handlers).toEqual([
    { route: "/__mock/", handler: "./dev/mock.ts" },
  ])
  const missing = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", devServer: { handlers: [{ route: "/__mock/", handler: "./dev/mock.ts" }] } }));\n`,
  })
  await expect(loadConfig({ rootDir: missing })).rejects.toThrow(
    `devServer.handlers[0].handler "./dev/mock.ts" does not exist`,
  )
})

test("prerender.cache is a boolean, false by default, and prerender.cacheKey a function", async () => {
  const load = async (prerender: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", prerender: ${prerender} }));`,
      }),
    })
  expect((await load("{ cache: true }")).prerender.cache).toBe(true)
  expect(typeof (await load("{ cacheKey: ({ path }) => path }")).prerender.cacheKey).toBe("function")
  await expect(load(`{ cache: "yes" }`)).rejects.toThrow(`prerender.cache must be a boolean (got "yes")`)
  await expect(load(`{ cacheKey: "v1" }`)).rejects.toThrow(
    `prerender.cacheKey must be a function of { path, params } returning a string or undefined (got "v1")`,
  )
})

test("prerender.errorPages is a boolean or an array of integers, [404] by default", async () => {
  const load = async (value: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", prerender: { errorPages: ${value} } }));`,
      }),
    })
  expect((await load("[404, 500]")).prerender.errorPages).toEqual([404, 500])
  expect((await load("false")).prerender.errorPages).toBe(false)
  await expect(load(`"404"`)).rejects.toThrow(
    `prerender.errorPages must be a boolean or an array of status codes (got "404")`,
  )
  await expect(load(`[404, "500"]`)).rejects.toThrow(
    `prerender.errorPages entries must be integer status codes (got "500")`,
  )
})

test("experimental.svelteAsync is a load error outside a svelte app", async () => {
  await expect(
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", experimental: { svelteAsync: true } }));`,
      }),
    }),
  ).rejects.toThrow(
    `experimental.svelteAsync needs svelte as the framework or in experimental.islandLibraries (framework is "react")`,
  )
  const loaded = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "svelte", experimental: { svelteAsync: true } }));`,
    }),
  })
  expect(loaded.experimental.svelteAsync).toBe(true)
  const listed = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", experimental: { svelteAsync: true, islandLibraries: ["svelte"] } }));`,
    }),
  })
  expect(listed.experimental.svelteAsync).toBe(true)
})

test("cloudflare.devBindings loads false and a non-boolean fails the load", async () => {
  const off = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", cloudflare: { devBindings: false } }));`,
    }),
  })
  expect(off.cloudflare.devBindings).toBe(false)
  const bad = await app({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", cloudflare: { devBindings: "no" } }));`,
  })
  await expect(loadConfig({ rootDir: bad })).rejects.toThrow('cloudflare.devBindings must be a boolean (got "no")')
})

test("cloudflare.runWorkerFirst loads true or an array of patterns, and anything else fails the load", async () => {
  const load = async (value: string) =>
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", cloudflare: { runWorkerFirst: ${value} } }));`,
      }),
    })
  expect((await load("true")).cloudflare.runWorkerFirst).toBe(true)
  expect((await load(`["/api/*", "!/api/open/*"]`)).cloudflare.runWorkerFirst).toEqual(["/api/*", "!/api/open/*"])
  await expect(load("false")).rejects.toThrow(
    "cloudflare.runWorkerFirst must be true or an array of patterns that start with",
  )
  await expect(load(`["api/*"]`)).rejects.toThrow(
    "cloudflare.runWorkerFirst must be true or an array of patterns that start with",
  )
})

test("build.chunkSizeWarningLimit is 500 and build.minChunkSize 16384 by default", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const build = (await loadConfig({ rootDir: root })).build
  expect([build.chunkSizeWarningLimit, build.minChunkSize]).toEqual([500, 16384])
  expect(
    (await loadConfig({ rootDir: root, overrides: { build: { minChunkSize: 0, chunkSizeWarningLimit: 0 } } })).build,
  ).toMatchObject({ minChunkSize: 0, chunkSizeWarningLimit: 0 })
  await expect(loadConfig({ rootDir: root, overrides: { build: { minChunkSize: "16k" as never } } })).rejects.toThrow(
    'build.minChunkSize must be a non-negative integer (got "16k")',
  )
})

test("build.inlineStyles is 0 by default; a negative value and a csp that writes no style hash are load errors", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  expect((await load({})).build.inlineStyles).toBe(0)
  expect((await load({ build: { inlineStyles: 4096 } })).build.inlineStyles).toBe(4096)
  expect((await load({ build: { inlineStyles: 4096 }, server: { csp: {} } })).build.inlineStyles).toBe(4096)
  const strict = { directives: { "style-src": ["'self'"] } }
  expect(
    (await load({ build: { inlineStyles: 4096 }, server: { csp: { ...strict, mode: "nonce" } } })).build.inlineStyles,
  ).toBe(4096)
  expect((await load({ build: { inlineStyles: 0 }, server: { csp: strict } })).build.inlineStyles).toBe(0)
  await expect(load({ build: { inlineStyles: -1 } })).rejects.toThrow(
    "build.inlineStyles must be a non-negative integer (got -1)",
  )
  const message = `build.inlineStyles needs 'unsafe-inline' in style-src or server.csp.mode "nonce": the hash of an inline style is not written`
  await expect(load({ build: { inlineStyles: 4096 }, server: { csp: strict } })).rejects.toThrow(message)
  await expect(load({ build: { inlineStyles: 4096 }, server: { csp: { ...strict, mode: "hash" } } })).rejects.toThrow(
    message,
  )
})

test("build.hashSalt is an empty string by default and a number is a load error", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  expect((await load({})).build.hashSalt).toBe("")
  expect((await load({ build: { hashSalt: "pepper" } })).build.hashSalt).toBe("pepper")
  await expect(load({ build: { hashSalt: 1 } as never })).rejects.toThrow("build.hashSalt must be a string (got 1)")
})

test('build.clientBundle is "split" by default; "inline" needs ssr: false, a static preset and the hash history', async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  expect((await load({})).build.clientBundle).toBe("split")
  expect((await load({ build: { clientBundle: "single" } })).build.clientBundle).toBe("single")
  await expect(load({ build: { clientBundle: "one" as never } })).rejects.toThrow(
    'build.clientBundle must be "split", "single" or "inline" (got "one")',
  )
  const inline = await load({ ssr: false, preset: "static", build: { clientBundle: "inline" } })
  expect([inline.build.clientBundle, inline.app.history]).toEqual(["inline", "hash"])
  expect(
    (await load({ ssr: false, preset: "github-pages", app: { history: "hash" }, build: { clientBundle: "inline" } }))
      .app.history,
  ).toBe("hash")
  await expect(
    load({ ssr: false, preset: "static", app: { history: "browser" }, build: { clientBundle: "inline" } }),
  ).rejects.toThrow('build.clientBundle "inline" needs app.history "hash"')
  const placement = 'build.clientBundle "inline" needs ssr: false and the static preset'
  await expect(load({ preset: "static", build: { clientBundle: "inline" } })).rejects.toThrow(placement)
  await expect(load({ ssr: false, preset: "bun", build: { clientBundle: "inline" } })).rejects.toThrow(placement)
  await expect(load({ app: { routeDiscovery: "lazy" }, build: { clientBundle: "single" } })).rejects.toThrow(
    'build.clientBundle "single" needs app.routeDiscovery "initial": lazy discovery loads route chunks',
  )
})

test("build.sourcemapIgnoreList is true by default and must be a boolean", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  expect((await load({})).build.sourcemapIgnoreList).toBe(true)
  expect((await load({ build: { sourcemapIgnoreList: false } })).build.sourcemapIgnoreList).toBe(false)
  await expect(load({ build: { sourcemapIgnoreList: "no" as never } })).rejects.toThrow(
    'build.sourcemapIgnoreList must be a boolean (got "no")',
  )
})

test("build.compileHints is false by default and must be a boolean", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  expect((await load({})).build.compileHints).toBe(false)
  expect((await load({ build: { compileHints: true } })).build.compileHints).toBe(true)
  await expect(load({ build: { compileHints: "yes" as never } })).rejects.toThrow(
    'build.compileHints must be a boolean (got "yes")',
  )
})

test("build.extractAsyncDataHandlers is false by default and must be a boolean", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  expect((await load({})).build.extractAsyncDataHandlers).toBe(false)
  expect((await load({ build: { extractAsyncDataHandlers: true } })).build.extractAsyncDataHandlers).toBe(true)
  await expect(load({ build: { extractAsyncDataHandlers: "yes" as never } })).rejects.toThrow(
    'build.extractAsyncDataHandlers must be a boolean (got "yes")',
  )
})

test("cacheDir defaults to node_modules/.cache/hamur from rootDir, build.cache to false, and both are checked", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  const defaults = await load({})
  expect(defaults.cacheDir).toBe(join(root, "node_modules/.cache/hamur"))
  expect(defaults.build.cache).toBe(false)
  expect((await load({ cacheDir: ".cache", build: { cache: true } })).cacheDir).toBe(join(root, ".cache"))
  expect((await load({ build: { cache: true } })).build.cache).toBe(true)
  await expect(load({ cacheDir: "" })).rejects.toThrow('cacheDir must be a non-empty string (got "")')
  await expect(load({ build: { cache: "yes" as never } })).rejects.toThrow('build.cache must be a boolean (got "yes")')
})

test("prerender.format is directory by default, takes three values, and file refuses app.trailingSlash always", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  expect((await load({})).prerender.format).toBe("directory")
  for (const format of ["directory", "file", "preserve"] as const)
    expect((await load({ prerender: { format } })).prerender.format).toBe(format)
  await expect(load({ prerender: { format: "flat" as never } })).rejects.toThrow(
    'prerender.format must be "directory", "file" or "preserve" (got "flat")',
  )
  await expect(load({ prerender: { format: "file" }, app: { trailingSlash: "always" } })).rejects.toThrow(
    'prerender.format "file" cannot be used with app.trailingSlash "always"',
  )
  expect((await load({ prerender: { format: "preserve" }, app: { trailingSlash: "always" } })).prerender.format).toBe(
    "preserve",
  )
})

test('prerender.workers is 1 by default and takes a positive integer or "auto"', async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  expect((await load({})).prerender.workers).toBe(1)
  expect((await load({ prerender: { workers: 4 } })).prerender.workers).toBe(4)
  expect((await load({ prerender: { workers: "auto" } })).prerender.workers).toBe("auto")
  await expect(load({ prerender: { workers: 0 } })).rejects.toThrow(
    'prerender.workers must be a positive integer or "auto" (got 0)',
  )
  await expect(load({ prerender: { workers: 1.5 } })).rejects.toThrow(
    'prerender.workers must be a positive integer or "auto" (got 1.5)',
  )
  await expect(load({ prerender: { workers: "all" as never } })).rejects.toThrow(
    'prerender.workers must be a positive integer or "auto" (got "all")',
  )
})

test("build.minifyHtml is false by default and must be a boolean", async () => {
  const root = await app({ "package.json": pkg({ "@hamur/adapter-react": "1" }) })
  const load = (overrides: HamurConfig) => loadConfig({ rootDir: root, overrides })
  expect((await load({})).build.minifyHtml).toBe(false)
  expect((await load({ build: { minifyHtml: true } })).build.minifyHtml).toBe(true)
  await expect(load({ build: { minifyHtml: "yes" as never } })).rejects.toThrow(
    'build.minifyHtml must be a boolean (got "yes")',
  )
})

test("experimental.reactCompiler is a load error outside a react app", async () => {
  await expect(
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "vue", experimental: { reactCompiler: true } }));`,
      }),
    }),
  ).rejects.toThrow(
    `experimental.reactCompiler needs react as the framework or in experimental.islandLibraries (framework is "vue")`,
  )
  const loaded = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", experimental: { reactCompiler: true } }));`,
    }),
  })
  expect(loaded.experimental.reactCompiler).toBe(true)
  const listed = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "vue", experimental: { reactCompiler: true, islandLibraries: ["react"] } }));`,
    }),
  })
  expect(listed.experimental.reactCompiler).toBe(true)
})

test("react is a load error outside a react app and defaults to strictMode", async () => {
  await expect(
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "vue", react: { strictMode: false } }));`,
      }),
    }),
  ).rejects.toThrow(`react needs the react adapter (framework is "vue")`)
  const loaded = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "react", react: { identifierPrefix: "x-" } }));`,
    }),
  })
  expect(loaded.react).toEqual({ strictMode: true, identifierPrefix: "x-" })
  expect(
    (
      await loadConfig({
        rootDir: await app({
          "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "vue" }));`,
        }),
      })
    ).react,
  ).toEqual({ strictMode: true })
})

test("the SPA loading template is app/spa-loading-template.html, app.spaLoadingTemplate or nothing", async () => {
  const cfg = `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "html" }));`
  const of = async (files: Record<string, string>) =>
    (await loadConfig({ rootDir: await app({ "hamur.config.ts": cfg, ...files }) })).app.spaLoader
  expect((await of({})).html).toBe("")
  expect((await of({ "app/spa-loading-template.html": "<p>wait</p>" })).html).toBe(
    '<div id="__hamur_loader"><p>wait</p></div>',
  )
  expect((await of({ "app/spa-loading-template.html": "" })).html).toBe("")
  const named = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "html", app: { spaLoadingTemplate: "app/loader.html", spaLoader: { tag: "section", attrs: { class: "a&b" }, location: "within" } } }));`,
      "app/loader.html": "x",
      "app/spa-loading-template.html": "ignored",
    }),
  })
  expect(named.app.spaLoader).toEqual({
    tag: "section",
    attrs: { class: "a&b" },
    location: "within",
    html: '<section id="__hamur_loader" class="a&amp;b">x</section>',
  })
  const off = await loadConfig({
    rootDir: await app({
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "html", app: { spaLoadingTemplate: false } }));`,
      "app/spa-loading-template.html": "x",
    }),
  })
  expect(off.app.spaLoader.html).toBe("")
})

test("a named loading template that is missing fails the load", async () => {
  await expect(
    loadConfig({
      rootDir: await app({
        "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "html", app: { spaLoadingTemplate: "app/loader.html" } }));`,
      }),
    }),
  ).rejects.toThrow("app.spaLoadingTemplate file not found: app/loader.html")
})

describe("--config, --set, logLevel, debug and the rc file", () => {
  const react = { "package.json": pkg({ "@hamur/adapter-react": "1" }) }
  const home = process.env.HOME
  beforeAll(async () => {
    process.env.HOME = await mkdtemp(join(tmpdir(), "hamur-home-"))
  })
  afterAll(async () => {
    await rm(process.env.HOME!, { recursive: true, force: true })
    process.env.HOME = home
  })

  test("a home rc is read under the project rc, and rc: false reads neither", async () => {
    await writeFile(join(process.env.HOME!, ".hamurrc"), "devServer.open=true\ndevServer.port=4100\n")
    try {
      const root = await app({ ...react, ".hamurrc": "devServer.port=4000\n" })
      const config = await loadConfig({ rootDir: root })
      expect([config.devServer.open, config.devServer.port]).toEqual(["/", 4000])
      expect(config.rcFiles).toEqual([join(root, ".hamurrc"), join(process.env.HOME!, ".hamurrc")])
      const none = await loadConfig({ rootDir: root, rc: false })
      expect([none.devServer.open, none.devServer.port, none.rcFiles]).toEqual([false, 3000, []])
    } finally {
      await rm(join(process.env.HOME!, ".hamurrc"), { force: true })
    }
  })

  test("a check's line names a --set only when its value holds the key", async () => {
    const root = await app({
      ...react,
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ devServer: { open: 3 } }));`,
    })
    const message = await loadConfig({ rootDir: root, set: ['devServer={"port":4000}'] }).then(
      () => "",
      (error: Error) => error.message,
    )
    expect(message).toContain("  devServer.open must be")
    expect(message).not.toContain("--set")
    await expect(loadConfig({ rootDir: root, set: ['devServer={"open":5}'] })).rejects.toThrow(
      '--set devServer={"open":5}: devServer.open must be',
    )
  })

  test("configFile loads that file from the root in place of hamur.config.ts; a missing file and another extension fail", async () => {
    const root = await app({
      ...react,
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ app: { baseURL: "/main/" } }));`,
      "hamur.staging.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ app: { baseURL: "/staging/" } }));`,
    })
    expect((await loadConfig({ rootDir: root })).app.baseURL).toBe("/main/")
    expect((await loadConfig({ rootDir: root, configFile: "hamur.staging.config.ts" })).app.baseURL).toBe("/staging/")
    await expect(loadConfig({ rootDir: root, configFile: "missing.config.ts" })).rejects.toThrow(
      "Config file not found: " + join(root, "missing.config.ts"),
    )
    await expect(loadConfig({ rootDir: root, configFile: "x.json" })).rejects.toThrow(
      '--config must name a .ts, .js or .mjs file (got "x.json")',
    )
  })

  test("--set wins over the config file, reads JSON else a string, and key[]= appends to the config's array", async () => {
    const root = await app({
      ...react,
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ app: { baseURL: "/main/" }, devServer: { warmup: ["/a"] } }));`,
    })
    const config = await loadConfig({
      rootDir: root,
      set: ["app.baseURL=/docs/", "outputDir=out", "build.minify=false", "devServer.warmup[]=/b"],
    })
    expect(config.app.baseURL).toBe("/docs/")
    expect(config.outputDir).toBe(join(root, "out"))
    expect(config.build.minify).toBe(false)
    expect(config.devServer.warmup).toEqual(["/a", "/b"])
  })

  test("a --set value that fails a check names the --set", async () => {
    const root = await app(react)
    await expect(loadConfig({ rootDir: root, set: ["app.baseURL=https://x"] })).rejects.toThrow(
      '  --set app.baseURL=https://x: app.baseURL must be a path such as "/docs/" (got "https://x")',
    )
  })

  test("each --set error", async () => {
    const root = await app(react)
    await expect(loadConfig({ rootDir: root, set: ["app.baseURL"] })).rejects.toThrow(
      '--set needs key=value (got "app.baseURL")',
    )
    await expect(loadConfig({ rootDir: root, set: ["rootDir=x"] })).rejects.toThrow(
      "--set rootDir: rootDir is the [root] argument",
    )
    await expect(loadConfig({ rootDir: root, set: ["dev=true"] })).rejects.toThrow(
      "--set dev: dev is set by the command",
    )
    await expect(loadConfig({ rootDir: root, set: ["extends=./base"] })).rejects.toThrow(
      '--set extends=./base: extends was removed; import the layer and use it: import base from "./layers/base/hamur.config.ts" and use: [base()]',
    )
    await expect(loadConfig({ rootDir: root, set: ["$production.ssr=false"] })).rejects.toThrow(
      "--set $production.ssr=false: $production was removed; export a function and read the context: defineConfig(({ mode }) => ({ … }))",
    )
  })

  test("--set refuses use and a module's options, and still reaches a core key", async () => {
    const root = await app({
      ...react,
      "sitemap.ts": `import { defineModule } from ${KIT};\nexport default defineModule({ meta: { name: "sitemap" } });`,
      "hamur.config.ts": `import sitemap from "./sitemap.ts";\nimport { defineConfig } from ${USE}\nexport default defineConfig(() => ({ use: [sitemap({ hostname: "https://a.example" })] }));`,
    })
    const refused = diagnostic(
      "HAMUR_E0264",
      '--set cannot change use or a module\'s options; read the value with env("NAME") in the config',
    )
    for (const set of ["use=[]", "use[]=x", "sitemap.hostname=https://b.example"])
      await expect(loadConfig({ rootDir: root, set: [set] })).rejects.toThrow(refused)
    expect((await loadConfig({ rootDir: root, set: ["ssr=false"] })).ssr).toBe(false)
  })

  test("--set refuses __proto__, constructor and prototype in its path and pollutes nothing", async () => {
    const root = await app(react)
    await expect(loadConfig({ rootDir: root, set: ["__proto__.polluted=1"] })).rejects.toThrow(
      '--set __proto__.polluted=1: "__proto__" cannot be a key',
    )
    await expect(loadConfig({ rootDir: root, set: ["app.constructor.x=1"] })).rejects.toThrow(
      '--set app.constructor.x=1: "constructor" cannot be a key',
    )
    await expect(loadConfig({ rootDir: root, set: ["app.prototype=1"] })).rejects.toThrow(
      '--set app.prototype=1: "prototype" cannot be a key',
    )
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  test("logLevel is info by default, takes the seven levels, and a bad value lists them", async () => {
    const root = await app(react)
    expect((await loadConfig({ rootDir: root })).logLevel).toBe("info")
    await expect(loadConfig({ rootDir: root, overrides: { logLevel: "loud" as never } })).rejects.toThrow(
      'logLevel must be one of "trace", "debug", "info", "warn", "error", "fatal", "silent" (got "loud")',
    )
  })

  test("debug is off by default, true is every kind, an object its own, and --debug turns every kind on", async () => {
    const root = await app(react)
    const off = { hooks: false, templates: false, modules: false }
    const all = { hooks: true, templates: true, modules: true }
    expect((await loadConfig({ rootDir: root })).debug).toEqual(off)
    expect((await loadConfig({ rootDir: root, overrides: { debug: true } })).debug).toEqual(all)
    expect((await loadConfig({ rootDir: root, overrides: { debug: { hooks: true } } })).debug).toEqual({
      ...off,
      hooks: true,
    })
    expect((await loadConfig({ rootDir: root, debug: true })).debug).toEqual(all)
    await expect(loadConfig({ rootDir: root, overrides: { debug: "yes" as never } })).rejects.toThrow(
      'debug must be a boolean or { hooks?, templates?, modules? } (got "yes")',
    )
    await expect(loadConfig({ rootDir: root, overrides: { debug: { hooks: 1 } as never } })).rejects.toThrow(
      "debug.hooks must be a boolean (got 1)",
    )
    await expect(loadConfig({ rootDir: root, overrides: { debug: { plugins: true } as never } })).rejects.toThrow(
      "debug.plugins is not an option",
    )
  })

  test("a project .hamurrc is read and listed; the config file's devServer.port wins over the rc's, and wasSet counts the rc", async () => {
    const root = await app({
      ...react,
      ".hamurrc": "devServer.open=true\ndevServer.port=4000\ndevServer.host=0.0.0.0\n",
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ devServer: { port: 5000 } }));`,
    })
    const config = await loadConfig({ rootDir: root })
    expect(config.devServer.open).toBe("/")
    expect(config.devServer.port).toBe(5000)
    expect(config.devServer.host).toBe("0.0.0.0")
    expect(config.rcFiles).toEqual([join(root, ".hamurrc")])
    expect(config.configFile).toBe(join(root, "hamur.config.ts"))
    const rcOnly = await app({ ...react, ".hamurrc": "devServer.port=4000\n" })
    expect(wasSet(await loadConfig({ rootDir: rcOnly }), "devServer.port")).toBe(true)
  })

  test("ssr=false in an rc file fails with its line; a wrong value names the rc line after the check's message", async () => {
    const root = await app({ ...react, ".hamurrc": "# mine\ndevServer.open=true\nssr=false\n" })
    await expect(loadConfig({ rootDir: root })).rejects.toThrow(
      '.hamurrc:3: HAMUR_E0036 "ssr" cannot be set in an rc file; it holds developer settings (devServer, logLevel, debug); set it in hamur.config.ts',
    )
    const typed = await app({ ...react, ".hamurrc": "devServer.open=3\n" })
    await expect(loadConfig({ rootDir: typed })).rejects.toThrow(
      'devServer.open must be a boolean or a path starting with "/" (got 3), from .hamurrc:1',
    )
    const covered = await app({
      ...react,
      ".hamurrc": "devServer.open=3\n",
      "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ devServer: { open: 4 } }));`,
    })
    const message = await loadConfig({ rootDir: covered }).then(
      () => "",
      (error: Error) => error.message,
    )
    expect(message).toContain('devServer.open must be a boolean or a path starting with "/" (got 4)')
    expect(message).not.toContain("from .hamurrc")
  })

  test("logLevel in an rc file sets the build logger's level, and --log-level wins over it", async () => {
    const root = await app({ ...react, ".hamurrc": "logLevel=warn\n" })
    const env = process.env.HAMUR_LOG_LEVEL
    delete process.env.HAMUR_LOG_LEVEL
    const previous = setBuildLogLevel("info")
    try {
      await loadConfig({ rootDir: root })
      expect(buildLogger().level).toBe("warn")
      setBuildLogLevel("info")
      await loadConfig({ rootDir: root, logLevel: "error" })
      expect(buildLogger().level).toBe("error")
    } finally {
      setBuildLogLevel(previous)
      if (env !== undefined) process.env.HAMUR_LOG_LEVEL = env
    }
  })
})
