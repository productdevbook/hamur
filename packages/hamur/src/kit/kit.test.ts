import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { mkdir, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, sep } from "node:path"
import { pathToFileURL } from "node:url"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { textOutput } from "../../../../tests/utils/cli-output.ts"
import { createContext, rescanSources, type HamurContext } from "../build/context.ts"
import { publicFileGuard } from "../dev/public-guard.ts"
import { accessRuleOf, type RouteRule, type RouteRuleTable } from "../shared/route-rules.ts"
import { info as infoCommand } from "../cli/commands/info.ts"
import { adapterContext, runBuild } from "../build/shared.ts"
import { setBuildLogSink } from "../log/index.ts"
import { activeHamur, adapterPackageOf, kitState, withHamur } from "./context.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"
import * as kit from "./index.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { memory } from "../storage/index.ts"
import devtools from "../../../devtools/src/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function withModule(setup: (hamur: HamurContext) => void | Promise<void>, dev = false): Promise<HamurContext> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  return createContext({
    rootDir: app.root,
    dev,
    overrides: { use: [kit.defineModule({ meta: { name: "test" }, setup: (_options, hamur) => setup(hamur) })()] },
  })
}

test("every context function throws outside a module", () => {
  const calls: Array<() => unknown> = [
    () => kit.useHamur(),
    () => kit.addPage({ name: "a", path: "/a", file: "/a.ts" }),
    () => kit.extendPages(() => {}),
    () => kit.addLayout({ name: "a", file: "/a.ts" }),
    () => kit.addRouteMiddleware({ path: "/a.ts", global: true }),
    () => kit.addAppPlugin("/a.ts"),
    () => kit.addAppEvents("/a.ts"),
    () => kit.addTool({ src: "/a.ts" }),
    () => kit.setLogSink("/a.ts"),
    () => kit.addAdapter({ name: "a", from: "/a.js" }),
    () => kit.addTemplate({ filename: "a", getContents: () => "" }),
    () => kit.addTypeTemplate({ filename: "a.d.ts", getContents: () => "" }),
    () => kit.addBunPlugin({ name: "a", setup() {} }),
    () => kit.addImportHook({ name: "a", filter: { id: /^a$/ }, resolve: () => undefined }),
    () => kit.addServerAssets({ name: "a", dir: "/a" }),
    () => kit.addServerGraphQL({ schema: "/a.graphql", resolvers: "/a.ts" }),
    () => kit.addTransform({ name: "a", transform: () => undefined }),
    () => kit.addIslandDirective({ name: "hover", entry: "/hover.ts" }),
    () => kit.updateRuntimeConfig({}),
    () => kit.setGlobalHead({}),
    () => kit.addRouteRules({}),
    () => kit.addPublicAssets({ dir: "/a" }),
    () => kit.emitPublicAsset("/a.txt", "x"),
    () => kit.addDevServerHandler({ route: "/a", handler: () => undefined }),
    () => kit.addWatchFile("/a"),
    () => kit.addWatchDir("/a"),
    () => kit.useDevChannel(),
    () => kit.hasStorageMount("session"),
    () => kit.isIgnored("app/pages/_a.ts"),
    () => kit.addHighlightLanguage({ name: "a", tokenize: () => [] }),
    () => kit.setStylePreprocessor(async ({ code }) => ({ code, dependencies: [] })),
    () => kit.addDevtoolsTab({ name: "a", title: "A", icon: "A", view: { type: "iframe", src: "/a" } }),
    () => kit.addDevtoolsApp({ name: "a", title: "A", icon: "A", entry: "/a.ts" }),
    () => kit.extendDevtoolsRpc("a:b", () => 1),
    () => kit.useDevtoolsRegistry(),
    () => kit.startDevProcess({ name: "a", command: "a" }),
  ]
  for (const call of calls) expect(call).toThrow("hamur/kit used outside a module")
})

test("the context stays set across awaits in an async setup and is cleared after", async () => {
  let seen: HamurContext | undefined
  const hamur = await withModule(async () => {
    await Bun.sleep(1)
    seen = kit.useHamur()
  })
  expect(seen).toBe(hamur)
  expect(() => kit.useHamur()).toThrow()
})

test("two runs that overlap each keep their own context across awaits, whichever finishes first", async () => {
  const first = { name: "first" } as unknown as HamurContext
  const second = { name: "second" } as unknown as HamurContext
  const seen: HamurContext[] = []
  const run = (hamur: HamurContext, before: number, after: number) =>
    withHamur(hamur, async () => {
      await Bun.sleep(before)
      seen.push(kit.useHamur())
      await Bun.sleep(after)
      seen.push(kit.useHamur())
    })
  await Promise.all([run(first, 1, 30), run(second, 5, 1)])
  expect(seen.filter((hamur) => hamur === first)).toHaveLength(2)
  expect(seen.filter((hamur) => hamur === second)).toHaveLength(2)
  expect(() => kit.useHamur()).toThrow()
})

test("the context stays set in the callbacks of a plugin during a real build", async () => {
  const app = await createApp({ "entry.ts": `import value from "probe:value"\nexport default value\n` })
  apps.push(app)
  const hamur = await withModule(() => {})
  const seen: Record<string, HamurContext | undefined> = {}
  const result = await runBuild(
    {
      entrypoints: [join(app.root, "entry.ts")],
      plugins: [
        {
          name: "probe",
          setup(build) {
            build.onStart(() => {
              seen.start = activeHamur()
            })
            build.onResolve({ filter: /^probe:value$/ }, () => {
              seen.resolve = activeHamur()
              return { path: "value", namespace: "probe" }
            })
            build.onLoad({ filter: /.*/, namespace: "probe" }, async () => {
              await Bun.sleep(1)
              seen.load = activeHamur()
              return { contents: "export default 1", loader: "js" }
            })
            build.onEnd(() => {
              seen.end = activeHamur()
            })
          },
        },
      ],
    },
    "client",
    hamur,
  )
  expect(result.success).toBe(true)
  expect(seen).toEqual({ start: hamur, resolve: hamur, load: hamur, end: hamur })
  expect(activeHamur()).toBeUndefined()
})

test("under hamur dev the app's own adapter gets hmr and an island library's does not", async () => {
  const hamur = await withModule(() => {})
  expect(adapterContext(hamur, "client", true).hmr).toBe(true)
  expect(adapterContext(hamur, "client", true, { ...hamur.adapter, name: "solid" }).hmr).toBe(false)
  expect(adapterContext(hamur, "client", false).hmr).toBe(false)
})

test("setStylePreprocessor gives the adapters preprocessStyle, which is absent without it, and a second call names the module that set it", async () => {
  const preprocess = async ({ code }: { code: string }) => ({ code: `/* ${code} */`, dependencies: [] })
  const without = await withModule(() => {})
  expect(adapterContext(without, "client").preprocessStyle).toBeUndefined()
  const hamur = await withModule(() => kit.setStylePreprocessor(preprocess))
  for (const target of ["client", "server"] as const)
    expect(adapterContext(hamur, target).preprocessStyle).toBe(preprocess)
  expect(await adapterContext(hamur, "client").preprocessStyle!({ lang: "scss", code: "a", file: "/a.vue" })).toEqual({
    code: "/* a */",
    dependencies: [],
  })
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const twice = createContext({
    rootDir: app.root,
    overrides: {
      use: [
        kit.defineModule({ meta: { name: "@hamur/css" }, setup: () => kit.setStylePreprocessor(preprocess) })(),
        kit.defineModule({ meta: { name: "other" }, setup: () => kit.setStylePreprocessor(preprocess) })(),
      ],
    },
  })
  await expect(twice).rejects.toThrow('hamur/kit: a style preprocessor is set twice, by "@hamur/css" and "other"')
})

test("setLogSink switches the build logger when the setup returns, and the sink may forward to the default one", async () => {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  await app.write(
    "logs/sink.ts",
    "import { defineLogSink } from " +
      JSON.stringify("hamur/server") +
      ";\nexport default defineLogSink((options) => { const seen = (globalThis as any).__c921Unit ??= []; seen.push({ level: options.level, format: options.format, forwards: options.defaultSink !== undefined }); return { write(record) { seen.push(record.msg); options.defaultSink?.write(record); } }; });\n",
  )
  const seen: unknown[] = ((globalThis as any).__c921Unit = [])
  const log = spyOn(console, "log").mockImplementation(() => {})
  try {
    await createContext({
      rootDir: app.root,
      overrides: {
        use: [
          kit.defineModule({ meta: { name: "logs" }, setup: () => kit.setLogSink(join(app.root, "logs/sink.ts")) })(),
        ],
      },
    })
    kit.useLogger("c921").info("after setup")
    expect(seen[0]).toMatchObject({ forwards: true })
    expect(seen).toContain("after setup")
    expect(log.mock.calls.some(([line]) => String(line).includes("after setup"))).toBe(true)
  } finally {
    log.mockRestore()
    setBuildLogSink(undefined)
  }
})

test("a second setLogSink names both modules, and a file without a defineLogSink default export fails", async () => {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const good =
    "import { defineLogSink } from " +
    JSON.stringify("hamur/server") +
    ";\nexport default defineLogSink(() => ({ write() {} }));\n"
  await app.write("logs/a.ts", good)
  await app.write("logs/b.ts", good)
  await app.write("logs/bad.ts", "export default 1;\n")
  const use = (name: string, file: string) =>
    kit.defineModule({ meta: { name }, setup: () => kit.setLogSink(join(app.root, file)) })
  try {
    await expect(
      createContext({
        rootDir: app.root,
        overrides: {
          use: [
            kit.defineModule({
              meta: { name: "both" },
              setup: () => (kit.setLogSink(join(app.root, "logs/a.ts")), kit.setLogSink(join(app.root, "logs/b.ts"))),
            })(),
          ],
        },
      }),
    ).rejects.toThrow(
      'hamur/kit: the log sink is set twice, by module "both" (logs/a.ts) and module "both" (logs/b.ts)',
    )
    await expect(
      createContext({ rootDir: app.root, overrides: { use: [use("a", "logs/a.ts")(), use("b", "logs/b.ts")()] } }),
    ).rejects.toThrow('hamur/kit: the log sink is set twice, by module "a" (logs/a.ts) and module "b" (logs/b.ts)')
    await expect(
      createContext({ rootDir: app.root, overrides: { use: [use("bad", "logs/bad.ts")()] } }),
    ).rejects.toThrow("logs/bad.ts cannot be the log sink: it must default-export defineLogSink(…)")
    await expect(
      createContext({
        rootDir: app.root,
        overrides: {
          use: [kit.defineModule({ meta: { name: "rel" }, setup: () => kit.setLogSink("./logs/a.ts") })()],
        },
      }),
    ).rejects.toThrow('hamur/kit: setLogSink src "./logs/a.ts" must be an absolute path or a package specifier')
  } finally {
    setBuildLogSink(undefined)
  }
})

const litAdapter = (contract: string) =>
  `export default { name: "lit", ${contract}extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: [] };`

test('framework "lit" loads the adapter a module registered with addAdapter, with no @hamur/adapter-lit package', async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "lit" }));`,
  )
  apps.push(app)
  const from = join(app.root, "lit/adapter.js")
  await app.write("lit/adapter.js", litAdapter(`contract: ${ADAPTER_CONTRACT}, `))
  const hamur = await createContext({
    rootDir: app.root,
    overrides: {
      use: [kit.defineModule({ meta: { name: "lit" }, setup: () => kit.addAdapter({ name: "lit", from }) })()],
    },
  })
  expect(hamur.adapter.name).toBe("lit")
  expect(hamur.adapter.contract).toBe(ADAPTER_CONTRACT)
  expect(kitState(hamur).adapters).toEqual([{ name: "lit", from, by: "lit", base: import.meta.dir }])
  expect(hamur.routes.map((route) => route.path)).toContain("/")
})

test('framework "qwik", first-party but not published yet, loads the adapter a module registered with addAdapter', async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "qwik" }));`,
  )
  apps.push(app)
  const from = join(app.root, "qwik/adapter.js")
  await app.write(
    "qwik/adapter.js",
    litAdapter(`contract: ${ADAPTER_CONTRACT}, `).replace('name: "lit"', 'name: "qwik"'),
  )
  const hamur = await createContext({
    rootDir: app.root,
    overrides: {
      use: [kit.defineModule({ meta: { name: "qwik" }, setup: () => kit.addAdapter({ name: "qwik", from }) })()],
    },
  })
  expect(hamur.adapter.name).toBe("qwik")
})

