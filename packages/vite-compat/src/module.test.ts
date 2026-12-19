import { afterEach, expect, spyOn, test } from "bun:test"
import { basename, dirname, join } from "node:path"
import type {
  BunPlugin,
  OnLoadArgs,
  OnLoadCallback,
  OnResolveArgs,
  OnResolveCallback,
  PluginBuilder,
  PluginConstraints,
} from "bun"
import { createContext } from "../../hamur/src/build/context.ts"
import type { TransformContext, TransformOptions } from "../../hamur/src/build/transform-chain.ts"
import { publicSources } from "../../hamur/src/kit/assets.ts"
import { kitState } from "../../hamur/src/kit/context.ts"
import { createApp, type FakeApp } from "../../../tests/utils/app.ts"
import { fromVite } from "./index.ts"
import type { VitePluginOption } from "./types.ts"
import { diagnostic, slashPath, type HamurModule, type ModuleUse } from "hamur/kit"

const metaOf = (use: ModuleUse) => (use["~use"] as HamurModule).meta

const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function context(
  plugin: VitePluginOption,
  { dev = false, files = {} }: { dev?: boolean; files?: Record<string, string> } = {},
) {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root, dev, overrides: { use: [fromVite(plugin)] } })
  return { app, hamur }
}

interface Captured {
  resolves: Array<{ constraints: PluginConstraints; callback: OnResolveCallback }>
  loads: Array<{ constraints: PluginConstraints; callback: OnLoadCallback }>
}

function capture(
  plugin: BunPlugin | undefined,
  config: Partial<Bun.BuildConfig> = { target: "browser", define: { "import.meta.server": "false" } },
): Captured {
  const captured: Captured = { resolves: [], loads: [] }
  const builder = {
    config,
    onResolve(constraints: PluginConstraints, callback: OnResolveCallback) {
      captured.resolves.push({ constraints, callback })
      return builder
    },
    onLoad(constraints: PluginConstraints, callback: OnLoadCallback) {
      captured.loads.push({ constraints, callback })
      return builder
    },
  }
  void plugin!.setup(builder as unknown as PluginBuilder)
  return captured
}

async function resolveWith(captured: Captured, path: string, importer = "/app/app/pages/index.ts", namespace = "file") {
  for (const { constraints, callback } of captured.resolves) {
    if (constraints.namespace !== undefined && constraints.namespace !== namespace) continue
    if (!constraints.filter.test(path)) continue
    const out = await callback({
      path,
      importer,
      namespace,
      resolveDir: "/app/app/pages",
      kind: "import-statement",
    } as OnResolveArgs)
    if (out) return out
  }
  return undefined
}

async function loadWith(captured: Captured, path: string, namespace: string) {
  for (const { constraints, callback } of captured.loads) {
    if ((constraints.namespace ?? "file") !== namespace || !constraints.filter.test(path)) continue
    const out = await callback({ path, namespace, loader: "js" } as OnLoadArgs)
    if (out) return out
  }
  return undefined
}

const bunPlugin = (hamur: Awaited<ReturnType<typeof createContext>>, name: string) =>
  hamur.options.build.plugins.find((plugin) => plugin.name === `vite:${name}`)
const transforms = (hamur: Awaited<ReturnType<typeof createContext>>): TransformOptions[] => kitState(hamur).transforms
const ctx = (
  id: string,
  loader: TransformContext["loader"] = "ts",
  target: TransformContext["target"] = "client",
): TransformContext => ({ id, loader, target, dev: false })

function warnings(run: () => Promise<unknown>): Promise<string[]> {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  return run()
    .then(() => warn.mock.calls.map((call) => call.map(String).join(" ")))
    .finally(() => warn.mockRestore())
}

test("the module is named after the first plugin, a second call with that name gets its own, and a promise first leaves it unnamed", () => {
  const first = metaOf(fromVite([null, false, [{ name: "named-first" }], { name: "b" }]))!.name!
  expect(first).toMatch(/^vite:named-first(?::\d+)?$/)
  expect(metaOf(fromVite({ name: "named-first" }))!.name).not.toBe(first)
  expect(metaOf(fromVite(Promise.resolve({ name: "a" })))).toBeUndefined()
})

