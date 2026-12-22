import { isUiFolder } from "../../scripts/lib/source.ts"
import { publishedModules } from "../../scripts/published.ts"
import { cp, mkdir, mkdtemp, readdir, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, sep } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext, type HamurContext } from "../../packages/hamur/src/build/context.ts"
import { staticPreviewHandler } from "../../packages/hamur/src/cli/commands/preview.ts"
import type { HamurConfig } from "../../packages/hamur/src/config/types.ts"
import { configSource, moduleFile } from "../../packages/hamur/src/config/use.ts"
import { getPreset } from "../../packages/hamur/src/presets/index.ts"
import { stopProcess, track, trackDirectory } from "./processes.ts"
import { link, linkOnce } from "./links.ts"
import { removeDirectory } from "./remove.ts"
import { freePort, startOnFreePort } from "./ports.ts"
import { invokeLambda } from "./lambda.ts"
import { serveWorkerd } from "./workerd.ts"
import { ADAPTER_CONTRACT } from "../../packages/hamur/src/adapter/types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

const ADAPTER_FILES: Record<string, string> = {
  "adapter.js": `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: [] };`,
  "client.js": `export const hydrate = () => {}; export const mount = () => {}; export const update = () => {};`,
  "server.js": `export async function render(ctx) {
  return { body: ctx.tree.components.map((c) => (typeof c.component === "function" ? c.component({ ...ctx.route.params, ...c.props }) : String(c.component))).join("") };
}`,
}

export interface FakeApp {
  root: string
  write(file: string, content: string): Promise<void>
  cleanup(): Promise<void>
}

const ROUTE_KEY = /^(?:([A-Z]+) )?(\/\S*)$/
const STEP_KEY = /^(plugin|middleware) (\S+)$/
const defined = (source: string, name: string) =>
  new RegExp(`import[^;]*\\b${name}\\b`).test(source) ? "" : `import { ${name} } from "hamur/server";\n`
const CALL = "(__handler.handler ?? __handler)(event)"
const SERVER_OPEN = "export default defineServer({"

/**
 * Writes an app's server through its door. Besides plain paths, a key is `/path` or `METHOD /path` for a route, `plugin <name>` for a
 * plugin, `middleware <name>` for a request step; the value is a module whose default export is a function of the event. A door that
 * already has `export default defineServer({ … })` gets the plugins and steps added to its lists.
 */
export function doorFiles(files: Record<string, string>): Record<string, string> {
  const written: Record<string, string> = {}
  const exported: string[] = []
  const plugins: string[] = []
  const middleware: string[] = []
  for (const [key, source] of Object.entries(files)) {
    const route = key.match(ROUTE_KEY)
    const step = key.match(STEP_KEY)
    if (!route && !step) {
      written[key] = source
      continue
    }
    const name = `${route ? "route" : step![1]}_${(step ? step[2]! : key).replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "")}`
    const file = `server/handlers/${name}.ts`
    if (step?.[1] === "plugin") {
      written[file] = source
      plugins.push(name)
    } else {
      const body = source.replace("export default ", "const __handler = ")
      if (route) {
        written[file] =
          `${body}\n;export const ${name} = defineHandler({ route: ${JSON.stringify(route[2])}, method: ${JSON.stringify(route[1] ?? "*")}, raw: true, handler: (_, { event }) => ${CALL} });\n${defined(source, "defineHandler")}`
        exported.push(`export { ${name} } from "./handlers/${name}.ts";`)
      } else {
        written[file] =
          `${body}\n;export const ${name} = defineMiddleware(async ({ event, next }) => {\n  const value = await ${CALL};\n  return value === undefined ? next() : value;\n});\n${defined(source, "defineMiddleware")}`
        middleware.push(name)
      }
    }
  }
  if (!exported.length && !plugins.length && !middleware.length) return written
  const lines = [
    ...plugins.map((name) => `import ${name} from "./handlers/${name}.ts";`),
    ...middleware.map((name) => `import { ${name} } from "./handlers/${name}.ts";`),
    ...exported,
  ]
  let door = written["server/index.ts"] ?? ""
  if (plugins.length || middleware.length) {
    if (door.includes(SERVER_OPEN)) {
      for (const [key, names] of [
        ["plugins", plugins],
        ["middleware", middleware],
      ] as const) {
        if (names.length)
          door = door.includes(`${key}: [`)
            ? door.replace(`${key}: [`, `${key}: [${names.join(", ")}, `)
            : door.replace(SERVER_OPEN, `${SERVER_OPEN} ${key}: [${names.join(", ")}],`)
      }
    } else {
      lines.unshift(`import { defineServer } from "hamur/server";`)
      lines.push(`${SERVER_OPEN} plugins: [${plugins}], middleware: [${middleware}] });`)
    }
  }
  written["server/index.ts"] = `${door}${lines.join("\n")}\n`
  return written
}