test("a module in its own directory registers the adapter package installed next to it, and the build keys composables on that package", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import lit from "./mods/lit/module.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "lit", use: [lit()] }));`,
  )
  apps.push(app)
  await app.write(
    "mods/lit/module.ts",
    "import { addAdapter, defineModule } from " +
      JSON.stringify("hamur/kit") +
      ';\nexport default defineModule({ meta: { name: "lit" }, setup: () => addAdapter({ name: "lit", from: "hamur-lit/adapter" }) });\n',
  )
  await app.write(
    "mods/lit/node_modules/hamur-lit/package.json",
    JSON.stringify({ name: "hamur-lit", version: "1.0.0", type: "module", exports: { "./adapter": "./adapter.js" } }),
  )
  await app.write("mods/lit/node_modules/hamur-lit/adapter.js", litAdapter(`contract: ${ADAPTER_CONTRACT}, `))
  const hamur = await createContext({ rootDir: app.root })
  expect(hamur.adapter.name).toBe("lit")
  expect(kitState(hamur).adapters).toEqual([
    { name: "lit", from: "hamur-lit/adapter", by: "lit", base: join(app.root, "mods/lit") },
  ])
  expect(adapterPackageOf(hamur)).toBe("hamur-lit")
})

test("addAdapter refuses a call after setup, a first-party name, a name two modules add, and an adapter without the contract", async () => {
  await expect(
    withModule(
      (hamur) => void hamur.hooks.hook("modules:done", () => kit.addAdapter({ name: "lit", from: "/lit.js" })),
    ),
  ).rejects.toThrow("hamur/kit: addAdapter() needs the config unfrozen; call it in setup")
  await expect(withModule(() => kit.addAdapter({ name: "react", from: "/react.js" }))).rejects.toThrow(
    'hamur/kit: addAdapter name "react" is a first-party adapter; install @hamur/adapter-react',
  )
  await expect(withModule(() => kit.addAdapter({ name: "lit", from: "./lit.js" }))).rejects.toThrow(
    'hamur/kit: addAdapter from "./lit.js" must be an absolute path or a package specifier',
  )
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "lit" }));`,
  )
  apps.push(app)
  await app.write("lit/none.js", litAdapter(""))
  await app.write("lit/two.js", litAdapter("contract: 1, "))
  const add = (name: string, file: string) =>
    kit.defineModule({ meta: { name }, setup: () => kit.addAdapter({ name: "lit", from: join(app.root, file) }) })
  await expect(
    createContext({ rootDir: app.root, overrides: { use: [add("a", "lit/none.js")(), add("b", "lit/two.js")()] } }),
  ).rejects.toThrow('hamur/kit: addAdapter "lit" is already registered by module "a", and module "b" adds it again')
  const twice = kit.defineModule({
    meta: { name: "a" },
    setup: () => (
      kit.addAdapter({ name: "lit", from: join(app.root, "lit/none.js") }),
      kit.addAdapter({ name: "lit", from: join(app.root, "lit/two.js") })
    ),
  })
  await expect(createContext({ rootDir: app.root, overrides: { use: [twice()] } })).rejects.toThrow(
    'hamur/kit: addAdapter "lit" is already registered by module "a"',
  )
  const none = join(app.root, "lit/none.js")
  await expect(createContext({ rootDir: app.root, overrides: { use: [add("a", "lit/none.js")()] } })).rejects.toThrow(
    none + " (" + none + ") sets no contract; this hamur supports adapter contract 2",
  )
  const two = join(app.root, "lit/two.js")
  await expect(createContext({ rootDir: app.root, overrides: { use: [add("a", "lit/two.js")()] } })).rejects.toThrow(
    'Adapter "lit" (' + two + ") implements contract 1; this hamur supports adapter contract 2",
  )
})

test("isIgnored answers the scans' rules from a module: prefix, dot, globs and .hamurignore, never a reserved name", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, ".hamurignore": "scratch/\n" },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ignore: ["**/*.draft.*"] }));`,
  )
  apps.push(app)
  let answers: boolean[] = []
  await createContext({
    rootDir: app.root,
    overrides: {
      use: [
        kit.defineModule({
          meta: { name: "test" },
          setup: () => {
            answers = [
              "app/pages/index.ts",
              "app/pages/_x.ts",
              "app/pages/_error.ts",
              "app/pages/.x.ts",
              "app/pages/a.draft.ts",
              "scratch/",
              "scratch/a.ts",
              join(app.root, "app/pages/a.draft.ts"),
            ].map((path) => kit.isIgnored(path))
          },
        })(),
      ],
    },
  })
  expect(answers).toEqual([false, true, false, true, true, true, true, true])
})

test("hasStorageMount answers for a declared mount, the preset's session default and an unknown name", async () => {
  const seen: Record<string, boolean[]> = {}
  for (const preset of ["bun", "vercel", "cloudflare"]) {
    const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
    apps.push(app)
    const names = ["cache", "session", "data", "missing"]
    await createContext({
      rootDir: app.root,
      overrides: {
        preset,
        storage: { cache: memory() },
        use: [
          kit.defineModule({
            meta: { name: "test" },
            setup: () => void (seen[preset] = names.map(kit.hasStorageMount)),
          })(),
        ],
      },
    })
  }
  expect(seen).toEqual({
    bun: [true, true, true, false],
    vercel: [true, false, true, false],
    cloudflare: [true, false, true, false],
  })

  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "wrangler.json": JSON.stringify({ kv_namespaces: [{ binding: "SESSION", id: "x" }] }),
  })
  apps.push(app)
  let kv: boolean | undefined
  await createContext({
    rootDir: app.root,
    overrides: {
      preset: "cloudflare",
      use: [kit.defineModule({ meta: { name: "test" }, setup: () => void (kv = kit.hasStorageMount("session")) })()],
    },
  })
  expect(kv).toBe(true)
})

test("presetFeatures gives a preset's traits and throws for a preset the build does not list", () => {
  expect(kit.presetFeatures("bun")).toEqual({
    websockets: "stable",
    pubsub: "stable",
    streaming: "stable",
    metrics: "stable",
    imageTransforms: "stable",
    envSecrets: "stable",
    durableObjects: "unsupported",
  })
  expect(kit.presetFeatures("node")).toMatchObject({ imageTransforms: "unsupported" })
  expect(kit.presetFeatures("node").imageService).toBeUndefined()
  expect(kit.presetFeatures("vercel")).toMatchObject({ imageTransforms: "unsupported", imageService: "vercel" })
  expect(kit.presetFeatures("netlify")).toMatchObject({ imageTransforms: "unsupported", imageService: "netlify" })
  expect(() => kit.presetFeatures("unlisted")).toThrow('Unknown preset "unlisted"')
})

test("runtimeName and runsOn read a preset's runtime, so every static preset counts as static", () => {
  const staticPresets = [
    "static",
    "cloudflare-pages-static",
    "cloudflare-static",
    "vercel-static",
    "netlify-static",
    "zeabur-static",
    "github-pages",
    "gitlab-pages",
  ]
  expect(staticPresets.map((name) => kit.runtimeName(name))).toEqual(staticPresets.map(() => "static"))
  expect(["bun", "cloudflare-pages", "vercel", "unlisted"].map((name) => kit.runtimeName(name))).toEqual([
    "bun",
    "cloudflare",
    "vercel",
    "unlisted",
  ])
  expect(kit.runsOn(["bun", "static"], "vercel-static")).toBe(true)
  expect(kit.runsOn(["bun", "static"], "bun-compile")).toBe(true)
  expect(kit.runsOn(["bun", "static"], "vercel")).toBe(false)
})

test("accessFingerprint changes with the paths the access rules protect, never with a credential or an address", () => {
  const of = (routeRules: Record<string, unknown>) => kit.accessFingerprint({ routeRules } as unknown as HamurContext)
  const protects = (routeRules: Record<string, unknown>, path: string) =>
    accessRuleOf(routeRules as RouteRuleTable, true)(path) !== undefined
  const basicAuth = (password: string) => ({ basicAuth: { username: "ada", password } })
  const one = { "/docs/**": basicAuth("one"), "/": { swr: 60 } }
  expect(of(one)).toMatch(/^[0-9a-f]{64}$/)
  expect(of({ "/docs/**": basicAuth("two") })).toBe(of(one))
  expect(of({ "/docs/**": { ipRestriction: { allow: ["10.0.0.0/8"] } } })).toBe(
    of({ "/docs/**": { ipRestriction: { allow: ["10.1.0.0/16"] } } }),
  )
  expect(of({})).toBe(of({ "/": { swr: 60 } }))
  const tables = [
    {},
    one,
    { "/news/**": basicAuth("one") },
    { "/docs/**": { ipRestriction: { allow: ["10.0.0.0/8"] } } },
    { ...one, "/docs/open": { basicAuth: false } },
    {
      "/docs/**": [{ when: { has: [{ type: "header", key: "x" }] }, ...basicAuth("one") }],
      "/news/a": basicAuth("one"),
    },
  ]
  expect(new Set(tables.map(of)).size).toBe(tables.length)
  expect(protects(one, "/docs/open")).toBe(true)
  expect(protects({ ...one, "/docs/open": { basicAuth: false } }, "/docs/open")).toBe(false)
})

test("runsScheduledTasks is true where the preset check lets scheduledTasks through", () => {
  const presets = ["bun", "bun-compile", "node", "render", "vercel", "netlify", "cloudflare"]
  expect(presets.filter((name) => !kit.runsScheduledTasks(name))).toEqual([])
  const refused = ["cloudflare-pages", "static", "cloudflare-static", "node-middleware", "unlisted"]
  expect(refused.filter((name) => kit.runsScheduledTasks(name))).toEqual([])
})

test("createResolver takes a file URL, a file or a directory", () => {
  const file = join(import.meta.dir, "kit.ts")
  expect(kit.createResolver(pathToFileURL(file).href).resolve("./x", "y.ts")).toBe(join(import.meta.dir, "x/y.ts"))
  expect(kit.createResolver(file).resolve("a.ts")).toBe(join(import.meta.dir, "a.ts"))
  expect(kit.createResolver(import.meta.dir).resolvePath("./kit.ts")).toBe(file)
  const dotted = mkdtempSync(join(tmpdir(), "shop.v2-"))
  try {
    expect(kit.createResolver(dotted).resolve("a.ts")).toBe(join(dotted, "a.ts"))
  } finally {
    rmSync(dotted, { recursive: true, force: true })
  }
})

test("extendPages edits the scanned routes; addPage appends with children", async () => {
  const hamur = await withModule(() => {
    kit.addPage({
      name: "extra",
      path: "/extra",
      file: "/extra.ts",
      children: [{ name: "extra-child", path: "child", file: "/child.ts" }],
    })
    kit.extendPages((routes) => {
      routes.find((route) => route.name === "index")!.path = "/home"
    })
  })
  expect(hamur.routes.map((route) => [route.name, route.path, route.children.length])).toEqual([
    ["index", "/home", 0],
    ["extra", "/extra", 1],
  ])
})

test("an app layout of the same name wins over the module's; module middleware are listed in order; module app plugins run first", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/layouts/default.ts": `export default () => "";`,
    "app/middleware/auth.ts": `export default () => {};`,
    "app/plugins/own.ts": `export default () => {};`,
  })
  apps.push(app)
  const hamur = await createContext({
    rootDir: app.root,
    overrides: {
      use: [
        kit.defineModule({
          setup: () => {
            kit.addLayout({ name: "default", file: "/module/default.ts" })
            kit.addLayout({ name: "wide", file: "/module/wide.ts" })
            kit.addRouteMiddleware({ path: "/module/track.ts", global: true })
            kit.addRouteMiddleware({ path: "/module/audit.ts", global: true })
            kit.addAppPlugin({ src: "/module/plugin.ts", mode: "client" })
          },
        })(),
      ],
    },
  })
  expect(hamur.layouts.map((layout) => layout.file)).toEqual([
    join(app.root, "app/layouts/default.ts"),
    "/module/wide.ts",
  ])
  expect(hamur.middleware).toEqual([{ path: "/module/track.ts" }, { path: "/module/audit.ts" }])
  expect(hamur.plugins.map((plugin) => plugin.src)).toEqual(["/module/plugin.ts", join(app.root, "app/plugins/own.ts")])
})