test("two fromVite calls whose first plugin has one name both run", async () => {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const hamur = await createContext({
    rootDir: app.root,
    overrides: {
      use: [fromVite({ name: "dup", transform: () => null }), fromVite({ name: "dup", transform: () => null })],
    },
  })
  expect(transforms(hamur).map(({ name }) => name)).toEqual(["vite:dup", "vite:dup:2"])
})

test("a virtual module of Hamur imports as the path its imports resolve from", async () => {
  const seen: Array<string | undefined> = []
  const { hamur } = await context({
    name: "x",
    resolveId: (_source: string, importer: string | undefined) => (seen.push(importer), null),
  })
  await resolveWith(capture(bunPlugin(hamur, "x")), "../../../app/a.vue", "#hamur/routes", "hamur-virtual")
  expect(seen).toEqual([slashPath(hamur.vfs.path("#hamur/routes", "client"))])
})

test("ssr follows the build's side: a Workers or edge server build has Bun's browser target and is still ssr", async () => {
  const seen: boolean[] = []
  const { hamur } = await context({
    name: "x",
    resolveId: (_source: string, _importer: string | undefined, options: { ssr: boolean }) => (
      seen.push(options.ssr),
      null
    ),
    load: () => null,
  })
  await resolveWith(
    capture(bunPlugin(hamur, "x"), {
      target: "browser",
      conditions: ["workerd", "worker"],
      define: { "import.meta.server": "true" },
    }),
    "a",
  )
  await resolveWith(
    capture(bunPlugin(hamur, "x"), { target: "browser", define: { "import.meta.server": "false" } }),
    "a",
  )
  await resolveWith(capture(bunPlugin(hamur, "x"), { target: "bun" }), "a")
  expect(seen).toEqual([true, false, true])
})

test("resolveId's \\0 id is namespace vite, load gets the \\0 id back, and the loader comes from the id's extension", async () => {
  const seen: unknown[] = []
  const { hamur } = await context({
    name: "x",
    resolveId(source: string, importer: string | undefined, options: { ssr: boolean }) {
      seen.push([source, importer, options.ssr])
      if (source === "virtual:x") return "\0x"
      if (source === "virtual:css") return "\0x.css"
      return null
    },
    load: (id: string) => (id === "\0x" ? "export default 1" : id === "\0x.css" ? "a{color:red}" : null),
  })
  const client = capture(bunPlugin(hamur, "x"))
  expect(await resolveWith(client, "virtual:x")).toEqual({ path: "x", namespace: "vite" })
  expect(await resolveWith(client, "./other")).toBeUndefined()
  expect(await loadWith(client, "x", "vite")).toEqual({ contents: "export default 1", loader: "js" })
  expect(await resolveWith(client, "virtual:css")).toEqual({ path: "x.css", namespace: "vite" })
  expect(await loadWith(client, "x.css", "vite")).toEqual({ contents: "a{color:red}", loader: "css" })
  await resolveWith(capture(bunPlugin(hamur, "x"), { target: "bun" }), "virtual:x")
  expect(seen).toEqual([
    ["virtual:x", "/app/app/pages/index.ts", false],
    ["./other", "/app/app/pages/index.ts", false],
    ["virtual:css", "/app/app/pages/index.ts", false],
    ["virtual:x", "/app/app/pages/index.ts", true],
  ])
})