/** Writes `files` into `root` through `doorFiles`, adding to the door already there. */
export async function writeDoorFiles(root: string, files: Record<string, string>): Promise<void> {
  const door = await readFile(join(root, "server/index.ts"), "utf8").catch(() => undefined)
  for (const [file, content] of Object.entries(
    doorFiles({ ...(door === undefined ? {} : { "server/index.ts": door }), ...files }),
  )) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
}

/** Creates a temp app whose framework is a fake adapter: pages are `.ts` files, `render` returns a string. */
export async function createApp(
  given: Record<string, string>,
  config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
): Promise<FakeApp> {
  const files = doorFiles(given)
  const root = trackDirectory(await mkdtemp(join(tmpdir(), "hamur-app-")))
  const write = async (file: string, content: string) => {
    const path = join(root, file)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, content)
  }
  await write("package.json", JSON.stringify({ name: "fixture", type: "module" }))
  await write("hamur.config.ts", config)
  await write(
    "node_modules/@hamur/adapter-fake/package.json",
    JSON.stringify({
      name: "@hamur/adapter-fake",
      version: "1.0.0",
      type: "module",
      exports: { "./adapter": "./adapter.js", "./client": "./client.js", "./server": "./server.js" },
    }),
  )
  for (const [file, content] of Object.entries(ADAPTER_FILES))
    await write(`node_modules/@hamur/adapter-fake/${file}`, content)
  await link(join(import.meta.dir, "../../packages/hamur"), join(root, "node_modules/hamur"))
  for (const [file, content] of Object.entries(files)) await write(file, content)
  return { root, write, cleanup: () => removeDirectory(root) }
}

/** Files below `dir` (relative, `/`-separated) with a dot-segment outside `.well-known/`: what is kept out of every public output. */
export async function publicDotfiles(dir: string): Promise<string[]> {
  const files = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  return files
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(dir.length + 1)
        .split(sep)
        .join("/"),
    )
    .filter((path) => !path.startsWith(".well-known/") && path.split("/").some((segment) => segment.startsWith(".")))
    .sort()
}

const REPO = join(import.meta.dir, "../..")
const FIXTURES = join(REPO, "tests/fixtures")

export interface FixtureOptions {
  preset?: string
  framework?: string
  /** Runs `.output/server/index.mjs` with this runtime on a free port and fetches over HTTP instead of in process; `workerd` needs `preset: "cloudflare"` and `workerd` on `PATH`. */
  serve?: "bun" | "node" | "workerd"
  /** Config merged over the fixture's `hamur.config.ts`, like `createContext` overrides. */
  config?: HamurConfig
  /** Builds a preset whose platform waits for the Node Hamur needs. */
  buildRefused?: boolean
  /** Runs on the temp copy before the build. */
  prepare?: (root: string) => void | Promise<void>
}

export interface Fixture {
  root: string
  fetch(path: string, init?: RequestInit): Promise<Response>
  html(path: string): Promise<string>
  json<T = unknown>(path: string): Promise<T>
  close(): Promise<void>
}