test("the kit addRouteMiddleware refuses a name and a call without global: true", async () => {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const message =
    "hamur/kit: addRouteMiddleware takes { path, global: true }; export a middleware for some pages from the module's package and import it in the page"
  for (const entry of [{ name: "auth", path: "/module/auth.ts" }, { path: "/module/auth.ts" }]) {
    await expect(
      createContext({
        rootDir: app.root,
        overrides: { use: [kit.defineModule({ setup: () => kit.addRouteMiddleware(entry as never) })()] },
      }),
    ).rejects.toThrow(message)
  }
})

test("addAppPlugin returns the plugin's file as #hamur/plugins names it, and keeps islands normalised", async () => {
  let files: string[] = []
  let read = ""
  const hamur = await withModule((hamur) => {
    read = join(hamur.options.rootDir, "app/pages/index.ts")
    files = [
      kit.addAppPlugin(join(hamur.options.rootDir, "modules/plain.ts")),
      kit.addAppPlugin({
        src: join(hamur.options.rootDir, "modules/read.ts"),
        mode: "all",
        payload: ["read"],
        islands: { files: [read], links: true },
      }),
      kit.addAppPlugin({ src: join(hamur.options.rootDir, "modules/quiet.ts"), islands: {} }),
    ]
  })
  expect(files).toEqual(["modules/plain.ts", "modules/read.ts", "modules/quiet.ts"])
  expect(hamur.plugins.slice(0, 3)).toEqual([
    { src: join(hamur.options.rootDir, "modules/plain.ts") },
    {
      src: join(hamur.options.rootDir, "modules/read.ts"),
      mode: "all",
      payload: ["read"],
      islands: { files: [read], links: true },
    },
    { src: join(hamur.options.rootDir, "modules/quiet.ts"), islands: { files: [], links: false } },
  ])
})

test("addAppPlugin refuses islands of the wrong shape, a file that is not an absolute file path, and a server plugin", async () => {
  const add = (islands: unknown, mode?: "server") =>
    withModule((hamur) => {
      kit.addAppPlugin({ src: join(hamur.options.rootDir, "p.ts"), ...(mode ? { mode } : {}), islands } as never)
    })
  await expect(add([])).rejects.toThrow("hamur/kit: addAppPlugin islands must be { files?, links? } (got an array)")
  await expect(add({ files: "a.ts" })).rejects.toThrow(
    "hamur/kit: addAppPlugin islands must be { files?, links? } (got an object)",
  )
  await expect(add({ files: ["a.ts"] })).rejects.toThrow(
    'hamur/kit: addAppPlugin islands.files entry "a.ts" must be the absolute path of a file',
  )
  await expect(add({ files: ["/no/such/file.ts"] })).rejects.toThrow(
    'hamur/kit: addAppPlugin islands.files entry "/no/such/file.ts" must be the absolute path of a file',
  )
  await expect(add({ links: "yes" })).rejects.toThrow(
    'hamur/kit: addAppPlugin islands.links must be a boolean (got "yes")',
  )
  await expect(add({}, "server")).rejects.toThrow(
    'hamur/kit: addAppPlugin islands is for a plugin that runs in the browser; p.ts has mode: "server"',
  )
})

test("addBunPlugin goes to both builds by default, else to one build config hook", async () => {
  const both = { name: "both", setup() {} }
  const client = { name: "client", setup() {} }
  const server = { name: "server", setup() {} }
  const hamur = await withModule(() => {
    kit.addBunPlugin(both)
    kit.addBunPlugin(client, { server: false })
    kit.addBunPlugin(server, { client: false })
  })
  expect(hamur.options.build.plugins).toContain(both)
  const clientConfig: Bun.BuildConfig = { entrypoints: [] }
  const serverConfig: Bun.BuildConfig = { entrypoints: [] }
  await hamur.hooks.callHook("build:client:config", clientConfig)
  await hamur.hooks.callHook("build:server:config", serverConfig)
  expect(clientConfig.plugins).toEqual([client])
  expect(serverConfig.plugins).toEqual([server])
})

test("a client-only plugin is kept for the dev client bundler; a server-only one is not", async () => {
  const both = { name: "both", setup() {} }
  const client = { name: "client", setup() {} }
  const server = { name: "server", setup() {} }
  const hamur = await withModule(() => {
    kit.addBunPlugin(both)
    kit.addBunPlugin(client, { server: false })
    kit.addBunPlugin(server, { client: false })
  })
  expect(kitState(hamur).clientPlugins).toEqual([client])
})

test("addBunPlugin apply keeps a plugin to hamur dev or hamur build", async () => {
  const build = { name: "build-only", setup() {} }
  const dev = { name: "dev-only", setup() {} }
  const add = () => {
    kit.addBunPlugin(build, { apply: "build" })
    kit.addBunPlugin(dev, { apply: "dev" })
  }
  const building = await withModule(add)
  expect(building.options.build.plugins).toContain(build)
  expect(building.options.build.plugins).not.toContain(dev)
  const serving = await withModule(add, true)
  expect(serving.options.build.plugins).toContain(dev)
  expect(serving.options.build.plugins).not.toContain(build)
  const clientOnly = await withModule(() => kit.addBunPlugin(build, { apply: "build", server: false }), true)
  expect(kitState(clientOnly).clientPlugins).not.toContain(build)
})