test("an absolute path is a file module, a plain id keeps its form for load, and false or external: true are external", async () => {
  const loaded: string[] = []
  const { hamur } = await context({
    name: "x",
    resolveId(source: string) {
      if (source === "abs") return "/srv/a.ts"
      if (source === "plain") return "virtual:plain"
      if (source === "gone") return false
      if (source === "cdn") return { id: "https://cdn.example/a.js", external: true }
      return null
    },
    load(id: string) {
      loaded.push(id)
      return null
    },
  })
  const client = capture(bunPlugin(hamur, "x"))
  expect(await resolveWith(client, "abs")).toEqual({ path: "/srv/a.ts", namespace: "file" })
  expect(await resolveWith(client, "gone")).toEqual({ path: "gone", external: true })
  expect(await resolveWith(client, "cdn")).toEqual({ path: "https://cdn.example/a.js", external: true })
  expect(await resolveWith(client, "plain")).toEqual({ path: "virtual:plain", namespace: "vite" })
  await loadWith(client, "virtual:plain", "vite")
  expect(loaded).toEqual(["virtual:plain"])
  expect(client.loads.map(({ constraints }) => constraints.namespace)).toEqual(["vite"])
})

test("a hook filter narrows Bun's filter, gates the call, and gives load an onLoad in the file namespace", async () => {
  const calls: string[] = []
  const { hamur } = await context({
    name: "x",
    resolveId: { filter: { id: /^virtual:/ }, handler: (source: string) => (calls.push(source), null) },
    load: {
      filter: { id: { include: /\.md$/, exclude: /draft/ } },
      handler: (id: string) => `export default ${JSON.stringify(id)}`,
    },
  })
  const client = capture(bunPlugin(hamur, "x"))
  const [own, claim, imports] = client.resolves.map(({ constraints }) => constraints.filter)
  expect([own!.source, imports!.source]).toEqual(["^virtual:", "^(?!react-refresh\\/)"])
  const specifiers = ["./a", "./a.ts", "/app/a.tsx", "../a.css", "lucide-react", "./a.md", "/app/a.svg", "./a.ts?mine"]
  expect(specifiers.filter((specifier) => claim!.test(specifier))).toEqual(["./a.md", "/app/a.svg", "./a.ts?mine"])
  await resolveWith(client, "virtual:a")
  await resolveWith(client, "react")
  expect(calls).toEqual(["virtual:a"])
  expect(client.loads.map(({ constraints }) => [constraints.namespace, constraints.filter.source])).toEqual([
    ["vite", ".*"],
    ["file", process.platform === "win32" ? ".*" : "\\.md$"],
  ])
  expect(await loadWith(client, "/app/a.md", "file")).toEqual({ contents: `export default "/app/a.md"`, loader: "js" })
  expect(await loadWith(client, "/app/draft.md", "file")).toBeUndefined()
})

test("transforms keep each plugin's place: enforce, then a hook's own order, each group in the order given", async () => {
  const { hamur } = await context([
    { name: "post", enforce: "post", transform: () => null },
    { name: "normal", transform: () => null },
    { name: "Pre Plugin", enforce: "pre", transform: () => null },
    { name: "late", transform: { order: "post", handler: () => null } },
  ])
  expect(transforms(hamur).map(({ name, enforce }) => [name, enforce])).toEqual([
    ["vite:pre-plugin", "pre"],
    ["vite:normal", undefined],
    ["vite:post", "post"],
    ["vite:late", "post"],
  ])
})

test("a normal plugin's transform gets the module transpiled to JavaScript, a pre one the TypeScript", async () => {
  const seen: Record<string, { code: string; moduleType: string }> = {}
  const record = (name: string) => (code: string, _id: string, options: { moduleType: string }) => {
    seen[name] = { code, moduleType: options.moduleType }
    return `${code}\n// ${name}`
  }
  const { hamur } = await context([
    { name: "normal", transform: record("normal") },
    { name: "early", enforce: "pre", transform: record("early") },
  ])
  const source = `const label: string = "x";\nexport default () => label;\n`
  const [early, normal] = transforms(hamur)
  expect(await early!.transform(source, ctx("/app/app/pages/index.ts"))).toEqual({ code: `${source}\n// early` })
  const out = (await normal!.transform(source, ctx("/app/app/pages/index.ts"))) as { code: string; loader: string }
  expect(seen.early).toEqual({ code: source, moduleType: "ts" })
  expect(seen.normal!.code).not.toContain(": string")
  expect(seen.normal!.code).toContain("export default")
  expect(seen.normal!.moduleType).toBe("js")
  expect(out.loader).toBe("js")
})

