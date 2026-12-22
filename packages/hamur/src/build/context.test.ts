import { afterEach, expect, spyOn, test } from "bun:test"
import { join } from "node:path"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { addRouteRules, defineModule } from "../kit/index.ts"
import { setBuildLogLevel } from "../log/index.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function app(files: Record<string, string> = {}, config?: string) {
  const created = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "app/pages/about.ts": `export default () => "about";`,
      "app/pages/blog/[slug].ts": `export default (p) => "post " + p.slug;`,
      ...files,
    },
    config,
  )
  apps.push(created)
  return created
}

async function bundle(
  root: string,
  source: string,
  hamur: Awaited<ReturnType<typeof createContext>>,
  target: "client" | "server" = "client",
) {
  await Bun.write(join(root, "entry.ts"), source)
  const result = await Bun.build({
    entrypoints: [join(root, "entry.ts")],
    root,
    target: target === "client" ? "browser" : "bun",
    splitting: true,
    outdir: join(root, `out-${target}`),
    plugins: [hamur.vfs.plugin(target)],
  })
  expect(result.logs.filter((log) => log.level === "error")).toEqual([])
  expect(result.success).toBe(true)
  return result
}

test("a bundle importing #hamur/routes has one lazy import per page", async () => {
  const { root } = await app()
  const hamur = await createContext({ rootDir: root })
  const result = await bundle(root, `import routes from "#hamur/routes"; console.log(routes);`, hamur)
  const entry = await result.outputs.find((o) => o.kind === "entry-point")!.text()
  expect(entry.match(/import\(/g)).toHaveLength(3)
  expect(result.outputs.filter((o) => o.kind === "chunk")).toHaveLength(3)
})

test("every listed virtual module resolves in a build", async () => {
  const { root } = await app({ "app/error.ts": `export default () => "oops";` })
  const hamur = await createContext({ rootDir: root })
  const ids = [
    "#hamur/routes",
    "#hamur/server-routes",
    "#hamur/config",
    "#hamur/manifest",
    "#hamur/error-page",
    "#hamur/client-entry",
    "#hamur/server-entry",
  ]
  expect(hamur.vfs.ids()).toEqual(expect.arrayContaining(ids))
  const imports = ids.map((id, i) => `import * as m${i} from "${id}";`).join("\n")
  const uses = ids.map((_, i) => `m${i}`).join(", ")
  await bundle(root, `${imports}\nconsole.log(${uses});`, hamur, "server")
})

test("#hamur/config exposes only public runtime config to the client", async () => {
  const { root } = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", runtimeConfig: { secret: "s3", public: { site: "x" } } }));`,
  )
  const hamur = await createContext({ rootDir: root })
  const client = await hamur.vfs.source("#hamur/config", "client")
  const server = await hamur.vfs.source("#hamur/config", "server")
  expect(client).toContain('"site":"x"')
  expect(client).not.toContain("s3")
  expect(server).toContain("s3")
})

test("#hamur/config carries app.htmlLimitedBots as { source, flags } to the server only", async () => {
  const { root } = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { htmlLimitedBots: /MyBot/i } }));`,
  )
  const hamur = await createContext({ rootDir: root })
  expect(await hamur.vfs.source("#hamur/config", "server")).toContain(
    '"htmlLimitedBots":{"source":"MyBot","flags":"i"}',
  )
  expect(await hamur.vfs.source("#hamur/config", "client")).not.toContain("htmlLimitedBots")
})

test("addTemplate-style templates become #hamur/<filename>", async () => {
  const { root } = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", hooks: { "templates:extend": (t) => t.push({ filename: "hello", getContents: () => "export default 42;" }) } }));`,
  )
  const hamur = await createContext({ rootDir: root })
  expect(await hamur.vfs.source("#hamur/hello", "client")).toBe("export default 42;")
})

test("pages:extend can change the routes before the module is generated", async () => {
  const { root } = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", hooks: { "pages:extend": (routes) => routes.splice(1) } }));`,
  )
  const hamur = await createContext({ rootDir: root })
  expect(hamur.routes).toHaveLength(1)
  expect((await hamur.vfs.source("#hamur/routes", "client")).match(/import\(/g)).toHaveLength(1)
})

test("an unknown #hamur id fails the build with its name", async () => {
  const { root } = await app()
  const hamur = await createContext({ rootDir: root })
  await Bun.write(join(root, "entry.ts"), `import "#hamur/nothing";`)
  const result = await Bun.build({
    entrypoints: [join(root, "entry.ts")],
    root,
    plugins: [hamur.vfs.plugin("client")],
    throw: false,
  })
  expect(result.success).toBe(false)
  expect(result.logs.map(String).join("\n")).toContain("#hamur/nothing")
})