test("addBunPlugin exclude and include gate onLoad by path and onResolve by importer, exclude first", async () => {
  const loaded: string[] = []
  const resolved: Array<string | undefined> = []
  const plugin = {
    name: "gated",
    setup(build: Bun.PluginBuilder) {
      build.onLoad({ filter: /.*/ }, (args) => void loaded.push(args.path))
      build.onResolve({ filter: /.*/ }, (args) => void resolved.push(args.importer))
    },
  }
  const hamur = await withModule(() => kit.addBunPlugin(plugin, { include: /\/src\//, exclude: /node_modules/ }))
  const registered: { load?: Function; loadFilter?: RegExp; resolve?: Function } = {}
  const builder = {
    onLoad: (c: Bun.PluginConstraints, callback: Function) => {
      registered.load = callback
      registered.loadFilter = c.filter
    },
    onResolve: (_c: unknown, callback: Function) => void (registered.resolve = callback),
  }
  hamur.options.build.plugins.find((p) => p.name === "gated")!.setup(builder as unknown as Bun.PluginBuilder)
  for (const path of ["/a/src/x.ts", "/a/node_modules/p/src/y.ts", "/a/lib/z.ts"]) {
    if (registered.loadFilter!.test(path)) registered.load!({ path })
    registered.resolve!({ importer: path })
  }
  expect(loaded).toEqual(["/a/src/x.ts"])
  expect(resolved).toEqual(["/a/src/x.ts"])
})

/** The `onLoad` registrations of `plugin` as `addBunPlugin` wraps it: each filter and callback. */
async function loadsOf(plugin: Bun.BunPlugin, options: { include?: RegExp; exclude?: RegExp }) {
  const hamur = await withModule(() => kit.addBunPlugin(plugin, options))
  const loads: Array<{ filter: RegExp; callback: Bun.OnLoadCallback }> = []
  void hamur.options.build.plugins
    .find((p) => p.name === plugin.name)!
    .setup({
      onLoad: (constraints: Bun.PluginConstraints, callback: Bun.OnLoadCallback) =>
        void loads.push({ filter: constraints.filter, callback }),
      onResolve: () => {},
    } as unknown as Bun.PluginBuilder)
  return loads
}

test("addBunPlugin composes onLoad include and exclude into one filter that agrees with the wrapper on 200 paths", async () => {
  const seen: string[] = []
  const plugin = (name: string, filter: RegExp) => ({
    name,
    setup(build: Bun.PluginBuilder) {
      build.onLoad({ filter }, (args) => void seen.push(args.path))
    },
  })
  const include = /\/(?:src|lib)\//
  const exclude = /node_modules|\.test\./
  const [composed] = await loadsOf(plugin("composed", /\.tsx?$/), { include, exclude })
  expect(composed!.filter.source).toContain(include.source)
  const parts = ["src", "lib", "node_modules", "app", "x.test", "y"]
  const paths = Array.from(
    { length: 200 },
    (_, i) => `/r/${parts[i % 6]}/${parts[(i * 7) % 6]}/f${i}.${["ts", "tsx", "css", "js"][i % 4]}`,
  )
  for (const path of paths) {
    const wrapper = /\.tsx?$/.test(path) && include.test(path) && !exclude.test(path)
    expect(composed!.filter.test(path), path).toBe(wrapper)
  }
  expect(seen).toEqual([])
})

test("addBunPlugin keeps the wrapper when the flags differ or a pattern has a back reference", async () => {
  const plugin = (name: string) => ({
    name,
    setup(build: Bun.PluginBuilder) {
      build.onLoad({ filter: /\.ts$/ }, () => ({ contents: "x", loader: "js" as const }))
    },
  })
  const [flags] = await loadsOf(plugin("flags"), { include: /src/i })
  expect(flags!.filter).toEqual(/\.ts$/)
  expect(await flags!.callback({ path: "/r/lib/a.ts" } as Bun.OnLoadArgs)).toBeUndefined()
  const [backref] = await loadsOf(plugin("backref"), { exclude: /(a)\1/ })
  expect(backref!.filter).toEqual(/\.ts$/)
  expect(await backref!.callback({ path: "/r/aa/a.ts" } as Bun.OnLoadArgs)).toBeUndefined()
})

test("addImportHook adds a hook to both builds; its checks name the hook", async () => {
  const hook = { name: "virtual-x", filter: { id: /^virtual:x$/ }, resolve: () => ({ path: "/x.ts" }) }
  const hamur = await withModule(() => kit.addImportHook(hook))
  expect(kitState(hamur).importHooks).toEqual([hook])
  expect(hamur.options.build.plugins.some((plugin) => plugin.name === "hamur-import-hooks")).toBe(true)
  await expect(withModule(() => kit.addImportHook({ ...hook, name: "hamur:x" }))).rejects.toThrow(
    'hamur/kit: addImportHook name "hamur:x" is reserved',
  )
  await expect(
    withModule(() => {
      kit.addImportHook(hook)
      kit.addImportHook({ ...hook })
    }),
  ).rejects.toThrow('hamur/kit: addImportHook "virtual-x" is added twice')
  await expect(withModule(() => kit.addImportHook({ ...hook, filter: { id: /.*/ } }))).rejects.toThrow(
    'hamur/kit: addImportHook "virtual-x" filter.id matches every specifier (/.*/)',
  )
})

test("addBunPlugin rejects a non-RegExp include or exclude and a bad apply", async () => {
  const plugin = { name: "p", setup() {} }
  await expect(withModule(() => kit.addBunPlugin(plugin, { include: "src" as unknown as RegExp }))).rejects.toThrow(
    `hamur/kit: addBunPlugin include must be a RegExp (got "src")`,
  )
  await expect(withModule(() => kit.addBunPlugin(plugin, { exclude: "src" as unknown as RegExp }))).rejects.toThrow(
    `hamur/kit: addBunPlugin exclude must be a RegExp (got "src")`,
  )
  await expect(withModule(() => kit.addBunPlugin(plugin, { apply: "serve" as "dev" }))).rejects.toThrow(
    `hamur/kit: addBunPlugin apply must be "dev" or "build" (got "serve")`,
  )
})

async function printed(code: string, env: Record<string, string> = {}) {
  const source = `import { useLogger } from ${JSON.stringify(join(import.meta.dir, "index.ts"))};\n${code}`
  const proc = Bun.spawn([process.execPath, "-e", source], {
    env: { ...process.env, NO_COLOR: "1", HAMUR_LOG_FORMAT: "", HAMUR_LOG_LEVEL: "", ...env },
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code_] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  expect(code_, stderr).toBe(0)
  return { stdout, stderr }
}

test("useLogger(tag) writes [tag] lines with fields, warn and above on stderr", async () => {
  const { stdout, stderr } = await printed(
    `useLogger("mod").warn("w", { k: 1 }); useLogger("mod").info("i"); useLogger().info("core"); useLogger("mod").debug("hidden");`,
  )
  expect(stderr).toBe("[mod] w k=1\n")
  expect(stdout).toBe("[mod] i\n[hamur] core\n")
})

test("hamur/kit has no logger export; useLogger is the one kit logger", () => {
  expect("logger" in kit).toBe(false)
  expect(typeof kit.useLogger).toBe("function")
})

test("HAMUR_LOG_FORMAT=json prints JSON lines and HAMUR_LOG_LEVEL=debug shows debug", async () => {
  const { stdout, stderr } = await printed(
    `useLogger("mod").warn("w", { k: 1, password: "p" }); useLogger("mod").debug("d");`,
    { HAMUR_LOG_FORMAT: "json", HAMUR_LOG_LEVEL: "debug" },
  )
  expect(JSON.parse(stderr)).toMatchObject({ level: "warn", msg: "w", name: "mod", k: 1, password: "[redacted]" })
  expect(JSON.parse(stdout)).toMatchObject({ level: "debug", msg: "d", name: "mod" })
})

test("a HAMUR_LOG_LEVEL that is not a level warns once and is ignored", async () => {
  const { stdout, stderr } = await printed(`useLogger("mod").info("i");`, { HAMUR_LOG_LEVEL: "verbose" })
  expect(stderr).toBe(
    `[hamur] ${diagnostic("HAMUR_W2007", 'HAMUR_LOG_LEVEL "verbose" is not a level; use trace, debug, info, warn, error, fatal or silent')}\n`,
  )
  expect(stdout).toBe("[mod] i\n")
})

test("addPage in pages:extend adds one route, also on a second pages:extend call", async () => {
  const hamur = await withModule(
    (hamur) =>
      void hamur.hooks.hook("pages:extend", () => kit.addPage({ name: "extra", path: "/extra", file: "/extra.ts" })),
  )
  expect(hamur.routes.map((route) => route.name)).toEqual(["index", "extra"])
  await rescanSources(hamur)
  expect(hamur.routes.map((route) => route.name)).toEqual(["index", "extra"])
})

test("extendPages in pages:extend edits the routes of that call and is awaited", async () => {
  const hamur = await withModule(
    (hamur) =>
      void hamur.hooks.hook("pages:extend", () =>
        kit.extendPages(async (routes) => {
          await Bun.sleep(1)
          routes.find((route) => route.name === "index")!.path = "/start"
        }),
      ),
  )
  expect(hamur.routes[0]!.path).toBe("/start")
})

test("a kit function that adds to what the build read throws in a hook from build:before on, naming both", async () => {
  const hamur = await withModule(() => {})
  const hooks = [
    "build:before",
    "build:client:config",
    "build:server:config",
    "build:done",
    "prerender:routes",
    "prerender:page",
    "prerender:done",
    "dev:ready",
    "close",
  ] as const
  const adders: Array<[string, () => unknown]> = [
    ["addTemplate", () => kit.addTemplate({ filename: "late.json", getContents: () => "{}" })],
    ["addLayout", () => kit.addLayout({ name: "late", file: "/late.ts" })],
    ["addAppEvents", () => kit.addAppEvents("/late/events.ts")],
    ["addIslandDirective", () => kit.addIslandDirective({ name: "late", entry: "/late.ts" })],
    ["addTransform", () => kit.addTransform({ name: "late", transform: () => undefined })],
    [
      "addDevtoolsTab",
      () => kit.addDevtoolsTab({ name: "late", title: "Late", icon: "L", view: { type: "iframe", src: "/late" } }),
    ],
    ["addDevtoolsApp", () => kit.addDevtoolsApp({ name: "late", title: "Late", icon: "L", entry: "/late.ts" })],
    ["extendDevtoolsRpc", () => kit.extendDevtoolsRpc("late:call", () => 1)],
  ]
  for (const hook of hooks) {
    for (const [name, add] of adders) {
      const off = hamur.hooks.hook(hook, add as never)
      await expect(
        (hamur.hooks.callHook as (name: string, ...args: unknown[]) => Promise<void>)(hook, {}),
      ).rejects.toThrow(
        `hamur/kit: ${name}() was called in the "${hook}" hook, after server routes were read; call it in setup or in modules:done`,
      )
      off()
    }
  }
})

test("useHamur, createResolver, useLogger and addBunPlugin work in build:done", async () => {
  const hamur = await withModule(() => {})
  let seen: HamurContext | undefined
  hamur.hooks.hook("build:done", () => {
    seen = kit.useHamur()
    kit.createResolver(import.meta.dir).resolve("x")
    kit.useLogger("t")
    kit.addBunPlugin({ name: "late", setup() {} })
  })
  await hamur.hooks.callHook("build:done", {} as never)
  expect(seen).toBe(hamur)
  expect(() => kit.useHamur()).toThrow("hamur/kit used outside a module")
})

test("addTransform keeps the transforms in call order and refuses a bad name, a hamur: name, a repeat and bad options", async () => {
  const transform = () => undefined
  const hamur = await withModule(() => {
    kit.addTransform({ name: "md", filter: { id: /\.md$/ }, transform })
    kit.addTransform({ name: "@scope/stamp", enforce: "post", target: "client", transform })
    expect(() => kit.addTransform({ name: "My Transform", transform })).toThrow(
      'hamur/kit: addTransform name "My Transform" must match /^[a-z0-9@][a-z0-9@/:._-]*$/',
    )
    expect(() => kit.addTransform({ name: "hamur:x", transform })).toThrow(
      'hamur/kit: addTransform name "hamur:x" is reserved',
    )
    expect(() => kit.addTransform({ name: "md", transform })).toThrow(
      'hamur/kit: addTransform "md" is already registered by an earlier call',
    )
    expect(() => kit.addTransform({ name: "a", filter: { id: "src" as unknown as RegExp }, transform })).toThrow(
      'hamur/kit: addTransform filter.id must be a RegExp (got "src")',
    )
    expect(() => kit.addTransform({ name: "a", filter: { code: "x" as unknown as RegExp }, transform })).toThrow(
      'hamur/kit: addTransform filter.code must be a RegExp (got "x")',
    )
    expect(() => kit.addTransform({ name: "a", enforce: "first" as "pre", transform })).toThrow(
      'hamur/kit: addTransform enforce must be "pre" or "post" (got "first")',
    )
    expect(() => kit.addTransform({ name: "a", target: "worker" as "client", transform })).toThrow(
      'hamur/kit: addTransform target must be "client", "server" or "both" (got "worker")',
    )
    expect(() => kit.addTransform({ name: "a", version: 1 as unknown as () => number, transform })).toThrow(
      "hamur/kit: addTransform version must be a function (got 1)",
    )
  })
  expect(kitState(hamur).transforms.map(({ name, enforce, target }) => ({ name, enforce, target }))).toEqual([
    { name: "md", enforce: undefined, target: undefined },
    { name: "@scope/stamp", enforce: "post", target: "client" },
  ])
})

test("addServerAssets keeps absolute dirs and refuses a bad name, the app's name, a missing dir and a repeat", async () => {
  const hamur = await withModule(() => {
    kit.addServerAssets({ name: "icons", dir: "." })
    expect(() => kit.addServerAssets({ name: "icons", dir: "." })).toThrow(
      'hamur/kit: addServerAssets name "icons" is already registered by an earlier call',
    )
    expect(() => kit.addServerAssets({ name: "server", dir: "." })).toThrow(
      `hamur/kit: addServerAssets name "server" is reserved by the app's server/assets`,
    )
    expect(() => kit.addServerAssets({ name: "Bad_Name", dir: "." })).toThrow(
      'hamur/kit: addServerAssets name "Bad_Name" must match',
    )
    expect(() => kit.addServerAssets({ name: "gone", dir: "nope" })).toThrow(
      'hamur/kit: addServerAssets dir "nope" does not exist',
    )
  })
  expect(kitState(hamur).serverAssets).toEqual([{ name: "icons", dir: hamur.options.rootDir }])
})

test("addServerGraphQL keeps absolute paths with the module's name and refuses a relative or wrong path and a repeat", async () => {
  const hamur = await withModule(() => {
    kit.addServerGraphQL({ schema: "/m/schema.graphql", resolvers: "/m/resolvers.ts" })
    expect(() => kit.addServerGraphQL({ schema: "/m/schema.graphql", resolvers: "/m/other.ts" })).toThrow(
      'hamur/kit: addServerGraphQL schema "/m/schema.graphql" is already registered by an earlier call',
    )
    expect(() => kit.addServerGraphQL({ schema: "schema.graphql", resolvers: "/m/r.ts" })).toThrow(
      'hamur/kit: addServerGraphQL schema "schema.graphql" must be an absolute .graphql path',
    )
    expect(() => kit.addServerGraphQL({ schema: "/m/schema.gql", resolvers: "/m/r.ts" })).toThrow(
      'hamur/kit: addServerGraphQL schema "/m/schema.gql" must be an absolute .graphql path',
    )
    expect(() => kit.addServerGraphQL({ schema: "/m/b.graphql", resolvers: "r.ts" })).toThrow(
      'hamur/kit: addServerGraphQL resolvers "r.ts" must be an absolute .ts path',
    )
  })
  expect(kitState(hamur).graphql).toEqual([
    { schema: "/m/schema.graphql", resolvers: "/m/resolvers.ts", module: "test" },
  ])
})

async function withRouteRules(routeRules: Record<string, RouteRule>, setup: () => void = () => {}) {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "/x": `export default () => "x";`,
  })
  apps.push(app)
  const module = kit.defineModule({
    meta: { name: "rules" },
    setup(_options, hamur) {
      setup()
      hamur.hooks.hook("server:extend", (routes) => {
        for (const route of routes) kit.addRouteRules({ [route.path]: { headers: { a: "1" } } })
      })
    },
  })
  const hamur = await createContext({ rootDir: app.root, overrides: { routeRules, use: [module()] } })
  return { app, hamur }
}

test("a rule added in server:extend belongs to that scan; a rescan without its route drops it, and a setup call stays", async () => {
  const { app, hamur } = await withRouteRules({}, () => kit.addRouteRules({ "/kept": { headers: { k: "1" } } }))
  expect(hamur.routeRules).toEqual({
    "/kept": { headers: { k: "1" } },
    "/x": { headers: { a: "1" } },
    "/_version.json": { headers: { "cache-control": "no-cache" } },
  })
  expect(hamur.options.routeRules).toEqual({})
  await rescanSources(hamur)
  expect(hamur.routeRules).toEqual({
    "/kept": { headers: { k: "1" } },
    "/x": { headers: { a: "1" } },
    "/_version.json": { headers: { "cache-control": "no-cache" } },
  })
  await app.write("server/index.ts", "")
  await rescanSources(hamur)
  expect(hamur.serverRoutes).toEqual([])
  expect(hamur.routeRules).toEqual({
    "/kept": { headers: { k: "1" } },
    "/_version.json": { headers: { "cache-control": "no-cache" } },
  })
})

test("the config's rule on the same pattern wins over a module's", async () => {
  const { hamur } = await withRouteRules({ "/x": { headers: { a: "2" } } }, () =>
    kit.addRouteRules({ "/x": { headers: { b: "1" } }, "/y": { noindex: true } }),
  )
  expect(hamur.routeRules).toEqual({
    "/x": { headers: { a: "2", b: "1" } },
    "/y": { noindex: true },
    "/_version.json": { headers: { "cache-control": "no-cache" } },
  })
  expect(hamur.options.routeRules).toEqual({ "/x": { headers: { a: "2" } } })
})

test("an entry list in the config that would drop a module's basicAuth on the same key fails the build naming both", async () => {
  const list = [{ when: { has: [{ type: "cookie" as const, key: "a" }] }, headers: { a: "1" } }]
  await expect(
    withRouteRules({ "/y": list } as never, () =>
      kit.addRouteRules({ "/y": { basicAuth: { username: "u", password: "p" } } }),
    ),
  ).rejects.toThrow(
    'routeRules["/y"] is an entry list in the config, which replaces the basicAuth that addRouteRules sets on the same key; a list does not merge, so put the conditional entries under a method key such as "GET /y"',
  )
  const { hamur } = await withRouteRules({ "/y": list } as never, () => kit.addRouteRules({ "/y": { noindex: true } }))
  expect(hamur.routeRules["/y"]).toEqual(list)
})

test("a page's meta.redirect is a route rule under its path, the config's rule on that pattern wins, and a rescan follows the page", async () => {
  const app = await createApp({
    "app/pages/old.ts": `export const meta = { redirect: { to: "/new", status: 301 }, alias: "/older" };\nexport default () => "old";`,
    "app/pages/index.ts": `export default () => "home";`,
  })
  apps.push(app)
  const hamur = await createContext({
    rootDir: app.root,
    overrides: { routeRules: { "/old": { headers: { a: "1" }, redirect: "/cfg" } } },
  })
  expect(hamur.routeRules).toEqual({
    "/old": { headers: { a: "1" }, redirect: "/cfg" },
    "/older": { redirect: { to: "/new", status: 301 } },
    "/_version.json": { headers: { "cache-control": "no-cache" } },
  })
  expect(hamur.options.routeRules).toEqual({ "/old": { headers: { a: "1" }, redirect: "/cfg" } })
  await app.write("app/pages/old.ts", `export default () => "old";`)
  await rescanSources(hamur)
  expect(hamur.routeRules).toEqual({
    "/old": { headers: { a: "1" }, redirect: "/cfg" },
    "/_version.json": { headers: { "cache-control": "no-cache" } },
  })
})

test("a page's meta.rules is a route rule under its path and aliases; the config's rule wins and the build logs it", async () => {
  const app = await createApp({
    "app/pages/news.ts": `export const meta = { rules: { swr: 60, headers: { "x-a": "1" } }, alias: "/n" };\nexport default () => "news";`,
    "app/pages/plain.ts": `export const meta = { rules: { noindex: true } };\nexport default () => "plain";`,
  })
  apps.push(app)
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const hamur = await createContext({ rootDir: app.root, overrides: { routeRules: { "/news": { swr: 5 } } } })
    expect(hamur.routeRules).toEqual({
      "/news": { swr: 5, headers: { "x-a": "1" } },
      "/n": { swr: 60, headers: { "x-a": "1" } },
      "/plain": { noindex: true },
      "/_version.json": { headers: { "cache-control": "no-cache" } },
    })
    expect(warn.mock.calls.flat().filter((line) => String(line).includes("overrides meta.rules"))).toEqual([
      expect.stringContaining(
        diagnostic("HAMUR_W1233", 'routeRules["/news"] overrides meta.rules of app/pages/news.ts'),
      ),
    ])
    await app.write(
      "app/pages/plain.ts",
      `export const meta = { rules: { originCheck: true } };\nexport default () => "plain";`,
    )
    await expect(rescanSources(hamur)).rejects.toThrow(
      'routeRules["/plain"].originCheck must be { allow: string[] } (got true) (from meta.rules of app/pages/plain.ts)',
    )
  } finally {
    warn.mockRestore()
  }
})

test("a page's meta.rules with stream: true beside swr logs the build warning naming the page", async () => {
  const app = await createApp({
    "app/pages/feed.ts": `export const meta = { rules: { stream: true, swr: 60 } };\nexport default () => "feed";`,
  })
  apps.push(app)
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await createContext({ rootDir: app.root })
    expect(warn.mock.calls.flat().filter((line) => String(line).includes("has no effect"))).toEqual([
      expect.stringContaining(
        'routeRules["/feed"].stream: true has no effect: the path is cached by swr, and a cached answer is buffered (from meta.rules of app/pages/feed.ts)',
      ),
    ])
  } finally {
    warn.mockRestore()
  }
})