test("a transform filter is tested on the Vite id, \\0 for namespace vite, and a non-script module it turns into code becomes js", async () => {
  const ids: string[] = []
  const { hamur } = await context({
    name: "md",
    transform: {
      filter: { id: /\.md$/, code: "#" },
      handler(code: string, id: string, options: { ssr: boolean }) {
        ids.push(`${id} ${options.ssr}`)
        return `export default ${JSON.stringify(code)}`
      },
    },
  })
  const [md] = transforms(hamur)
  expect(md!.filter!.id!.test("/app/notes.md")).toBe(true)
  expect(md!.filter!.id!.test("vite:anything")).toBe(true)
  expect(await md!.transform("# Hi", ctx("/app/notes.md", "file", "server"))).toEqual({
    code: `export default "# Hi"`,
    loader: "js",
  })
  expect(await md!.transform("no heading", ctx("/app/notes.md", "file"))).toBeUndefined()
  expect(await md!.transform("# Hi", ctx("/app/notes.ts"))).toBeUndefined()
  expect(ids).toEqual(["/app/notes.md true"])
})

test("a Windows path reaches transform, load and resolveId written with /, \\0 ids included, and a path they return with \\ is a file", async () => {
  const seen: string[] = []
  const { hamur } = await context({
    name: "win",
    resolveId: {
      filter: { id: /^virtual:/ },
      handler(source: string, importer: string | undefined) {
        seen.push(`resolve ${importer}`)
        return source === "virtual:disk" ? "C:\\app\\pages\\disk.md" : "\0C:\\app\\virtual\\a.md"
      },
    },
    load: {
      filter: { id: /\/(?:pages|virtual)\/[^/]+\.md$/ },
      handler(id: string) {
        seen.push(`load ${id}`)
        return "export default 1"
      },
    },
    transform: {
      filter: { id: /\/(?:pages|virtual)\/[^/]+\.md$/ },
      handler(_code: string, id: string) {
        seen.push(`transform ${id}`)
        return null
      },
    },
  })
  const client = capture(bunPlugin(hamur, "win"))
  expect(await resolveWith(client, "virtual:disk", "C:\\app\\pages\\index.ts")).toEqual({
    path: "C:\\app\\pages\\disk.md",
    namespace: "file",
  })
  expect(await resolveWith(client, "virtual:a")).toEqual({ path: "C:/app/virtual/a.md", namespace: "vite" })
  const onFile = client.loads.find(({ constraints }) => constraints.namespace === "file")!
  await onFile.callback({ path: "C:\\app\\pages\\x.md", namespace: "file", loader: "js" } as OnLoadArgs)
  await loadWith(client, "C:/app/virtual/a.md", "vite")
  const [md] = transforms(hamur)
  await md!.transform("x", ctx("C:\\app\\pages\\x.md", "file"))
  await md!.transform("x", ctx("vite:C:/app/virtual/a.md", "file"))
  await md!.transform("x", ctx("hamur:C:\\app\\pages\\y.md", "file"))
  expect(seen).toEqual([
    "resolve C:/app/pages/index.ts",
    "resolve /app/app/pages/index.ts",
    "load C:/app/pages/x.md",
    "load \0C:/app/virtual/a.md",
    "transform C:/app/pages/x.md",
    "transform \0C:/app/virtual/a.md",
    "transform \0hamur:C:/app/pages/y.md",
  ])
})

test("apply keeps a plugin to serve or build, and a function gets the read-only view and { command, mode }", async () => {
  const env: unknown[] = []
  const { hamur } = await context([
    { name: "serve-only", apply: "serve", transform: () => null },
    { name: "build-only", apply: "build", transform: () => null },
    {
      name: "fn",
      apply(config, given) {
        env.push([(config as { root: string }).root, Object.isFrozen(config), given])
        return false
      },
      transform: () => null,
    },
  ])
  expect(transforms(hamur).map(({ name }) => name)).toEqual(["vite:build-only"])
  expect(env).toEqual([[hamur.options.rootDir, true, { command: "build", mode: "production" }]])
})