/** Links Hamur and every package of `packages/` into `root` as they are published (`scripts/published.ts`), with each adapter's dependencies. */
export async function linkPackages(root: string): Promise<void> {
  const modules = join(root, "node_modules")
  const published = await publishedModules()
  await mkdir(join(modules, "@hamur"), { recursive: true })
  await linkOnce(join(published, "hamur"), join(modules, "hamur"))
  for (const dir of await readdir(join(REPO, "packages"))) {
    if (dir === "hamur" || isUiFolder(join(REPO, "packages", dir))) continue
    await linkOnce(join(published, "@hamur", dir), join(modules, "@hamur", dir))
    if (!dir.startsWith("adapter-")) continue
    const adapter = join(REPO, "packages", dir)
    for (const entry of await readdir(join(adapter, "node_modules")).catch(() => [] as string[])) {
      // `typescript` is a peer of adapter-angular but tooling here: only an angular app gets it, below.
      if (entry === "@hamur" || entry === "hamur" || entry === "typescript" || entry.startsWith(".")) continue
      if (entry.startsWith("@")) {
        await mkdir(join(modules, entry), { recursive: true })
        for (const name of await readdir(join(adapter, "node_modules", entry)))
          await linkOnce(join(adapter, "node_modules", entry, name), join(modules, entry, name))
        continue
      }
      await linkOnce(join(adapter, "node_modules", entry), join(modules, entry))
    }
  }
  const config = await readFile(join(root, "hamur.config.ts"), "utf8").catch(() => "")
  if (/\bframework:\s*["']angular["']|\bislandLibraries:[^\]]*["']angular["']/.test(config))
    await linkOnce(join(REPO, "packages/adapter-angular/node_modules/typescript"), join(modules, "typescript"))
}

export interface ServedOutput {
  origin: string
  /** What the process wrote to stdout and stderr so far. */
  output(): string
  /** Sends a signal to the process. */
  kill(signal: NodeJS.Signals): void
  /** Resolves with the exit code. */
  exited: Promise<number>
  stop(): Promise<void>
}

export { freePort }

/** Starts `<runtime> .output/server/index.mjs` in `root` with `PORT` and `HOST` and waits until it answers; the run's end kills it if the test did not stop it. */
export function serveOutput(
  root: string,
  runtime: "bun" | "node",
  env: Record<string, string> = {},
  cwd = root,
): Promise<ServedOutput> {
  return startOnFreePort((port) => serveOutputOn(port, root, runtime, env, cwd))
}

async function serveOutputOn(
  port: number,
  root: string,
  runtime: "bun" | "node",
  env: Record<string, string>,
  cwd: string,
): Promise<ServedOutput> {
  const child = track(
    Bun.spawn([runtime, join(root, ".output/server/index.mjs")], {
      cwd,
      env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", ...env },
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  let text = ""
  const decoder = new TextDecoder()
  const drained = Promise.all(
    [child.stdout, child.stderr].map(async (stream) => {
      for await (const chunk of stream) text += decoder.decode(chunk)
    }),
  )
  const origin = `http://127.0.0.1:${port}`
  const stop = () => stopProcess(child)
  const deadline = performance.now() + 30_000
  while (performance.now() < deadline) {
    if (child.exitCode !== null) {
      // On macOS the exit code can land before the pipes are read to their end.
      await drained
      throw new Error(`${runtime} .output/server/index.mjs exited with ${child.exitCode}:\n${text}`)
    }
    const up = await fetch(origin, { method: "HEAD" }).then(
      () => true,
      () => false,
    )
    if (up) return { origin, output: () => text, kill: (signal) => child.kill(signal), exited: child.exited, stop }
    await Bun.sleep(25)
  }
  await stop()
  throw new Error(`${runtime} .output/server/index.mjs did not answer on ${origin}:\n${text}`)
}

/** Copies `tests/fixtures/<name>` to a temp dir with the packages it needs. */
export async function copyFixture(name: string): Promise<string> {
  const root = trackDirectory(await mkdtemp(join(tmpdir(), `hamur-fixture-${name}-`)))
  try {
    await cp(join(FIXTURES, name), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    return root
  } catch (error) {
    await removeDirectory(root)
    throw error
  }
}

/** The overrides as text: a module or a layer by its file and the source of every function of its definition, objects with sorted keys. */
function buildKey(overrides: HamurConfig): string {
  const seen = new Map<object, number>()
  return JSON.stringify(overrides, (_key, value: unknown) => {
    if (typeof value === "bigint") return `${value}n`
    if (typeof value !== "object" && typeof value !== "function") return value
    if (value === null) return value
    if (seen.has(value)) return `[seen ${seen.get(value)}]`
    seen.set(value, seen.size)
    if (Array.isArray(value)) return value
    const fields = Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, Reflect.get(value, key)]),
    )
    if (typeof value !== "function") return fields
    const source = configSource(value)
    return {
      file: moduleFile(value),
      ...(source === undefined ? { source: String(value) } : { config: source }),
      fields,
    }
  })
}

const overridesOf = (options: FixtureOptions): HamurConfig => ({
  ...(options.preset ? { preset: options.preset } : {}),
  ...(options.framework ? { framework: options.framework } : {}),
  ...options.config,
})

/** Serves the build in `<root>/.output`: in process, or with `serve`; a preset that builds files only (`static`) is served from `.output/public/` like `hamur preview` does. */
async function openOutput(
  root: string,
  { preset, app }: HamurContext["options"],
  serve: FixtureOptions["serve"],
): Promise<Omit<Fixture, "root">> {
  const served = serve === "workerd" ? await serveWorkerd(root) : serve ? await serveOutput(root, serve) : undefined
  const files = getPreset(preset).prerender
    ? staticPreviewHandler(
        join(root, ".output/public"),
        app.baseURL,
        `${app.buildAssetsDir.replace(/^\/+|\/+$/g, "")}/`,
      )
    : undefined
  const mod = served || files ? undefined : await import(join(root, ".output/server/index.mjs"))
  const fetch = (path: string, init?: RequestInit) => {
    const request = () => new Request(new URL(path, "http://localhost"), init)
    return (
      served
        ? globalThis.fetch(new URL(path, served.origin), init)
        : files
          ? files(request())
          : mod.handler
            ? invokeLambda(mod.handler, request())
            : mod.default.fetch(request())
    ) as Promise<Response>
  }
  return {
    fetch,
    html: async (path) => (await fetch(path, { headers: { accept: "text/html" } })).text(),
    json: async (path) => (await fetch(path)).json(),
    close: async () => served?.stop(),
  }
}

/** Copies `tests/fixtures/<name>` to a temp dir, builds it there and serves it. */
export async function buildFixture(name: string, options: FixtureOptions = {}): Promise<Fixture> {
  const root = await copyFixture(name)
  try {
    await options.prepare?.(root)
    const hamur = await createContext({ rootDir: root, overrides: overridesOf(options) })
    await build(hamur, { buildRefused: options.buildRefused })
    const opened = await openOutput(root, hamur.options, options.serve)
    return {
      root,
      ...opened,
      close: async () => {
        await opened.close()
        await removeDirectory(root)
      },
    }
  } catch (error) {
    await removeDirectory(root)
    throw error
  }
}

export interface WorkspaceFixture extends Fixture {
  /** The modules with code in the client bundle, as `Bun.build` names them. */
  clientModules: string[]
}

export interface FixtureWorkspace {
  /** Builds the fixture with `options`, or takes the build an earlier call made with the same ones, and serves it; `root` is the folder that holds its `.output`. */
  open(options?: Omit<FixtureOptions, "prepare">): Promise<WorkspaceFixture>
  close(): Promise<void>
}

interface WorkspaceBuild {
  root: string
  options: HamurContext["options"]
  clientModules: string[]
}

/** One copy of `tests/fixtures/<name>` for a test file that needs several builds of it: the compilers' caches hold from one build to the next. */
export function fixtureWorkspace(name: string): FixtureWorkspace {
  const copy = copyFixture(name)
  const builds = new Map<string, Promise<WorkspaceBuild>>()
  const make = async (overrides: HamurConfig, index: number): Promise<WorkspaceBuild> => {
    const rootDir = await copy
    const root = join(rootDir, ".builds", String(index))
    const clientModules: string[] = []
    const hamur = await createContext({ rootDir, overrides: { ...overrides, outputDir: join(root, ".output") } })
    hamur.hooks.hook("build:manifest", (_manifest, { metafile }) => {
      for (const { inputs } of Object.values(metafile.outputs))
        for (const [path, { bytesInOutput }] of Object.entries(inputs)) if (bytesInOutput > 0) clientModules.push(path)
    })
    await build(hamur)
    return { root, options: hamur.options, clientModules }
  }
  return {
    async open({ serve, ...options } = {}) {
      const overrides = overridesOf(options)
      const key = buildKey(overrides)
      let made = builds.get(key)
      if (!made) builds.set(key, (made = make(overrides, builds.size)))
      const { root, options: resolved, clientModules } = await made
      return { root, clientModules, ...(await openOutput(root, resolved, serve)) }
    },
    close: async () => removeDirectory(await copy),
  }
}