test("addAppEvents takes an absolute .ts, .js or .mjs path once", async () => {
  const add = (...files: unknown[]) => withModule(() => files.forEach((file) => kit.addAppEvents(file as string)))
  for (const file of ["./events.ts", "/app/events.json", 3])
    await expect(add(file)).rejects.toThrow(
      `hamur/kit: addAppEvents file ${JSON.stringify(file)} must be an absolute .ts, .js or .mjs path`,
    )
  await expect(
    add("/app/node_modules/@hamur/cms/dist/events.js", "/app/node_modules/@hamur/cms/dist/events.js"),
  ).rejects.toThrow('hamur/kit: addAppEvents file "/app/node_modules/@hamur/cms/dist/events.js" is added twice')
})

test("addRouteRules checks each rule as the config's are checked, and throws from build:before on", async () => {
  const hamur = await withModule(() => {
    expect(() => kit.addRouteRules({ "/auth/apple": { originCheck: true as never } })).toThrow(
      'routeRules["/auth/apple"].originCheck must be { allow: string[] } (got true) (from addRouteRules)',
    )
    expect(() =>
      kit.addRouteRules({ "auth/apple": { originCheck: { allow: ["https://appleid.apple.com"] } } }),
    ).toThrow('Route rule pattern "auth/apple" must start with "/" (from addRouteRules)')
  })
  expect(hamur.routeRules).toEqual({ "/_version.json": { headers: { "cache-control": "no-cache" } } })
  hamur.hooks.hook("build:before", () => kit.addRouteRules({ "/late": { noindex: true } }))
  await expect(hamur.hooks.callHook("build:before")).rejects.toThrow(
    'hamur/kit: addRouteRules() was called in the "build:before" hook, after server routes were read; call it in setup or in modules:done',
  )
})

test("addRouteRules refuses a map or a rule that is not an object, with its prefix", async () => {
  await withModule(() => {
    expect(() => kit.addRouteRules(undefined as never)).toThrow(
      "hamur/kit: addRouteRules: rules must be an object of patterns to rules (got undefined)",
    )
    expect(() => kit.addRouteRules({ "/x": true as never })).toThrow(
      'routeRules["/x"] must be an object (got true) (from addRouteRules)',
    )
  })
})

test("a module's rule is copied, keeps its RegExp, has Infinity as 0 like the config's, and warns like the config's", async () => {
  const origin = /^.*\.example\.com$/
  const rule = {
    cache: { maxAge: 60, maxResolveTime: Infinity },
    cors: { origin: [origin], credentials: true },
    headers: { a: "1" },
  }
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  const lines: string[] = []
  const hamur = await withModule(() => kit.addRouteRules({ "/x": rule })).finally(() => {
    lines.push(...warn.mock.calls.map((call) => call.join(" ")))
    warn.mockRestore()
  })
  expect(lines).toContain(
    "[hamur] hamur/kit: addRouteRules: " +
      diagnostic(
        "HAMUR_W2005",
        'routeRules["/x"].cors: origin /^.*\\.example\\.com$/ with credentials also matches http: origins; start it with ^https:',
      ),
  )
  rule.headers.a = "changed"
  rule.cors.origin.push(/^https:\/\/late\.test$/)
  const kept = hamur.routeRules["/x"] as RouteRule
  expect(kept.headers).toEqual({ a: "1" })
  expect(kept.cache).toEqual({ maxAge: 60, maxResolveTime: 0 })
  const origins = (kept.cors as { origin: RegExp[] }).origin
  expect(origins).toHaveLength(1)
  expect(origins[0]).toBeInstanceOf(RegExp)
  expect(origins[0]!.source).toBe(origin.source)
})

test("a basicAuth rule added in server:extend guards before, during and after a rescan", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "/x": `export default () => "x";`,
  })
  apps.push(app)
  const rule = { "/files/**": { basicAuth: { username: "u", password: "p" } } }
  const seen: Array<[string, number | undefined]> = []
  let hamur: HamurContext | undefined
  const look = async (at: string) => {
    if (!hamur) return
    const answer = await publicFileGuard(hamur.routeRules, "/", true)(new Request("http://localhost/files/a.txt"))
    seen.push([at, answer?.status])
  }
  const module = kit.defineModule({
    meta: { name: "guarded" },
    setup(_options, context) {
      context.hooks.hook("pages:extend", () => look("pages:extend"))
      context.hooks.hook("server:extend", async () => {
        await look("server:extend")
        kit.addRouteRules(rule)
      })
    },
  })
  hamur = await createContext({ rootDir: app.root, overrides: { use: [module()] } })
  await look("before")
  await rescanSources(hamur)
  await look("after")
  expect(seen).toEqual([
    ["before", 401],
    ["pages:extend", 401],
    ["server:extend", 401],
    ["after", 401],
  ])
})

test("addIslandDirective keeps the directive, types its options in islands.d.ts and refuses a built-in name, a bad name, a relative entry and an entry that does not resolve", async () => {
  const hamur = await withModule(() => {
    kit.addIslandDirective({ name: "hover", entry: "/hover.ts" })
    for (const name of ["load", "idle", "visible", "interaction", "media", "time", "only", "never"])
      expect(() => kit.addIslandDirective({ name, entry: "/x.ts" })).toThrow(
        `hamur/kit: addIslandDirective name "${name}" is reserved by the built-in directives`,
      )
    expect(() => kit.addIslandDirective({ name: "Hover", entry: "/x.ts" })).toThrow(
      'hamur/kit: addIslandDirective name "Hover" must match /^[a-z][a-z0-9-]*$/',
    )
    expect(() => kit.addIslandDirective({ name: "swipe", entry: "./swipe.ts" })).toThrow(
      'hamur/kit: addIslandDirective entry "./swipe.ts" of "swipe" must be an absolute path or a package specifier',
    )
    expect(() => kit.addIslandDirective({ name: "swipe", entry: "no-such-package-602" })).toThrow(
      'hamur/kit: addIslandDirective entry "no-such-package-602" of "swipe" cannot be resolved from ',
    )
  })
  expect(kitState(hamur).islandDirectives).toEqual([{ name: "hover", entry: "/hover.ts", module: "test" }])
  const types = await Bun.file(join(hamur.options.buildDir, "types/islands.d.ts")).text()
  expect(types).toContain('declare module "hamur/adapter" {')
  expect(types).toMatch(/"hover": Parameters<typeof import\("[^"]*\/hover"\)\.default>\[1\];/)
  expect(await Bun.file(join(hamur.options.buildDir, "types/hamur.d.ts")).text()).toContain(
    '/// <reference path="./islands.d.ts" />',
  )
})

test("two modules adding one island directive fail, naming both", async () => {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const adding = (name: string) =>
    kit.defineModule({ meta: { name }, setup: () => kit.addIslandDirective({ name: "hover", entry: "/hover.ts" }) })
  await expect(
    createContext({ rootDir: app.root, overrides: { use: [adding("@acme/a")(), adding("@acme/b")()] } }),
  ).rejects.toThrow(
    'hamur/kit: addIslandDirective name "hover" is already registered by @acme/a, and @acme/b adds it again',
  )
})

test("without a module directive no islands.d.ts is written", async () => {
  const hamur = await withModule(() => {})
  expect(await Bun.file(join(hamur.options.buildDir, "types/islands.d.ts")).exists()).toBe(false)
})

const VIEW = `export default { init(canvas) { canvas.textContent = "view"; } };\n`

async function devtoolsApp(): Promise<FakeApp> {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "devtools/alpha.ts": VIEW,
    "devtools/zeta.ts": VIEW,
  })
  apps.push(app)
  await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
  await symlink(join(import.meta.dir, "../../../devtools"), join(app.root, "node_modules/@hamur/devtools"))
  return app
}