test("config() returning define applies it, the app's keys win, resolve.alias and any other key are warned, and configResolved sees the result frozen", async () => {
  let resolved: Record<string, any> | undefined
  let hamur: Awaited<ReturnType<typeof createContext>> | undefined
  const logged = await warnings(async () => {
    ;({ hamur } = await context({
      name: "cfg",
      config: () => ({
        define: { __A__: JSON.stringify("a"), __N__: 1 },
        resolve: { alias: { "@lib": "./lib", "~": "/elsewhere" }, dedupe: ["vue"] },
        optimizeDeps: { include: [] },
      }),
      configResolved(config: Record<string, any>) {
        resolved = config
      },
    }))
  })
  expect(hamur!.options.build.define).toMatchObject({ __A__: `"a"`, __N__: "1" })
  expect("alias" in hamur!.options).toBe(false)
  expect(logged.filter((line) => line.includes('vite plugin "cfg"'))).toEqual([
    expect.stringContaining(
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W6604",
            message: 'vite plugin "cfg": config() returned resolve.alias, which Hamur does not read',
          },
          {},
        ),
    ),
    expect.stringContaining(
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W6604",
            message: 'vite plugin "cfg": config() returned resolve.dedupe, which Hamur does not read',
          },
          {},
        ),
    ),
    expect.stringContaining(
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W6604",
            message: 'vite plugin "cfg": config() returned optimizeDeps, which Hamur does not read',
          },
          {},
        ),
    ),
  ])
  expect(resolved).toMatchObject({
    root: hamur!.options.rootDir,
    base: "/",
    mode: "production",
    command: "build",
    isProduction: true,
    build: { outDir: hamur!.options.outputDir, assetsDir: "_hamur" },
    define: { __A__: `"a"` },
    plugins: [],
  })
  expect(Object.isFrozen(resolved)).toBe(true)
  expect(Object.isFrozen(resolved!.build)).toBe(true)
})

test("an unsupported hook logs once per plugin and hook, and a resolveId without a filter logs the reload warning once in hamur dev", async () => {
  const plugin = {
    name: "unocss:global",
    transformIndexHtml: () => "",
    generateBundle() {},
    configureServer() {},
    resolveId: () => null,
  }
  const build = await warnings(() => context([plugin, { name: "quiet", transform: () => null }]))
  expect(build.filter((line) => line.includes("vite plugin"))).toEqual([
    expect.stringContaining(
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W6605",
            message: 'vite plugin "unocss:global": configureServer is not run by @hamur/vite-compat',
          },
          {},
        ),
    ),
    expect.stringContaining(
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W6605",
            message: 'vite plugin "unocss:global": transformIndexHtml is not run by @hamur/vite-compat',
          },
          {},
        ),
    ),
    expect.stringContaining(
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W6605",
            message: 'vite plugin "unocss:global": generateBundle is not run by @hamur/vite-compat',
          },
          {},
        ),
    ),
  ])
})

test("buildStart, buildEnd and closeBundle run on build:before, build:done and close", async () => {
  const calls: string[] = []
  const { hamur } = await context({
    name: "life",
    buildStart: () => void calls.push("buildStart"),
    buildEnd: { order: "post", handler: () => void calls.push("buildEnd") },
    closeBundle: () => void calls.push("closeBundle"),
  })
  expect(calls).toEqual([])
  await hamur.hooks.callHook("build:before")
  await hamur.hooks.callHook("build:done", {} as never)
  await hamur.hooks.callHook("close")
  expect(calls).toEqual(["buildStart", "buildEnd", "closeBundle"])
})