test("debug writes every loaded virtual module to a file under .hamur/virtual/<target>", async () => {
  const { root } = await app()
  const hamur = await createContext({ rootDir: root, debug: true })
  await bundle(
    root,
    `import routes from "#hamur/routes"; import c from "#hamur/config"; console.log(routes, c);`,
    hamur,
  )
  expect(await Bun.file(join(root, ".hamur/virtual/client/routes.ts")).text()).toContain("component: () => import(")
  expect(await Bun.file(join(root, ".hamur/virtual/client/config.ts")).exists()).toBe(true)
})

test("without debug nothing is written", async () => {
  const { root } = await app()
  const hamur = await createContext({ rootDir: root })
  await bundle(root, `import routes from "#hamur/routes"; console.log(routes);`, hamur)
  expect(await Bun.file(join(root, ".hamur/virtual/client/routes.ts")).exists()).toBe(false)
})

const moduleDoor = {
  "modules/users.ts": `import { addServer, createResolver, defineModule } from ${JSON.stringify(join(import.meta.dir, "../kit/index.ts"))};\nexport default defineModule({ meta: { name: "users" }, setup() { addServer(createResolver(import.meta.url).resolve("./door.ts")); } });`,
  "modules/door.ts": `export { getUid } from "./uid.ts";`,
  "modules/uid.ts": `export const getUid = defineHandler({ route: "/api/users/:uid", handler: () => "user" });`,
}
const moduleConfig = `import users from "./modules/users.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [users()] }));`

test("a module's route that matches the URLs of an app route with another param name fails the build, naming both", async () => {
  const { root } = await app(
    {
      ...moduleDoor,
      "server/index.ts": `export { getId } from "./id.ts";`,
      "server/id.ts": `export const getId = defineHandler({ route: "/api/users/:id", handler: () => "user" });`,
    },
    moduleConfig,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    `Server route "/api/users/:uid" (modules/uid.ts#getUid, door modules/door.ts) conflicts with "/api/users/:id" (server/id.ts#getId, door server/index.ts)`,
  )
})

test("every #hamur/server-routes record carries its file relative to rootDir on the server target, and none on the client", async () => {
  const { root } = await app(
    {
      ...moduleDoor,
      "server/index.ts": `export { health } from "./health.ts";`,
      "server/health.ts": `export const health = defineHandler({ route: "/health", handler: () => "ok" });`,
    },
    moduleConfig,
  )
  const hamur = await createContext({ rootDir: root })
  const source = await hamur.vfs.source("#hamur/server-routes", "server")
  expect(source).toContain('file: "server/health.ts"')
  expect(source).toContain('file: "modules/uid.ts"')
  expect(await hamur.vfs.source("#hamur/server-routes", "client")).toBe("export default [];\n")
})

test("an unknown config key warns with a hint; use and a known key do not", async () => {
  const created = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", runtimeconfig: {}, ssr: true, srcDirr: "app", use: [] }));`,
  )
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await createContext({ rootDir: created.root })
    const lines = warn.mock.calls.map((call) => String(call[0]))
    expect(lines).toContain(
      "[hamur] " + diagnostic("HAMUR_W0196", `Unknown config key "runtimeconfig" (did you mean "runtimeConfig"?)`),
    )
    expect(lines).toContain(
      "[hamur] " + diagnostic("HAMUR_W0196", `Unknown config key "srcDirr" (did you mean "srcDir"?)`),
    )
    expect(lines.filter((line) => line.includes("Unknown config key"))).toHaveLength(2)
  } finally {
    warn.mockRestore()
  }
})

const ORDER = [
  "templates:extend",
  "prepare:types",
  "ready",
  "build:before",
  "build:client:config",
  "build:manifest",
  "build:server:config",
  "prerender:done",
  "build:done",
] as const

function recording(log: string[]) {
  return defineModule({
    meta: { name: "recording" },
    setup(_options, hamur) {
      for (const name of [...ORDER, "build:error"] as const) {
        hamur.hooks.hook(name, ((..._args: unknown[]) => {
          log.push(name)
        }) as never)
      }
    },
  })
}