test("two tabs added by two modules are listed in registration order in /_hamur/devtools/api/tabs, with each module's app", async () => {
  const app = await devtoolsApp()
  const adding = (name: string, tab: string) =>
    kit.defineModule({
      meta: { name },
      setup() {
        kit.addDevtoolsTab({
          name: tab,
          title: tab.toUpperCase(),
          icon: '<svg viewBox="0 0 1 1"></svg>',
          view: { type: "module", entry: `./devtools/${tab}.ts` },
        })
        kit.addDevtoolsApp({
          name: tab,
          title: `App ${tab}`,
          icon: tab.slice(0, 1),
          entry: join(app.root, `devtools/${tab}.ts`),
        })
      },
    })
  const hamur = await createContext({
    rootDir: app.root,
    dev: true,
    overrides: { use: [devtools(), adding("@acme/b", "zeta")(), adding("@acme/a", "alpha")()] },
  })
  const handler = kitState(hamur).devHandlers.find(({ route }) => route === "/_hamur/devtools/")!.handler
  const answer = (await handler(new Request("http://localhost:3000/_hamur/devtools/api/tabs")))!
  const body = (await answer.json()) as {
    tabs: Array<{ name: string; module: string; view: unknown }>
    apps: unknown[]
  }
  expect(body.tabs.map(({ name, module }) => [name, module])).toEqual([
    ["overview", "devtools"],
    ["pages", "devtools"],
    ["payload", "devtools"],
    ["config", "devtools"],
    ["server-routes", "devtools"],
    ["storage", "devtools"],
    ["assets", "devtools"],
    ["tasks", "devtools"],
    ["timeline", "devtools"],
    ["plugins", "devtools"],
    ["modules", "devtools"],
    ["inspect", "devtools"],
    ["analyze", "devtools"],
    ["terminals", "devtools"],
    ["audit", "devtools"],
    ["seo", "devtools"],
    ["zeta", "@acme/b"],
    ["alpha", "@acme/a"],
  ])
  expect(body.tabs[2]!.view).toEqual({ type: "module" })
  expect(JSON.stringify(body)).not.toContain(app.root)
  expect(body.apps).toEqual([
    { name: "locator", title: "Open component source", icon: expect.stringMatching(/^<svg[\s>]/), module: "devtools" },
    { name: "zeta", title: "App zeta", icon: "z", module: "@acme/b" },
    { name: "alpha", title: "App alpha", icon: "a", module: "@acme/a" },
  ])
  const source = await hamur.vfs.source("#hamur/devtools/apps", "client")
  expect(source.indexOf(JSON.stringify(join(app.root, "devtools/zeta.ts")))).toBeLessThan(
    source.indexOf(JSON.stringify(join(app.root, "devtools/alpha.ts"))),
  )
  expect(source).toContain(`load: () => import(${JSON.stringify(join(app.root, "devtools/alpha.ts"))})`)
})

test("a duplicate tab, app or RPC name fails naming the module that registered it first", async () => {
  const app = await devtoolsApp()
  const tab = { name: "x", title: "X", icon: "X", view: { type: "iframe", src: "/x" } } as const
  const first = kit.defineModule({
    meta: { name: "@acme/first" },
    setup() {
      kit.addDevtoolsTab(tab)
      kit.addDevtoolsApp({ name: "x", title: "X", icon: "X", entry: "./devtools/alpha.ts" })
      kit.extendDevtoolsRpc("acme:ping", () => "pong")
    },
  })
  const again = (call: () => void) => kit.defineModule({ meta: { name: "@acme/second" }, setup: call })
  const create = (call: () => void) =>
    createContext({ rootDir: app.root, dev: true, overrides: { use: [first(), again(call)()] } })
  await expect(create(() => kit.addDevtoolsTab(tab))).rejects.toThrow(
    'hamur/kit: addDevtoolsTab name "x" is already registered by @acme/first',
  )
  await expect(
    create(() => kit.addDevtoolsApp({ name: "x", title: "X", icon: "X", entry: "./devtools/zeta.ts" })),
  ).rejects.toThrow('hamur/kit: addDevtoolsApp name "x" is already registered by @acme/first')
  await expect(create(() => kit.extendDevtoolsRpc("acme:ping", () => "again"))).rejects.toThrow(
    'hamur/kit: extendDevtoolsRpc name "acme:ping" is already registered by @acme/first',
  )
})

test("the devtools kit calls check their arguments with their messages", async () => {
  const app = await devtoolsApp()
  const errors: string[] = []
  const attempt = (call: () => void) => {
    try {
      call()
    } catch (error) {
      errors.push((error as { text: string }).text)
    }
  }
  await createContext({
    rootDir: app.root,
    dev: true,
    overrides: {
      use: [
        kit.defineModule({
          meta: { name: "test" },
          setup() {
            attempt(() =>
              kit.addDevtoolsTab({ name: "Pages", title: "P", icon: "P", view: { type: "iframe", src: "/p" } }),
            )
            attempt(() => kit.addDevtoolsTab({ name: "x", title: "", icon: "X", view: { type: "iframe", src: "/x" } }))
            attempt(() =>
              kit.addDevtoolsTab({ name: "x", title: "X", icon: "abc", view: { type: "iframe", src: "/x" } }),
            )
            attempt(() =>
              kit.addDevtoolsTab({
                name: "x",
                title: "X",
                icon: "X",
                view: { type: "iframe", src: "javascript:alert(1)" },
              }),
            )
            attempt(() => kit.addDevtoolsTab({ name: "x", title: "X", icon: "X", view: { type: "page" } as never }))
            attempt(() => kit.addDevtoolsApp({ name: "x", title: "X", icon: "X", entry: "./x.ts" }))
            attempt(() => kit.extendDevtoolsRpc("ping", () => 1))
            attempt(() => kit.extendDevtoolsRpc("hamur:ping", () => 1))
            attempt(() => kit.extendDevtoolsRpc("my-module:ping", "nope" as never))
          },
        })(),
      ],
    },
  })
  expect(errors).toEqual([
    'hamur/kit: addDevtoolsTab name "Pages" must match /^[a-z][a-z0-9-]*$/',
    'hamur/kit: addDevtoolsTab "x" needs a title',
    'hamur/kit: addDevtoolsTab icon of "x" must be SVG markup or at most 2 characters',
    'hamur/kit: addDevtoolsTab view of tab "x" must be { type: "iframe", src } or { type: "module", entry }',
    'hamur/kit: addDevtoolsTab view of tab "x" must be { type: "iframe", src } or { type: "module", entry }',
    expect.stringContaining(`hamur/kit: addDevtoolsApp entry "./x.ts" of "x" cannot be resolved from ${app.root}: `),
    'hamur/kit: extendDevtoolsRpc name "ping" must be named "<module>:<function>"',
    'hamur/kit: extendDevtoolsRpc name "hamur:ping" is reserved by Hamur\'s dev prefixes',
    'hamur/kit: extendDevtoolsRpc "my-module:ping" needs a function',
  ])
})

test("in a build the calls check their arguments and record nothing; without @hamur/devtools nothing reads the record", async () => {
  const app = await devtoolsApp()
  const registering = kit.defineModule({
    meta: { name: "test" },
    setup() {
      kit.addDevtoolsTab({ name: "x", title: "X", icon: "X", view: { type: "iframe", src: "/x" } })
      kit.addDevtoolsApp({ name: "x", title: "X", icon: "X", entry: "./devtools/alpha.ts" })
      kit.extendDevtoolsRpc("test:ping", () => "pong")
    },
  })
  const built = await createContext({ rootDir: app.root, dev: false, overrides: { use: [registering()] } })
  expect(kitState(built).devtools.tabs).toEqual([])
  expect(kitState(built).devtools.apps).toEqual([])
  expect(kitState(built).devtools.rpc.size).toBe(0)
  const dev = await createContext({ rootDir: app.root, dev: true, overrides: { use: [registering()] } })
  expect(kitState(dev).devtools.tabs.map(({ name, module }) => [name, module])).toEqual([["x", "test"]])
  expect(kitState(dev).devHandlers.some(({ route }) => route === "/_hamur/devtools/")).toBe(false)
})

test("an RPC function runs with its module's context and is called over api/rpc/<name>", async () => {
  const app = await devtoolsApp()
  let seen: HamurContext | undefined
  const hamur = await createContext({
    rootDir: app.root,
    dev: true,
    overrides: {
      use: [
        devtools(),
        kit.defineModule({
          meta: { name: "test" },
          setup: () =>
            kit.extendDevtoolsRpc<{ n: number }, number>("test:double", ({ n }) => ((seen = kit.useHamur()), n * 2)),
        })(),
      ],
    },
  })
  const handler = kitState(hamur).devHandlers.find(({ route }) => route === "/_hamur/devtools/")!.handler
  const headers: Record<string, string> = { "content-type": "application/json" }
  const answer = (await handler(
    new Request("http://localhost:3000/_hamur/devtools/api/rpc/test:double", {
      method: "POST",
      headers,
      body: '{"n":21}',
    }),
  ))!
  expect(await answer.json()).toEqual({ result: 42 })
  expect(seen).toBe(hamur)
})

test("useDevtoolsRegistry gives frozen copies that see later calls, and a read-only RPC lookup", async () => {
  const app = await devtoolsApp()
  let registry: kit.DevtoolsRegistry | undefined
  await createContext({
    rootDir: app.root,
    dev: true,
    overrides: {
      use: [
        kit.defineModule({ meta: { name: "reader" }, setup: () => void (registry = kit.useDevtoolsRegistry()) })(),
        kit.defineModule({
          meta: { name: "writer" },
          setup() {
            kit.addDevtoolsTab({ name: "x", title: "X", icon: "X", view: { type: "iframe", src: "/x" } })
            kit.extendDevtoolsRpc("writer:ping", () => "pong")
          },
        })(),
      ],
    },
  })
  const tabs = registry!.tabs
  expect(tabs.map(({ name }) => name)).toEqual(["x"])
  expect(Object.isFrozen(tabs) && Object.isFrozen(tabs[0])).toBe(true)
  expect(() => (tabs as unknown[]).push({})).toThrow()
  expect(registry!.tabs).not.toBe(tabs)
  expect(Object.keys(registry!.rpc)).toEqual(["get"])
  expect(await registry!.rpc.get("writer:ping")!.call(undefined)).toBe("pong")
  expect(registry!.rpc.get("__proto__")).toBeUndefined()
})

test("overlapping RPC calls that await keep their module's context", async () => {
  const app = await devtoolsApp()
  let registry: kit.DevtoolsRegistry | undefined
  const hamur = await createContext({
    rootDir: app.root,
    dev: true,
    overrides: {
      use: [
        kit.defineModule({
          meta: { name: "test" },
          setup() {
            kit.extendDevtoolsRpc<number, HamurContext>("test:wait", async (ms) => {
              await Bun.sleep(ms)
              return kit.useHamur()
            })
            registry = kit.useDevtoolsRegistry()
          },
        })(),
      ],
    },
  })
  const wait = registry!.rpc.get("test:wait")!
  const [short, long] = await Promise.all([wait.call(5), wait.call(30)])
  expect(short).toBe(hamur)
  expect(long).toBe(hamur)
  expect(() => kit.useHamur()).toThrow("hamur/kit used outside a module")
})

test("useServerPlugins gives a frozen server plugin count and files; the registration calls are gone", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "server/index.ts": `import { defineServer } from "hamur/server";\nimport { a, b } from "./p.ts";\nexport default defineServer({ plugins: [a, b] });\n`,
    "server/p.ts": `export const a = () => {};\nexport const b = () => {};\n`,
  })
  apps.push(app)
  let registry: kit.DevtoolsRegistry | undefined
  await createContext({
    rootDir: app.root,
    dev: true,
    overrides: {
      use: [
        kit.defineModule({
          meta: { name: "reader" },
          setup() {
            kit.extendDevtoolsRpc("reader:read", () => kit.useServerPlugins())
            registry = kit.useDevtoolsRegistry()
          },
        })(),
      ],
    },
  })
  const seen = (await registry!.rpc.get("reader:read")!.call(undefined)) as kit.ServerPlugins
  expect(seen.count).toBe(2)
  expect(Object.isFrozen(seen)).toBe(true)
  expect(Object.isFrozen(seen.files)).toBe(true)
  for (const name of ["addImports", "addComponent", "addComponentsDir", "addComponentExports", "useResolvedImports"])
    expect(kit).not.toHaveProperty(name)
})

test("useServerPlugins gives no files when the count is unknown", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "server/index.ts": `import { defineServer } from "hamur/server";\nimport { list } from "./p.ts";\nexport default defineServer({ plugins: list });\n`,
    "server/p.ts": `export const list = [() => {}];\n`,
    "modules/one/server.ts": `import { defineServer } from "hamur/server";\nimport { a } from "./p.ts";\nexport default defineServer({ plugins: [a] });\n`,
    "modules/one/p.ts": `export const a = () => {};\n`,
  })
  apps.push(app)
  let registry: kit.DevtoolsRegistry | undefined
  await createContext({
    rootDir: app.root,
    dev: true,
    overrides: {
      use: [
        kit.defineModule({
          meta: { name: "reader" },
          setup() {
            kit.addServer(join(app.root, "modules/one/server.ts"))
            kit.extendDevtoolsRpc("reader:read", () => kit.useServerPlugins())
            registry = kit.useDevtoolsRegistry()
          },
        })(),
      ],
    },
  })
  const seen = (await registry!.rpc.get("reader:read")!.call(undefined)) as kit.ServerPlugins
  expect(seen).toEqual({ count: undefined, files: [] })
})