test("this.emitFile asks the kit for an asset, from a build hook at once and from a transform at prerender:done; getFileName is its path below app.baseURL", async () => {
  const names: string[] = []
  const { hamur } = await context({
    name: "emit",
    buildStart(this: any) {
      names.push(this.getFileName(this.emitFile({ type: "asset", name: "a.txt", source: "from buildStart" })))
      names.push(this.getFileName(this.emitFile({ type: "asset", fileName: "fixed/b.txt", source: "fixed" })))
    },
    transform(this: any) {
      names.push(
        this.getFileName(
          this.emitFile({ type: "asset", name: "dir/c.txt", source: new TextEncoder().encode("from transform") }),
        ),
      )
      return null
    },
  })
  await hamur.hooks.callHook("build:before")
  await transforms(hamur)[0]!.transform("x", ctx("/app/app/pages/index.ts", "js"))
  const hash = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 8)
  expect(names).toEqual([
    `_hamur/a-${hash("from buildStart")}.txt`,
    "fixed/b.txt",
    `_hamur/c-${hash("from transform")}.txt`,
  ])
  const before = [...(await publicSources(hamur)).keys()]
  expect(before).toEqual(expect.arrayContaining([`/_hamur/a-${hash("from buildStart")}.txt`, "/fixed/b.txt"]))
  expect(before).not.toContain(`/_hamur/c-${hash("from transform")}.txt`)
  await hamur.hooks.callHook("prerender:done", [], {
    checkOnly: false,
    checkNext: false,
    failed: [],
    exists: async () => false,
    linksReported: false,
  })
  expect([...(await publicSources(hamur)).keys()]).toContain(`/_hamur/c-${hash("from transform")}.txt`)
})

test("this.resolve resolves from the importer's directory and through package.json imports, and the context functions Hamur lacks throw", async () => {
  const results: unknown[] = []
  const { hamur } = await context(
    {
      name: "ctx",
      async transform(this: any, _code: string, id: string) {
        results.push(await this.resolve("./util.ts", id))
        results.push(await this.resolve("#app/util.ts"))
        results.push(await this.resolve("./missing.ts", id))
        for (const call of [
          () => this.parse("x"),
          () => this.getModuleInfo("x"),
          () => this.load({ id: "x" }),
          () => this.emitFile({ type: "chunk", id: "x" }),
        ]) {
          try {
            call()
          } catch (error) {
            results.push((error as Error).message)
          }
        }
        this.error("broken")
      },
    },
    {
      files: {
        "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } }),
        "app/util.ts": "export const a = 1;\n",
        "app/pages/util.ts": "export const b = 1;\n",
      },
    },
  )
  const page = join(hamur.options.rootDir, "app/pages/index.ts")
  await expect(Promise.resolve(transforms(hamur)[0]!.transform("x", ctx(page, "js")))).rejects.toThrow(
    'vite plugin "ctx": broken',
  )
  expect(results).toEqual([
    { id: slashPath(join(hamur.options.rootDir, "app/pages/util.ts")), external: false },
    { id: slashPath(join(hamur.options.rootDir, "app/util.ts")), external: false },
    null,
    diagnostic(
      { code: "HAMUR_E6601", message: 'vite plugin "ctx": this.parse is not available in @hamur/vite-compat' },
      {},
    ),
    diagnostic(
      { code: "HAMUR_E6601", message: 'vite plugin "ctx": this.getModuleInfo is not available in @hamur/vite-compat' },
      {},
    ),
    diagnostic(
      { code: "HAMUR_E6601", message: 'vite plugin "ctx": this.load is not available in @hamur/vite-compat' },
      {},
    ),
    diagnostic(
      {
        code: "HAMUR_E6601",
        message: 'vite plugin "ctx": this.emitFile({{ type: "chunk" }}) is not available in @hamur/vite-compat',
      },
      {},
    ),
  ])
})

async function settled(read: () => number, ms = 3000): Promise<number> {
  const end = Date.now() + ms
  let last = read()
  while (Date.now() < end) {
    await Bun.sleep(300)
    const now = read()
    if (now === last && now > 0) return now
    last = now
  }
  return last
}