test("ready is called once at the end of createContext with the context, after typegen and before build:before; build:manifest follows the client build", async () => {
  const { root } = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  await linkPackages(root)
  const log: string[] = []
  let seen = 0
  let manifestEntry: string | undefined
  const module = defineModule({
    meta: { name: "args" },
    setup(_options, hamur) {
      hamur.hooks.hook("ready", (context) => void (seen = context.routes.length))
      hamur.hooks.hook("build:manifest", (manifest) => void (manifestEntry = manifest.entry))
    },
  })
  const hamur = await createContext({ rootDir: root, overrides: { use: [recording(log)(), module()] } })
  expect(log).toEqual(["templates:extend", "prepare:types", "ready"])
  expect(seen).toBe(3)
  await build(hamur)
  expect(log.filter((name) => name !== "build:error")).toEqual([...ORDER])
  expect(manifestEntry).toBeTruthy()
}, 60_000)

test("a change to the manifest in build:manifest reaches the served HTML", async () => {
  const { root } = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  await linkPackages(root)
  const module = defineModule({
    meta: { name: "manifest" },
    setup(_options, hamur) {
      hamur.hooks.hook("build:manifest", (manifest) => void manifest.css.push("/injected-by-module.css"))
    },
  })
  const hamur = await createContext({ rootDir: root, overrides: { use: [module()] } })
  await build(hamur)
  const server = await import(join(root, ".output/server/index.mjs"))
  const answer: Response = await server.default.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
  )
  expect(await answer.text()).toContain("/injected-by-module.css")
}, 60_000)