test("useDevServerConfig and setDevRuntimeConfig reach the runner's bridge with a public path and a JSON value", async () => {
  const calls: Array<[string[], unknown]> = []
  const server = { runtimeConfig: { public: { greeting: "hello" }, apiSecret: "s" } }
  let registry: kit.DevtoolsRegistry | undefined
  const hamur = await withModule(() => {
    kit.extendDevtoolsRpc("test:read", () => kit.useDevServerConfig())
    kit.extendDevtoolsRpc("test:set", (args: { path: string; value: unknown }) =>
      kit.setDevRuntimeConfig(args.path, args.value),
    )
    kit.extendDevtoolsRpc("test:reset", () => kit.resetDevRuntimeConfig())
    registry = kit.useDevtoolsRegistry()
  }, true)
  const call = async (name: string, args?: unknown) => registry!.rpc.get(name)!.call(args)
  expect(await call("test:read")).toBeUndefined()
  await expect(call("test:set", { path: "public.greeting", value: "hi" })).rejects.toThrow(
    "hamur/kit: setDevRuntimeConfig works in hamur dev only",
  )
  await expect(call("test:reset")).rejects.toThrow("hamur/kit: resetDevRuntimeConfig works in hamur dev only")
  let resets = 0
  kitState(hamur).devServerConfig = {
    read: async () => server,
    patchPublic: async (path, value) => void calls.push([path, value]),
    reset: async () => void resets++,
  }
  expect(await call("test:read")).toEqual(server)
  await call("test:set", { path: "public.nested.greeting", value: { text: "hi" } })
  for (const [path, message] of [
    [
      "apiSecret",
      'hamur/kit: setDevRuntimeConfig path "apiSecret" must name a key of runtimeConfig.public, as "public.<key>"',
    ],
    [
      "public",
      'hamur/kit: setDevRuntimeConfig path "public" must name a key of runtimeConfig.public, as "public.<key>"',
    ],
    [
      "public..a",
      'hamur/kit: setDevRuntimeConfig path "public..a" must name a key of runtimeConfig.public, as "public.<key>"',
    ],
    ["public.__proto__.a", 'hamur/kit: setDevRuntimeConfig path "public.__proto__.a" may not hold the key "__proto__"'],
  ] as const)
    await expect(call("test:set", { path, value: 1 })).rejects.toThrow(message)
  await expect(call("test:set", { path: "public.greeting", value: Symbol("x") })).rejects.toThrow(
    'hamur/kit: setDevRuntimeConfig("public.greeting"): value is not JSON',
  )
  for (const [value, key] of [
    [JSON.parse('{"__proto__":{"polluted":true}}'), "__proto__"],
    [{ a: [{ constructor: 1 }] }, "constructor"],
    [{ prototype: {} }, "prototype"],
  ] as const)
    await expect(call("test:set", { path: "public.greeting", value })).rejects.toThrow(
      `hamur/kit: setDevRuntimeConfig("public.greeting"): value may not hold the key "${key}"`,
    )
  await call("test:reset")
  expect(resets).toBe(1)
  expect(calls).toEqual([[["nested", "greeting"], { text: "hi" }]])
})

test("useDevHooks lists build and server hooks by time, and useDevSpans reads one trace of the ring; both are empty outside hamur dev", async () => {
  let registry: kit.DevtoolsRegistry | undefined
  const hamur = await withModule(() => {
    kit.extendDevtoolsRpc("test:hooks", () => kit.useDevHooks())
    kit.extendDevtoolsRpc("test:spans", (trace: string) => kit.useDevSpans(trace))
    registry = kit.useDevtoolsRegistry()
  }, true)
  const call = (name: string, args?: unknown) => registry!.rpc.get(name)!.call(args)
  expect(await call("test:spans", "a".repeat(32))).toEqual([])
  kitState(hamur).hookStats = {
    wrap: async (_name, run) => run(),
    snapshot: () => [{ hook: "build:before", calls: 1, totalMs: 5 }],
  }
  kitState(hamur).devServerHooks = { read: async () => [{ hook: "request", calls: 3, totalMs: 9 }] }
  expect(await call("test:hooks")).toEqual([
    { hook: "request", kind: "server", calls: 3, totalMs: 9 },
    { hook: "build:before", kind: "build", calls: 1, totalMs: 5 },
  ])
  const span = (traceId: string, spanId: string, startTime: number) => ({
    traceId,
    spanId,
    name: spanId,
    kind: "server" as const,
    startTime,
    endTime: startTime + 1,
    attributes: {},
    events: [],
    status: { code: "unset" as const },
  })
  kitState(hamur).devSpans = { add() {}, byTrace: (trace) => (trace === "a".repeat(32) ? [span(trace, "1", 1)] : []) }
  expect(await call("test:spans", "a".repeat(32))).toMatchObject([{ spanId: "1" }])
  expect(await call("test:spans", "b".repeat(32))).toEqual([])
})

test("runDevAnalyze runs the runner's bridge and is undefined outside hamur dev; renderAnalyzeTreemap draws the client target", async () => {
  let registry: kit.DevtoolsRegistry | undefined
  const hamur = await withModule(() => {
    kit.extendDevtoolsRpc("test:analyze", () => kit.runDevAnalyze())
    registry = kit.useDevtoolsRegistry()
  }, true)
  const call = () => registry!.rpc.get("test:analyze")!.call(undefined)
  expect(await call()).toBeUndefined()
  const report: kit.DevAnalyzeReport = {
    client: {
      bytes: 10,
      gzip: 5,
      chunks: [
        {
          file: "a.js",
          bytes: 10,
          gzip: 5,
          packages: [{ name: "(app)", bytes: 10, modules: [{ path: "app/a.ts", bytes: 10 }] }],
        },
      ],
    },
    routes: [],
  }
  kitState(hamur).devAnalyze = { run: async () => report }
  expect(await call()).toEqual(report)
  expect(kit.renderAnalyzeTreemap(report.client)).toStartWith("<svg")
})

test("useDevServerRoutes reads the runner's bridge and is undefined outside hamur dev", async () => {
  let registry: kit.DevtoolsRegistry | undefined
  const hamur = await withModule(() => {
    kit.extendDevtoolsRpc("test:routes", () => kit.useDevServerRoutes())
    registry = kit.useDevtoolsRegistry()
  }, true)
  const call = async () => registry!.rpc.get("test:routes")!.call(undefined)
  expect(await call()).toBeUndefined()
  const served = { middleware: ["audit"], bodySchemas: { "POST /api/greet": { type: "object" } } }
  kitState(hamur).devServerRoutes = { read: async () => served }
  expect(await call()).toEqual(served)
})

test("startDevProcess checks its arguments, names the module of a duplicate and records a cwd resolved from rootDir in hamur dev only", async () => {
  const errors: string[] = []
  const attempt = (call: () => void) => {
    try {
      call()
    } catch (error) {
      errors.push((error as { text: string }).text)
    }
  }
  const hamur = await withModule((hamur) => {
    kit.startDevProcess({ name: "watcher", command: "bun", args: ["run", "watch"], cwd: "tools", env: { MODE: "dev" } })
    kit.startDevProcess({ name: "abs", command: "bun", cwd: hamur.options.rootDir })
    attempt(() => kit.startDevProcess({ name: "Watcher", command: "bun" }))
    attempt(() => kit.startDevProcess({ name: "watcher", command: "bun" }))
    attempt(() => kit.startDevProcess({ name: "x", command: "" }))
    attempt(() => kit.startDevProcess({ name: "x", command: "bun", args: [1] as never }))
    attempt(() => kit.startDevProcess({ name: "x", command: "bun", cwd: "" }))
    attempt(() => kit.startDevProcess({ name: "x", command: "bun", env: { A: 1 } as never }))
  }, true)
  expect(errors).toEqual([
    'hamur/kit: startDevProcess name "Watcher" must match /^[a-z][a-z0-9-]*$/',
    'hamur/kit: startDevProcess name "watcher" is already registered by test',
    'hamur/kit: startDevProcess "x" needs a command',
    'hamur/kit: startDevProcess "x" args must be an array of strings',
    'hamur/kit: startDevProcess "x" cwd must be a non-empty string',
    'hamur/kit: startDevProcess "x" env must be an object of strings',
  ])
  const { rootDir } = hamur.options
  expect(kitState(hamur).devProcesses).toEqual([
    {
      name: "watcher",
      command: "bun",
      args: ["run", "watch"],
      cwd: join(rootDir, "tools"),
      env: { MODE: "dev" },
      module: "test",
    },
    { name: "abs", command: "bun", args: [], cwd: rootDir, env: {}, module: "test" },
  ])
  const built = await withModule(() => {
    kit.startDevProcess({ name: "watcher", command: "bun" })
    expect(() => kit.startDevProcess({ name: "y", command: " " })).toThrow(
      'hamur/kit: startDevProcess "y" needs a command',
    )
  })
  expect(kitState(built).devProcesses).toEqual([])
})

test("useDevtoolsRegistry().processes reads the runner's processes, and restart and kill answer false for a name it does not run", async () => {
  let registry: kit.DevtoolsRegistry | undefined
  const hamur = await withModule(() => {
    kit.startDevProcess({ name: "watcher", command: "bun" })
    registry = kit.useDevtoolsRegistry()
  }, true)
  expect(registry!.processes.list()).toEqual([])
  expect(await registry!.processes.restart("watcher")).toBe(false)
  const calls: string[] = []
  const info = {
    name: "watcher",
    module: "test",
    command: "bun",
    args: [],
    status: "running" as const,
    lines: ["a"],
    stderr: [],
  }
  kitState(hamur).devProcessRunner = {
    start() {},
    list: () => [info],
    restart: async (name) => (calls.push(`restart ${name}`), name === "watcher"),
    kill: async (name) => (calls.push(`kill ${name}`), name === "watcher"),
    close: async () => {},
    killNow() {},
  }
  expect(registry!.processes.list()).toEqual([info])
  expect(await registry!.processes.restart("watcher")).toBe(true)
  expect(await registry!.processes.kill("__proto__")).toBe(false)
  expect(calls).toEqual(["restart watcher", "kill __proto__"])
})

async function withOptions(overrides: Record<string, unknown>, setup: () => void): Promise<HamurContext> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  return createContext({
    rootDir: app.root,
    overrides: { ...overrides, use: [kit.defineModule({ meta: { name: "test" }, setup })()] } as never,
  })
}

test("hamur/kit has no updateAppConfig; a module writes runtimeConfig.public", () => {
  expect(kit).not.toHaveProperty("updateAppConfig")
})

test("setGlobalHead keeps the app's scalars, puts the module's array entries first and refuses a frozen config", async () => {
  const hamur = await withOptions(
    { app: { head: { title: "App", htmlAttrs: { lang: "tr" }, meta: [{ name: "a", content: "app" }] } } },
    () =>
      kit.setGlobalHead({
        title: "Module",
        htmlAttrs: { lang: "en", dir: "ltr" },
        meta: [{ name: "m", content: "module" }],
        script: [{ innerHTML: "x()" }],
      }),
  )
  const head = hamur.options.app.head
  expect(head.title).toBe("App")
  expect(head.htmlAttrs).toEqual({ lang: "tr", dir: "ltr" })
  expect(head.meta![0]).toEqual({ name: "m", content: "module" })
  expect(head.meta!.at(-1)).toEqual({ name: "a", content: "app" })
  expect(head.script).toEqual([{ innerHTML: "x()" }])
  hamur.hooks.hook("modules:done", () => kit.setGlobalHead({ title: "late" }))
  await expect(
    (hamur.hooks.callHook as (name: string, ...args: unknown[]) => Promise<void>)("modules:done", {}),
  ).rejects.toThrow("hamur/kit: setGlobalHead() needs the config unfrozen; call it in setup")
  await expect(withOptions({}, () => kit.setGlobalHead({ titleTemplate: (() => "x") as never }))).rejects.toThrow(
    "hamur/kit: setGlobalHead: ",
  )
})