test("in hamur dev, a file a transform watches changes that module's transform version, so the chain cache runs it again", async () => {
  const { hamur } = await context(
    {
      name: "side",
      transform(this: any, code: string) {
        this.addWatchFile("side.txt")
        return code
      },
    },
    { dev: true, files: { "side.txt": "one", "app/pages/other.ts": "export default 2;\n" } },
  )
  const [step] = transforms(hamur)
  const page = join(hamur.options.rootDir, "app/pages/index.ts")
  const other = join(hamur.options.rootDir, "app/pages/other.ts")
  await step!.transform("export default 1;", ctx(page, "js"))
  expect(step!.version!(page)).toBe(0)
  await Bun.sleep(100)
  await Bun.write(join(hamur.options.rootDir, "side.txt"), "two")
  expect(await settled(() => Number(step!.version!(page)))).toBeGreaterThan(0)
  expect(step!.version!(other)).toBe(0)
  await hamur.hooks.callHook("close")
})

test("in hamur dev, two modules that watch each other's files do not touch each other in a loop, nor does one watching itself", async () => {
  const { hamur } = await context(
    {
      name: "mutual",
      transform(this: any, _code: string, id: string) {
        const pairs: Record<string, string> = { "a.ts": "b.ts", "b.ts": "a.ts", "self.ts": "self.ts" }
        const watched = pairs[basename(id)]!
        this.addWatchFile(join(dirname(id), watched))
        return null
      },
    },
    {
      dev: true,
      files: {
        "app/a.ts": "export default 1;\n",
        "app/b.ts": "export default 2;\n",
        "app/self.ts": "export default 3;\n",
      },
    },
  )
  const [step] = transforms(hamur)
  const file = (name: string) => join(hamur.options.rootDir, "app", name)
  for (const name of ["a.ts", "b.ts", "self.ts"]) await step!.transform("x", ctx(file(name), "js"))
  await Bun.sleep(100)
  await Bun.write(file("b.ts"), "export default 22;\n")
  await Bun.write(file("self.ts"), "export default 33;\n")
  const a = await settled(() => Number(step!.version!(file("a.ts"))))
  const self = await settled(() => Number(step!.version!(file("self.ts"))))
  expect(a).toBeGreaterThan(0)
  expect(self).toBeGreaterThan(0)
  await Bun.sleep(600)
  expect(step!.version!(file("a.ts"))).toBe(a)
  expect(step!.version!(file("self.ts"))).toBe(self)
  expect(step!.version!(file("b.ts"))).toBe(0)
  await hamur.hooks.callHook("close")
})

test("a hook that throws a string, { message } or an esbuild-style { errors } fails with an Error naming the plugin and the id", async () => {
  const { hamur } = await context([
    {
      name: "str",
      load: () => {
        throw "boom"
      },
    },
    {
      name: "obj",
      transform: () => {
        throw { message: "bad object" }
      },
    },
    {
      name: "esb",
      transform: () => {
        throw { errors: [{ text: "no esbuild" }] }
      },
    },
  ])
  const client = capture(bunPlugin(hamur, "str"))
  await expect(loadWith(client, "virtual-x", "vite")).rejects.toThrow('vite plugin "str": boom (\0virtual-x)')
  const [obj, esb] = transforms(hamur)
  await expect(Promise.resolve(obj!.transform("x", ctx("/app/a.js", "js")))).rejects.toThrow(
    'vite plugin "obj": bad object (/app/a.js)',
  )
  await expect(Promise.resolve(esb!.transform("x", ctx("/app/a.js", "js")))).rejects.toThrow(
    'vite plugin "esb": no esbuild (/app/a.js)',
  )
})

test("a vite-namespace module's imports resolve from the importer's folder and the app root, for object-form hooks with filters too", async () => {
  const { app, hamur } = await context(
    {
      name: "objects",
      resolveId: { filter: { id: /^virtual:/ }, handler: (source: string) => (source === "virtual:a" ? "\0a" : null) },
      load: { filter: { id: /^\0a$/ }, handler: () => "import dep from '../dep.ts'; export default dep;" },
    },
    { files: { "app/dep.ts": "export default 1;" } },
  )
  const client = capture(bunPlugin(hamur, "objects"))
  const importer = join(app.root, "app/pages/index.ts")
  expect(await resolveWith(client, "virtual:a", importer)).toEqual({ path: "a", namespace: "vite" })
  expect(await resolveWith(client, "../dep.ts", "a", "vite")).toEqual({ path: join(app.root, "app/dep.ts") })
  expect(await resolveWith(client, "../dep.ts", join(app.root, "app/pages/other.ts"))).toBeUndefined()
})