test("build:manifest gets the client metafile under the served chunk names, with each chunk's exports", async () => {
  const { root } = await app(
    { "app/pages/about.ts": `export const aboutMarker = 1;\nexport default () => "about";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  await linkPackages(root)
  let seen: { metafile: Bun.BuildMetafile } | undefined
  const module = defineModule({
    meta: { name: "metafile" },
    setup(_options, hamur) {
      hamur.hooks.hook("build:manifest", (_manifest, client) => void (seen = { metafile: client.metafile }))
    },
  })
  const hamur = await createContext({ rootDir: root, overrides: { use: [module()] } })
  await build(hamur)
  const [key, output] = Object.entries(seen!.metafile.outputs).find(([, out]) => out.exports.includes("aboutMarker"))!
  expect(key).toMatch(/^\.\/[0-9a-f]{16}\.js$/)
  expect(output.exports).toContain("default")
  expect(Object.values(hamur.chunkURLs ?? {})).toContain(`/_hamur/${key.slice(2)}`)
}, 60_000)

test("a failing page import calls build:error once with the build error", async () => {
  const { root } = await app(
    { "app/pages/bad.ts": `import "./missing-file.ts";\nexport default () => "bad";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  await linkPackages(root)
  const errors: unknown[] = []
  const module = defineModule({
    meta: { name: "errors" },
    setup(_options, hamur) {
      hamur.hooks.hook("build:error", (error) => void errors.push(error))
    },
  })
  const hamur = await createContext({ rootDir: root, overrides: { use: [module()] } })
  await expect(build(hamur)).rejects.toThrow("build failed")
  expect(errors).toHaveLength(1)
  expect(String((errors[0] as Error).message)).toContain("build failed")
}, 60_000)

test("a hook that throws after build:before calls build:error once and the build fails with that error", async () => {
  const { root } = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  await linkPackages(root)
  const errors: unknown[] = []
  const module = defineModule({
    meta: { name: "throws" },
    setup(_options, hamur) {
      hamur.hooks.hook("build:server:config", () => {
        throw new Error("boom from a hook")
      })
      hamur.hooks.hook("build:error", (error) => void errors.push(error))
    },
  })
  const hamur = await createContext({ rootDir: root, overrides: { use: [module()] } })
  await expect(build(hamur)).rejects.toThrow("boom from a hook")
  expect(errors).toHaveLength(1)
  expect((errors[0] as Error).message).toBe("boom from a hook")
}, 60_000)

test("a build:error hook that throws is logged and the first error stands", async () => {
  const { root } = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  await linkPackages(root)
  const module = defineModule({
    meta: { name: "double" },
    setup(_options, hamur) {
      hamur.hooks.hook("build:before", () => {
        throw new Error("first")
      })
      hamur.hooks.hook("build:error", () => {
        throw new Error("second")
      })
    },
  })
  const hamur = await createContext({ rootDir: root, overrides: { use: [module()] } })
  const error = spyOn(console, "error").mockImplementation(() => {})
  try {
    await expect(build(hamur)).rejects.toThrow("first")
    expect(error.mock.calls.map((call) => String(call[0]))).toContain("[hamur] build:error hook failed: second")
  } finally {
    error.mockRestore()
  }
}, 60_000)

test("restart in hamur build logs at debug and does nothing", async () => {
  const { root } = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const hamur = await createContext({ rootDir: root })
  const out = spyOn(console, "log").mockImplementation(() => {})
  const previous = setBuildLogLevel("debug")
  try {
    await hamur.hooks.callHook("restart")
    expect(
      out.mock.calls
        .map((call) => String(call[0]))
        .some((line) => line.includes("restart requested by a module; a build does not restart")),
    ).toBe(true)
  } finally {
    setBuildLogLevel(previous)
    out.mockRestore()
  }
})

test("restart in dev before the runner is up is remembered for it", async () => {
  const { root } = await app()
  const hamur = await createContext({ rootDir: root, dev: true })
  const { kitState } = await import("../kit/context.ts")
  expect(kitState(hamur).restartRequested).toBeUndefined()
  await hamur.hooks.callHook("restart")
  expect(kitState(hamur).restartRequested).toBe(true)
})

test("a kit call that adds something throws in ready, as from build:before", async () => {
  const { root } = await app()
  const module = defineModule({
    meta: { name: "late" },
    setup(_options, hamur) {
      hamur.hooks.hook("ready", () => {
        addRouteRules({ "/late": { noindex: true } })
      })
    },
  })
  await expect(createContext({ rootDir: root, overrides: { use: [module()] } })).rejects.toThrow(
    'hamur/kit: addRouteRules() was called in the "ready" hook, after server routes were read',
  )
})

const fakeAdapterPackage = (name: string, adapter: string): Record<string, string> => ({
  [`node_modules/@hamur/adapter-${name}/package.json`]: JSON.stringify({
    name: `@hamur/adapter-${name}`,
    version: "1.0.0",
    type: "module",
    exports: { "./adapter": "./adapter.js" },
  }),
  [`node_modules/@hamur/adapter-${name}/adapter.js`]: adapter,
})

test("adapter hooks run after the modules' modules:done, the app's adapter before its island libraries, and a kit call in one names the adapter", async () => {
  const { root } = await app(
    {
      ...fakeAdapterPackage(
        "html",
        `import { addDevServerHandler } from "hamur/kit";

export default { name: "html", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: [], hooks: {
  "modules:done": [() => { globalThis.__hookOrder.push("html 1"); addDevServerHandler({ route: "/x", handler: () => undefined }); }, () => { globalThis.__hookOrder.push("html 2"); }],
  "dev:chnage": () => {},
} };`,
      ),
      ...fakeAdapterPackage(
        "svelte",
        `export default { name: "svelte", contract: ${ADAPTER_CONTRACT}, extensions: [".svelte"], clientEntry: "c", serverEntry: "s", islandEntry: "i", peers: [], hooks: { "modules:done": () => { globalThis.__hookOrder.push("svelte"); } } };`,
      ),
      ...fakeAdapterPackage(
        "vue",
        `export default { name: "vue", contract: ${ADAPTER_CONTRACT}, extensions: [".vue"], clientEntry: "c", serverEntry: "s", islandEntry: "i", peers: [], hooks: { "modules:done": () => { globalThis.__hookOrder.push("vue"); } } };`,
      ),
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", experimental: { islandLibraries: ["vue", "svelte"] } }));`,
  )
  const order: string[] = []
  const scope = globalThis as { __hookOrder?: string[] }
  scope.__hookOrder = order
  const module = defineModule({
    meta: { name: "first" },
    hooks: { "modules:done": () => void order.push("module hooks") },
    setup(_options, hamur) {
      hamur.hooks.hook("modules:done", () => void order.push("module setup"))
    },
  })
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const hamur = await createContext({ rootDir: root, overrides: { use: [module()] } })
    expect(order).toEqual(["module hooks", "module setup", "html 1", "html 2", "vue", "svelte"])
    const { kitState } = await import("../kit/context.ts")
    expect(kitState(hamur).devHandlers).toEqual([
      { route: "/x", handler: expect.any(Function), adapter: "@hamur/adapter-html" },
    ])
    expect(warn.mock.calls.map((call) => String(call[0]))).toContain(
      "[hamur] " + diagnostic("HAMUR_W0195", `Unknown hook "dev:chnage" (did you mean "dev:change"?)`),
    )
  } finally {
    warn.mockRestore()
    delete scope.__hookOrder
  }
})