test("addTemplate({ server: true }) is kept on the template", async () => {
  const hamur = await withModule(() => {
    kit.addTemplate({ filename: "secret", server: true, getContents: () => "export default 1;" })
  })
  expect(hamur.templates.find((template) => template.filename === "secret")?.server).toBe(true)
})

test("createResolver().resolvePath applies package.json imports first and names the id and directory when nothing resolves", async () => {
  const app = await createApp({
    "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } }),
    "app/pages/index.ts": `export default () => "home";`,
    "app/lib/util.ts": `export default 1;`,
  })
  apps.push(app)
  const found: string[] = []
  const errors: string[] = []
  await createContext({
    rootDir: app.root,
    overrides: {
      use: [
        kit.defineModule({
          meta: { name: "test" },
          setup: () => {
            const resolver = kit.createResolver(app.root)
            found.push(resolver.resolvePath("#app/lib/util"))
            try {
              resolver.resolvePath("#app/lib/missing")
            } catch (error) {
              errors.push((error as { text: string }).text)
            }
          },
        })(),
      ],
    },
  })
  expect(found).toEqual([join(app.root, "app/lib/util.ts")])
  expect(errors[0]).toStartWith('hamur/kit: resolvePath "#app/lib/missing" cannot be resolved from ' + app.root + ": ")
})

test("tryUseHamur returns undefined outside a module and the context inside one", async () => {
  expect(kit.tryUseHamur()).toBeUndefined()
  let seen: HamurContext | undefined
  const hamur = await withModule((context) => {
    seen = kit.tryUseHamur()
    expect(seen).toBe(context)
  })
  expect(seen).toBe(hamur)
})

test("a server-only type template is referenced from the server tsconfig and its types, not from the app one", async () => {
  const hamur = await withModule(() => {
    kit.addTypeTemplate({ filename: "only-server.d.ts", getContents: () => "export {};\n" }, { context: ["server"] })
    kit.addTypeTemplate({ filename: "everywhere.d.ts", getContents: () => "export {};\n" })
  })
  const { buildDir } = hamur.options
  const server = await Bun.file(join(buildDir, "tsconfig.server.json")).text()
  const app = await Bun.file(join(buildDir, "tsconfig.app.json")).text()
  const node = await Bun.file(join(buildDir, "tsconfig.node.json")).text()
  expect(await Bun.file(join(buildDir, "types-templates/only-server.d.ts")).exists()).toBe(true)
  expect(await Bun.file(join(buildDir, "types/only-server.d.ts")).exists()).toBe(false)
  expect(await Bun.file(join(buildDir, "types/hamur.d.ts")).text()).not.toContain("only-server.d.ts")
  expect(await Bun.file(join(buildDir, "types-server/hamur.d.ts")).text()).toContain("only-server.d.ts")
  expect(await Bun.file(join(buildDir, "types-server/hamur.d.ts")).text()).toContain("everywhere.d.ts")
  expect(app).not.toContain("types-templates")
  expect(server).toContain("types-server")
  expect(node).toContain("./types/everywhere.d.ts")
  expect(node).not.toContain("only-server.d.ts")
})

test("a type template outside the app context in a folder is kept, and removed once it is no longer added", async () => {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const typegen = (filenames: string[]) =>
    createContext({
      rootDir: app.root,
      overrides: {
        use: [
          kit.defineModule({
            meta: { name: "test" },
            setup: () => {
              for (const filename of filenames)
                kit.addTypeTemplate({ filename, getContents: () => "export {};\n" }, { context: ["server"] })
            },
          })(),
        ],
      },
    })
  const exists = (filename: string) => Bun.file(join(app.root, ".hamur/types-templates", filename)).exists()
  await typegen(["billing/events.d.ts", "billing/old.d.ts", "gone/all.d.ts"])
  expect(await exists("billing/events.d.ts")).toBe(true)
  await typegen(["billing/events.d.ts"])
  expect(await Promise.all(["billing/events.d.ts", "billing/old.d.ts", "gone/all.d.ts"].map(exists))).toEqual([
    true,
    false,
    false,
  ])
})

test("addTypeTemplate refuses a context that is not app, server, shared or node", async () => {
  await withModule(() => {
    const add = (context: unknown) => () =>
      kit.addTypeTemplate({ filename: "a.d.ts", getContents: () => "" }, { context: context as never })
    expect(add(["client"])).toThrow(
      'hamur/kit: addTypeTemplate context must list "app", "server", "shared" or "node" (got "client")',
    )
    expect(add(["app", "client"])).toThrow('(got "client")')
  })
})

const LAYER = (config: string) =>
  `import { defineConfig } from "hamur";\nexport default defineConfig(() => (${config}));\n`
const LAYERS_CONFIG = `import one from "./layers/one/hamur.config.ts";
import two from "./layers/two/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [one(), two()] }));`

test("getLayerDirectories lists the app and two layers in priority order with absolute paths ending in /", async () => {
  let dirs: kit.LayerDirectories[] = []
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "layers/one/hamur.config.ts": LAYER(`{ name: "one" }`),
      "layers/two/hamur.config.ts": LAYER(`{ name: "two" }`),
    },
    LAYERS_CONFIG,
  )
  apps.push(app)
  await createContext({
    rootDir: app.root,
    overrides: {
      use: [
        kit.defineModule({
          meta: { name: "test" },
          setup: () => {
            dirs = kit.getLayerDirectories()
          },
        })(),
      ],
    },
  })
  expect(dirs.map((entry) => entry.name)).toEqual([undefined, "one", "two"])
  expect("name" in dirs[0]!).toBe(false)
  const dir = (path: string) => join(app.root, path) + sep
  expect(dirs.map((entry) => entry.root)).toEqual([app.root + sep, dir("layers/one"), dir("layers/two")])
  expect(dirs[1]).toEqual({
    name: "one",
    root: dir("layers/one"),
    app: dir("layers/one/app"),
    appPages: [dir("layers/one/app/pages")],
    appLayouts: dir("layers/one/app/layouts"),
    appMiddleware: dir("layers/one/app/middleware"),
    appPlugins: dir("layers/one/app/plugins"),
    server: dir("layers/one/server"),
    public: dir("layers/one/public"),
    shared: dir("layers/one/shared"),
  })
})

test("a layer srcDir changes its app entry and the four app* entries", async () => {
  let dirs: kit.LayerDirectories[] = []
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "layers/one/hamur.config.ts": LAYER(`{ name: "one", srcDir: "src" }`),
    },
    `import one from "./layers/one/hamur.config.ts";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [one()] }));`,
  )
  apps.push(app)
  await createContext({
    rootDir: app.root,
    overrides: {
      use: [
        kit.defineModule({
          meta: { name: "test" },
          setup: () => {
            dirs = kit.getLayerDirectories()
          },
        })(),
      ],
    },
  })
  const dir = (path: string) => join(app.root, path) + sep
  const layer = dirs[1]!
  expect(layer.app).toBe(dir("layers/one/src"))
  expect(layer.appPages).toEqual([dir("layers/one/src/pages")])
  expect(layer.appLayouts).toBe(dir("layers/one/src/layouts"))
  expect(layer.appMiddleware).toBe(dir("layers/one/src/middleware"))
  expect(layer.appPlugins).toBe(dir("layers/one/src/plugins"))
  expect(dirs[0]!.app).toBe(dir("app"))
})

test("dir.pages with several entries gives one appPages path each", async () => {
  let dirs: kit.LayerDirectories[] = []
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, "app/docs/a.ts": `export default () => "a";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", dir: { pages: ["pages", "docs"] } }));`,
  )
  apps.push(app)
  await createContext({
    rootDir: app.root,
    overrides: {
      use: [
        kit.defineModule({
          meta: { name: "test" },
          setup: () => {
            dirs = kit.getLayerDirectories()
          },
        })(),
      ],
    },
  })
  expect(dirs).toHaveLength(1)
  expect(dirs[0]!.appPages).toEqual(["pages", "docs"].map((name) => join(app.root, "app", name) + sep))
})

test("getLayerDirectories throws outside a module", () => {
  expect(() => kit.getLayerDirectories()).toThrow()
})

test("hamur info lists each layer as name (root)", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "layers/one/hamur.config.ts": LAYER(`{ name: "one" }`),
      "layers/two/hamur.config.ts": LAYER("{}"),
    },
    LAYERS_CONFIG,
  )
  apps.push(app)
  const lines: string[] = []
  await infoCommand.run({
    root: app.root,
    values: {},
    debug: false,
    config: {},
    out: textOutput((line) => void lines.push(line)),
  } as never)
  expect(lines.slice(lines.indexOf("Layers:"), lines.indexOf("rc:"))).toEqual([
    "Layers:",
    `  one (${join(app.root, "layers/one")})`,
    `  two (${join(app.root, "layers/two")})`,
  ])
})

const TOOL = (name: string) =>
  `import { defineTool } from "hamur/app";\nexport default defineTool({ name: ${JSON.stringify(name)}, description: "d", execute: () => 1 });\n`

test("addTool adds a module tool to #hamur/webmcp; an app tool of its name wins and the build logs it once", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/tools/search.ts": TOOL("search"),
    "tools/lookup.ts": TOOL("lookup"),
    "tools/search.ts": TOOL("search"),
  })
  apps.push(app)
  const log = spyOn(console, "log").mockImplementation(() => {})
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const hamur = await createContext({
      rootDir: app.root,
      overrides: {
        experimental: { webmcp: true },
        use: [
          kit.defineModule({
            meta: { name: "x" },
            setup() {
              kit.addTool({ src: join(app.root, "tools/lookup.ts") })
              kit.addTool({ src: join(app.root, "tools/search.ts") })
            },
          })(),
        ],
      },
    })
    expect(hamur.tools.map((tool) => tool.name)).toEqual(["search", "lookup"])
    expect(hamur.tools[0]!.path).toBe(join(app.root, "app/tools/search.ts"))
    const source = await hamur.vfs.source("#hamur/webmcp", "client")
    expect(source).toContain(JSON.stringify(join(app.root, "tools/lookup.ts")))
    expect(source).not.toContain(JSON.stringify(join(app.root, "tools/search.ts")))
    const lines = [...log.mock.calls, ...warn.mock.calls]
      .map((call) => call.join(" "))
      .filter((line) =>
        line.includes(
          diagnostic("HAMUR_W1232", 'WebMCP tool "search" from module "x" is shadowed by app/tools/search.ts'),
        ),
      )
    expect(lines).toHaveLength(1)
  } finally {
    log.mockRestore()
    warn.mockRestore()
  }
})

test("with experimental.webmcp off, addTool adds nothing and logs nothing", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/tools/search.ts": TOOL("search"),
    "tools/search.ts": TOOL("search"),
  })
  apps.push(app)
  const log = spyOn(console, "log").mockImplementation(() => {})
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const hamur = await createContext({
      rootDir: app.root,
      overrides: {
        use: [
          kit.defineModule({
            meta: { name: "x" },
            setup: () => kit.addTool({ src: join(app.root, "tools/search.ts") }),
          })(),
        ],
      },
    })
    expect(hamur.tools).toEqual([])
    expect(kitState(hamur).tools).toEqual([])
    expect([...log.mock.calls, ...warn.mock.calls].some((call) => call.join(" ").includes("WebMCP"))).toBe(false)
  } finally {
    log.mockRestore()
    warn.mockRestore()
  }
})

test("a mount a module adds in the removed form fails like one in the config, naming the call; a module mount made by hamur/storage loads", async () => {
  const removed = withModule((hamur) => {
    ;(hamur.options.storage as Record<string, unknown>).cache = { driver: "redis", url: "redis://cache" }
    ;(hamur.options.devStorage as Record<string, unknown>).cache = { driver: "fs", base: ".data" }
  })
  await expect(removed).rejects.toThrow(
    'Invalid config (modules):\n  storage.cache: { driver: "redis" } was removed; write redis({ … }) from "hamur/storage"\n  devStorage.cache: { driver: "fs" } was removed; write fs({ … }) from "hamur/storage"',
  )
  const added = await withModule((hamur) => {
    hamur.options.storage.cache = memory()
  })
  expect(added.options.storage.cache).toEqual(memory())
})