test("in hamur dev the client leaves a vite-namespace module's packages to Bun, the server does not, and hot updates stay on", async () => {
  const { app, hamur } = await context(
    {
      name: "x",
      resolveId: (source: string) => (source === "virtual:a" ? "\0a" : null),
      load: () => null,
    },
    { dev: true, files: { "app/dep.ts": "export default 1;" } },
  )
  const importer = join(app.root, "app/pages/index.ts")
  const client = capture(bunPlugin(hamur, "x"))
  const server = capture(bunPlugin(hamur, "x"), { target: "bun", define: { "import.meta.server": "true" } })
  for (const side of [client, server]) {
    expect(await resolveWith(side, "virtual:a", importer)).toEqual({ path: "a", namespace: "vite" })
    expect(await resolveWith(side, "../dep.ts", "a", "vite")).toEqual({ path: join(app.root, "app/dep.ts") })
  }
  const packages = (side: Captured) =>
    side.resolves.filter(({ constraints }) => constraints.namespace === "vite" && constraints.filter.test("react"))
      .length
  expect([packages(client), packages(server)]).toEqual([0, 1])
  expect(hamur.options.devServer.hmr).toBe(true)
})

test("a relative import of a vite-namespace module made from a file resolves beside that file, not beside the page that imports it", async () => {
  for (const dev of [true, false]) {
    const { app, hamur } = await context(
      {
        name: "files",
        resolveId: (source: string) => (source.startsWith("card:") ? `${source.slice(5)}?card` : null),
        load: () => null,
      },
      { dev, files: { "app/parts/dep.ts": "export default 1;", "app/pages/dep.ts": "export default 2;" } },
    )
    const client = capture(bunPlugin(hamur, "files"))
    const card = join(app.root, "app/parts/card.txt")
    const made = await resolveWith(client, `card:${card}`, join(app.root, "app/pages/index.ts"))
    expect(made).toEqual({ path: `${card.replaceAll("\\", "/")}?card`, namespace: "vite" })
    expect(await resolveWith(client, "./dep.ts", made!.path, "vite")).toEqual({
      path: join(app.root, "app/parts/dep.ts"),
    })
  }
})

test("a fromVite module leaves the imports of another one's modules to it", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/dep.ts": "export default 1;",
    "dep.ts": "export default 2;",
  })
  apps.push(app)
  const made = (name: string) =>
    fromVite({
      name,
      resolveId: (source: string) => (source === `virtual:${name}` ? `\0${name}` : null),
      load: () => null,
    })
  const hamur = await createContext({ rootDir: app.root, dev: true, overrides: { use: [made("one"), made("two")] } })
  const [one, two] = ["one", "two"].map((name) => capture(bunPlugin(hamur, name)))
  expect(await resolveWith(two!, "virtual:two", join(app.root, "app/pages/index.ts"))).toEqual({
    path: "two",
    namespace: "vite",
  })
  expect(await resolveWith(one!, "./dep.ts", "two", "vite")).toBeUndefined()
  expect(await resolveWith(two!, "./dep.ts", "two", "vite")).toEqual({ path: join(app.root, "app/pages/dep.ts") })
})

test("an onResolve that would match every import skips react-refresh, which Bun's dev bundler injects and resolves itself", async () => {
  const { hamur } = await context({ name: "all", resolveId: () => null, load: () => null })
  const client = capture(bunPlugin(hamur, "all"))
  const filters = client.resolves.map(({ constraints }) => constraints.filter)
  expect(filters.some((filter) => filter.test("react-refresh/runtime/index.js"))).toBe(false)
  expect(filters.filter((filter) => filter.test("react"))).toHaveLength(2)
})
