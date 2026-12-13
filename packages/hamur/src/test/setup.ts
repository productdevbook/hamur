import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { TEST_BUILD_ENV } from "./build-env.ts"
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { readFile, rm } from "node:fs/promises"
import { basename, join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import type { HamurConfig } from "../config/types.ts"
import { closeBrowsers } from "./browser/page.ts"
import {
  activeApp,
  clearActiveApp,
  createTestApp,
  setActiveApp,
  type Served,
  type TestApp,
  type TestServer,
} from "./app.ts"
import { applyTestDotenv } from "./dotenv.ts"
import { dropFileMounts } from "./mounts.ts"
import { pickPort } from "./ports.ts"
import { onInterrupt, startProcess, type TestProcess } from "./processes.ts"

export interface SetupOptions {
  rootDir?: string
  preset?: string
  server?: "in-process" | "bun" | "node"
  dev?: boolean
  browser?: boolean
  port?: number
  env?: Record<string, string>
  overrides?: HamurConfig
  mode?: string
  dotenv?: boolean | string
  storage?: "app" | "memory"
  runner?: "bun" | "vitest"
  setupTimeout?: number
}

export interface ResolvedSetup {
  rootDir: string
  preset?: string
  server: TestServer
  runner: "bun" | "vitest"
  browser: boolean
  port?: number
  env: Record<string, string>
  overrides: HamurConfig
  mode?: string
  dotenv: boolean | string
  storage: "app" | "memory"
  setupTimeout: number
}

/** A started test app and what its teardown checks: the temp dir and the child processes. */
export interface StartedTestApp {
  tempDir: string
  served: Served
  children: TestProcess[]
  close(): Promise<void>
}

type Hook = (fn: () => unknown, timeout?: number) => void

const SERVERS = ["in-process", "bun", "node"]
const CHILD = fileURLToPath(new URL("./child.ts", import.meta.url))
const SERVE = fileURLToPath(new URL("./serve.mjs", import.meta.url))
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/
const POLL_MS = 25
const HEAD_TIMEOUT_MS = 2_000
/** Room past `setupTimeout` for the teardown of a start that did not answer. */
const HOOK_MARGIN_MS = 10_000

// Imported only on Bun and never under Vitest, so `hamur/test` loads on Node.
const bunTest =
  typeof Bun !== "undefined" && !process.env.VITEST ? await import("bun:test").catch(() => undefined) : undefined

const shown = (value: unknown) => (typeof value === "string" ? JSON.stringify(value) : String(value))

/** The first value of `value` that `JSON.stringify` would drop or change, named by its path. */
export function nonJson(value: unknown, path: string): string | undefined {
  if (value === null || value === undefined || typeof value === "string" || typeof value === "boolean") return undefined
  if (typeof value === "number") return Number.isFinite(value) ? undefined : `${path} is ${value}`
  if (typeof value === "function") return `${path} is a function`
  if (typeof value !== "object") return `${path} is a ${typeof value}`
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      const found = nonJson(item, `${path}[${index}]`)
      if (found) return found
    }
    return undefined
  }
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null)
    return `${path} is a ${prototype?.constructor?.name ?? "object"}`
  for (const [key, item] of Object.entries(value)) {
    const found = nonJson(item, IDENTIFIER.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`)
    if (found) return found
  }
  return undefined
}

/** Checks the options of `setup` and fills the defaults; every problem throws before any build. */
export function resolveSetup(options: SetupOptions = {}): ResolvedSetup {
  const runner = options.runner ?? (process.env.VITEST ? "vitest" : "bun")
  if (options.dev && options.server !== undefined)
    throw new DiagnosticError(
      "HAMUR_E1337",
      diagnostic("HAMUR_E1337", {
        option: "dev: true",
        problem: "runs hamur dev in a child process; leave server unset",
      }),
    )
  if (options.server !== undefined && !SERVERS.includes(options.server))
    throw new DiagnosticError(
      "HAMUR_E1337",
      diagnostic("HAMUR_E1337", {
        option: "server",
        problem: `must be "in-process", "bun" or "node" (got ${shown(options.server)})`,
      }),
    )
  if (runner === "vitest" && options.server === "in-process")
    throw new DiagnosticError(
      "HAMUR_E1330",
      diagnostic("HAMUR_E1330", { subject: 'hamur/test: server "in-process"', advice: '; use "node" or "bun"' }),
    )
  const overrides = options.overrides ?? {}
  for (const key of ["buildDir", "outputDir"] as const) {
    if (overrides[key] !== undefined)
      throw new DiagnosticError(
        "HAMUR_E1337",
        diagnostic("HAMUR_E1337", { option: "setup", problem: `builds into a temp dir; remove overrides.${key}` }),
      )
  }
  const dotenv = options.dotenv ?? true
  if (typeof dotenv !== "boolean" && typeof dotenv !== "string")
    throw new DiagnosticError(
      "HAMUR_E1337",
      diagnostic("HAMUR_E1337", {
        option: "dotenv",
        problem: `must be true, false or a file path (got ${shown(dotenv)})`,
      }),
    )
  if (options.storage !== undefined && options.storage !== "app" && options.storage !== "memory")
    throw new DiagnosticError(
      "HAMUR_E1337",
      diagnostic("HAMUR_E1337", {
        option: "storage",
        problem: `must be "app" or "memory" (got ${shown(options.storage)})`,
      }),
    )
  const server: TestServer = options.dev ? "dev" : (options.server ?? (runner === "vitest" ? "bun" : "in-process"))
  if (server === "dev" || runner === "vitest") {
    const problem = nonJson({ ...overrides, modules: undefined }, "overrides")
    if (problem)
      throw new DiagnosticError(
        "HAMUR_E1337",
        diagnostic("HAMUR_E1337", {
          option: "overrides",
          problem: `must be JSON for a build in another process; ${problem}`,
        }),
      )
  }
  return {
    rootDir: resolve(options.rootDir ?? process.cwd()),
    preset: options.preset ?? overrides.preset ?? (server === "dev" ? undefined : "bun"),
    server,
    runner,
    browser: options.browser ?? false,
    port: options.port,
    env: { ...options.env, [TEST_BUILD_ENV]: "1" },
    overrides,
    mode: options.mode,
    dotenv,
    storage: options.storage ?? "app",
    setupTimeout: options.setupTimeout ?? 120_000,
  }
}

export function hooksOf(runner: "bun" | "vitest"): { beforeAll: Hook; afterAll: Hook } {
  if (runner === "bun" && bunTest) return bunTest as unknown as { beforeAll: Hook; afterAll: Hook }
  const scope = globalThis as unknown as { beforeAll?: Hook; afterAll?: Hook }
  if (typeof scope.beforeAll !== "function" || typeof scope.afterAll !== "function")
    throw new DiagnosticError("HAMUR_E1331", diagnostic("HAMUR_E1331", { function: "setup" }))
  return { beforeAll: scope.beforeAll, afterAll: scope.afterAll }
}

export function describeOf(runner: "bun" | "vitest"): (name: string, body: () => void) => void {
  if (runner === "bun" && bunTest) return bunTest.describe as unknown as (name: string, body: () => void) => void
  const scope = globalThis as unknown as { describe?: (name: string, body: () => void) => void }
  if (typeof scope.describe !== "function")
    throw new DiagnosticError("HAMUR_E1331", diagnostic("HAMUR_E1331", { function: "forEachAdapter" }))
  return scope.describe
}

/** Sets `env` over `process.env`; the returned function puts back each variable as it was. */
function setEnv(env: Record<string, string>): () => void {
  const before = new Map<string, string | undefined>()
  for (const [key, value] of Object.entries(env)) {
    if (!before.has(key)) before.set(key, process.env[key])
    process.env[key] = value
  }
  return () => {
    for (const [key, value] of before) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
const bunBinary = () => (typeof Bun !== "undefined" ? process.execPath : "bun")
const stripAnsi = (text: string) => text.replace(/\x1b\[[0-9;]*m/g, "")

/** Rejects once `deadline` passed, with `message`; `work` itself goes on, and its result or error is dropped. */
function before<T>(work: Promise<T>, deadline: number, message: () => string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(new Error(message())), Math.max(0, deadline - Date.now()))
  })
  work.catch(() => {})
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

/**
 * Waits until the child named its own origin (`origin()`, read from its output) and that origin answers `HEAD /` with any
 * status; a child that exits first, or no answer by `deadline`, throws with its output.
 */
export async function waitForAnswer(
  child: TestProcess,
  label: string,
  origin: () => string | undefined,
  deadline: number,
  timeout: number,
): Promise<string> {
  while (Date.now() < deadline) {
    const code = child.exitCode()
    if (code !== null)
      throw new DiagnosticError(
        "HAMUR_E1339",
        diagnostic("HAMUR_E1339", { subject: label, problem: `exited with ${code}:\n${child.output()}` }),
      )
    const target = origin()
    const wait = Math.max(1, Math.min(HEAD_TIMEOUT_MS, deadline - Date.now()))
    if (
      target !== undefined &&
      (await globalThis.fetch(target, { method: "HEAD", signal: AbortSignal.timeout(wait) }).then(
        () => true,
        () => false,
      ))
    )
      return target
    await sleep(POLL_MS)
  }
  throw new DiagnosticError(
    "HAMUR_E1339",
    diagnostic("HAMUR_E1339", {
      subject: "the test app",
      problem: `did not answer on ${origin() ?? "its port"} within ${timeout} ms:\n${child.output()}`,
    }),
  )
}

/** A start under way: `close` stops whatever it made so far, and the start then fails. */
export interface PendingTestApp {
  started: Promise<StartedTestApp>
  close(): Promise<void>
  /** Resolves once the work a deadline or a close left running (a build cannot be stopped) has ended too. */
  settled(): Promise<void>
}

/** Builds the app in place with its `.hamur/` and `.output/` in a temp dir, then serves it. */
export function startTestApp(options: ResolvedSetup): Promise<StartedTestApp> {
  return beginTestApp(options).started
}

export function beginTestApp(options: ResolvedSetup): PendingTestApp {
  const deadline = Date.now() + options.setupTimeout
  // Inside the app, not in tmpdir(): the modules the build generates under buildDir import packages that resolve from the app's node_modules.
  const cacheDir = join(options.rootDir, "node_modules/.cache")
  mkdirSync(cacheDir, { recursive: true })
  const tempDir = mkdtempSync(join(cacheDir, `hamur-test-${basename(options.rootDir)}-`))
  const forgetTempDir = onInterrupt(() => rmSync(tempDir, { recursive: true, force: true }))
  const buildDir = join(tempDir, ".hamur")
  const outputDir = join(tempDir, ".output")
  const overrides: HamurConfig = {
    ...options.overrides,
    ...(options.preset === undefined ? {} : { preset: options.preset }),
    buildDir,
    outputDir,
  }
  const dotenv = typeof options.dotenv === "string" ? options.dotenv : undefined
  const children: TestProcess[] = []
  const background: Promise<unknown>[] = []
  let restoreEnv: (() => void) | undefined
  let resetDotenv: (() => void) | undefined
  let restoreDotenv: (() => void) | undefined
  let closeListener: (() => Promise<void>) | undefined
  let closed = false
  let closing: Promise<void> | undefined
  const putBackEnv = () => {
    resetDotenv?.()
    resetDotenv = undefined
    restoreEnv?.()
    restoreEnv = undefined
    restoreDotenv?.()
    restoreDotenv = undefined
  }
  const close = () =>
    (closing ??= (async () => {
      closed = true
      try {
        await closeListener?.()
      } finally {
        try {
          await Promise.all(children.map((child) => child.stop()))
          await rm(tempDir, { recursive: true, force: true })
          forgetTempDir()
        } finally {
          putBackEnv()
        }
      }
    })())
  const open = () => {
    if (closed)
      throw new DiagnosticError(
        "HAMUR_E1339",
        diagnostic("HAMUR_E1339", { subject: "the test app", problem: "was closed before it started" }),
      )
  }
  const spawnChild = (
    args: string[],
    cwd: string,
    env: Record<string, string | undefined>,
    input?: string,
    command = bunBinary(),
  ) => {
    open()
    const child = startProcess(command, args, { cwd, env, input })
    children.push(child)
    return child
  }
  const late = (what: string) => () => `hamur/test: ${what} did not finish within ${options.setupTimeout} ms`

  const jsonOverrides = async (): Promise<HamurConfig> => {
    if (overrides.modules === undefined) return overrides
    const { modulesToJson } = await import("../kit/module.ts")
    try {
      return {
        ...overrides,
        modules: (await modulesToJson(overrides.modules, "overrides.modules")) as HamurConfig["modules"],
      }
    } catch (error) {
      throw new DiagnosticError(
        "HAMUR_E1337",
        diagnostic("HAMUR_E1337", {
          option: "overrides",
          problem: `must be JSON for a build in another process; ${(error as Error).message}`,
        }),
      )
    }
  }

  const run = async (): Promise<StartedTestApp> => {
    if (options.server === "dev") {
      const { loadConfig } = await import("../config/load.ts")
      const { resetDotenv: reset } = await import("../config/dotenv.ts")
      // The dev server's app.baseURL, read here since hamur dev prints only its origin; the dotenv values it loaded are put back at once.
      const { baseURL, rootId } = (
        await loadConfig({ rootDir: options.rootDir, dev: true, dotenv, mode: options.mode, overrides }).finally(reset)
      ).app
      const input = JSON.stringify({
        rootDir: options.rootDir,
        port: options.port ?? (await pickPort()),
        host: "127.0.0.1",
        mode: options.mode,
        dotenv,
        testDotenv: options.dotenv !== false,
        env: options.env,
        overrides: await jsonOverrides(),
        storage: options.storage,
      })
      const child = spawnChild([CHILD, "dev"], options.rootDir, { ...process.env, ...options.env }, input)
      const origin = await waitForAnswer(
        child,
        "hamur dev",
        () => devOrigin(child.output()),
        deadline,
        options.setupTimeout,
      )
      return { tempDir, children, close, served: { outputDir, origin, baseURL, rootId, logs: child.output } }
    }

    let preset = options.preset ?? "bun"
    let childEnv: Record<string, string | undefined> = { ...process.env, ...options.env }
    let baseURL = "/"
    let assetsDir = "_hamur"
    let mounts: string[] | undefined
    let rootId: string | undefined
    if (options.runner === "vitest") {
      const input = JSON.stringify({
        rootDir: options.rootDir,
        mode: options.mode,
        dotenv,
        testDotenv: options.dotenv !== false,
        env: options.env,
        overrides: await jsonOverrides(),
        storage: options.storage,
      })
      const child = spawnChild([CHILD, "build"], options.rootDir, { ...process.env, ...options.env }, input)
      if ((await before(child.exited, deadline, late("the test build"))) !== 0)
        throw new DiagnosticError(
          "HAMUR_E1339",
          diagnostic("HAMUR_E1339", { subject: "the test build", problem: `failed:\n${child.output()}` }),
        )
      // The build child read its own dotenv files; the server child starts in the temp dir and gets the same values from here.
      const serverEnv: Record<string, string | undefined> = { ...process.env }
      await applyTestDotenv({
        rootDir: options.rootDir,
        dotenv: options.dotenv !== false,
        mode: options.mode,
        env: serverEnv,
        bunRead: false,
      })
      if (dotenv !== undefined) {
        const { parseDotenv } = await import("../config/dotenv.ts")
        for (const [key, value] of Object.entries(
          parseDotenv(await readFile(resolve(options.rootDir, dotenv), "utf8")),
        )) {
          if (serverEnv[key] === undefined) serverEnv[key] = value
        }
      }
      childEnv = { ...serverEnv, ...options.env }
    } else {
      restoreDotenv = await applyTestDotenv({
        rootDir: options.rootDir,
        dotenv: options.dotenv !== false,
        mode: options.mode,
      })
      if (closed) putBackEnv()
      open()
      restoreEnv = setEnv(options.env)
      const { createContext } = await import("../build/context.ts")
      const { build } = await import("../build/build.ts")
      resetDotenv = (await import("../config/dotenv.ts")).resetDotenv
      open()
      const built = (async () => {
        const hamur = await createContext({ rootDir: options.rootDir, mode: options.mode, dotenv, overrides })
        try {
          await checkPreset(hamur.options.preset, options.server)
          if (options.storage === "memory") (await import("./memory-storage.ts")).useMemoryStorage(hamur)
          await build(hamur)
          return {
            preset: hamur.options.preset,
            baseURL: hamur.options.app.baseURL,
            assetsDir: hamur.options.app.buildAssetsDir,
            mounts: Object.keys(hamur.options.storage),
            rootId: hamur.options.app.rootId,
          }
        } finally {
          await hamur.hooks.callHook("close")
        }
      })()
      const removeIfClosed = () => (closed ? rm(tempDir, { recursive: true, force: true }).catch(() => {}) : undefined)
      background.push(built.then(removeIfClosed, removeIfClosed))
      ;({ preset, baseURL, assetsDir, mounts, rootId } = await before(built, deadline, late("the test build")))
      open()
      // A child gets the test env, dotenv files included, as its own environment, and the parent's is put back.
      childEnv = { ...process.env }
      if (options.server !== "in-process") putBackEnv()
    }

    if (options.server === "in-process") {
      const serving = serveInProcess(preset, outputDir, baseURL, assetsDir, options)
      background.push(serving.then((opened) => (closed ? opened.close?.() : undefined)).catch(() => {}))
      const served = await before(serving, deadline, late("the in-process server"))
      open()
      closeListener = served.close
      return {
        tempDir,
        children,
        close,
        served: { outputDir, handler: served.handler, origin: served.origin, baseURL, mounts, rootId },
      }
    }

    const label = `${options.server} .output/server/index.mjs`
    const command = options.server === "node" ? "node" : bunBinary()
    // serve.mjs prints the origin the server bound, so a foreign process that took the port in the meantime is never taken for it.
    const child = spawnChild(
      [SERVE, join(outputDir, "server/index.mjs"), String(options.port ?? 0)],
      tempDir,
      { ...childEnv, HOST: "127.0.0.1" },
      undefined,
      command,
    )
    const origin = await waitForAnswer(
      child,
      label,
      () => listenedOrigin(child.output()),
      deadline,
      options.setupTimeout,
    )
    return {
      tempDir,
      children,
      close,
      served: { outputDir, origin, baseURL, rootId, logs: () => child.output().replace(LISTENING_LINE, "") },
    }
  }

  const running = run()
  background.push(running.catch(() => {}))
  const started = running.then(
    (app) => {
      open()
      return app
    },
    async (error) => {
      await close()
      throw error
    },
  )
  started.catch(() => {})
  return { started, close, settled: async () => void (await Promise.allSettled([started, ...background])) }
}

const LISTENING_LINE = /^hamur\/test listening on \S+\n/m

function listenedOrigin(output: string): string | undefined {
  const found = /^hamur\/test listening on (\S+)$/m.exec(output)
  return found ? `http://127.0.0.1:${new URL(found[1]!).port}` : undefined
}

function devOrigin(output: string): string | undefined {
  const found = /Local:\s+(\S+)/.exec(stripAnsi(output))
  if (!found) return undefined
  const port = new URL(found[1]!).port
  return `http://127.0.0.1:${port}`
}

/** A preset whose output the chosen server cannot run fails before the build. */
export async function checkPreset(name: string, server: TestServer): Promise<void> {
  if (server === "in-process" || server === "dev") return
  const { getPreset } = await import("../presets/index.ts")
  const preset = getPreset(name)
  if (preset.prerender)
    throw new DiagnosticError(
      "HAMUR_E1338",
      diagnostic("HAMUR_E1338", {
        subject: `preset ${shown(name)}`,
        problem: 'builds no server; use server "in-process"',
      }),
    )
  if (server === "node" && preset.name !== "node")
    throw new DiagnosticError(
      "HAMUR_E1338",
      diagnostic("HAMUR_E1338", {
        subject: 'server "node"',
        problem: `runs .output/server/index.mjs with node; build it with preset "node" (got ${shown(name)})`,
      }),
    )
  if (preset.name !== "bun" && preset.name !== "node") throw noHandler(name)
}

const noHandler = (preset: string) =>
  new Error(
    `hamur/test: preset ${shown(preset)} builds no fetch handler hamur/test can call; use preset "bun" or "node"`,
  )

interface EntryModule {
  fetch?: (request: Request) => Promise<Response>
  listen?: (options: { port?: number; host?: string }) => Promise<{ url: string; close(): Promise<void> }>
  default?: { fetch?: (request: Request) => Promise<Response> }
}

/** The built handler in this process; a port is opened only for `browser: true` or `port`. */
async function serveInProcess(
  preset: string,
  outputDir: string,
  baseURL: string,
  assetsDir: string,
  options: ResolvedSetup,
): Promise<{ handler: (request: Request) => Promise<Response>; origin?: string; close?: () => Promise<void> }> {
  const { getPreset } = await import("../presets/index.ts")
  const found = getPreset(preset)
  let handler: (request: Request) => Promise<Response>
  let listen: EntryModule["listen"]
  if (found.prerender) {
    const { staticPreviewHandler } = await import("../cli/commands/preview.ts")
    handler = staticPreviewHandler(join(outputDir, found.publicDir), baseURL, `${assetsDir.replace(/^\/+|\/+$/g, "")}/`)
  } else {
    const entry = join(outputDir, "server/index.mjs")
    if (!existsSync(entry)) throw noHandler(preset)
    const mod = (await import(pathToFileURL(entry).href)) as EntryModule
    const named = typeof mod.fetch === "function" ? mod.fetch : undefined
    const fallback =
      mod.default && typeof mod.default.fetch === "function" ? mod.default.fetch.bind(mod.default) : undefined
    const entryFetch = named ?? fallback
    if (!entryFetch) throw noHandler(preset)
    handler = entryFetch
    listen = typeof mod.listen === "function" ? mod.listen : undefined
  }
  if (!options.browser && options.port === undefined) return { handler }
  const open = async (port: number) => {
    if (listen) {
      const server = await listen({ port, host: "127.0.0.1" })
      return { origin: `http://127.0.0.1:${new URL(server.url).port}`, close: () => server.close() }
    }
    const server = Bun.serve({ port, hostname: "127.0.0.1", fetch: handler })
    return { origin: `http://127.0.0.1:${server.url.port}`, close: () => server.stop(true) }
  }
  return { handler, ...(await open(options.port ?? 0)) }
}

let loading: TestApp | undefined

/**
 * Records the file's test app and registers the `beforeAll` that builds and serves it and the `afterAll` that stops it.
 * Options are checked here, at the file's top level.
 */
export function setup(options: SetupOptions = {}): void {
  // A file calls setup while it loads; a second call before the next turn of the event loop is the same file.
  if (loading) throw new DiagnosticError("HAMUR_E1328", diagnostic("HAMUR_E1328", {}))
  const resolved = resolveSetup(options)
  const { beforeAll, afterAll } = hooksOf(resolved.runner)
  // An app still recorded here belongs to an earlier file whose afterAll never ran (every test filtered out, a throw at its top level).
  const stale = activeApp()
  if (stale) void stale.close().catch(() => {})
  let pending: PendingTestApp | undefined
  let started: StartedTestApp | undefined
  let closing: Promise<void> | undefined
  const close = () =>
    (closing ??= (async () => {
      try {
        await closeBrowsers()
      } finally {
        try {
          await pending?.close()
        } finally {
          clearActiveApp(app)
          await dropFileMounts()
        }
      }
    })())
  const app: TestApp = createTestApp(resolved.rootDir, resolved.server, () => started?.served, close)
  setActiveApp(app, () => started?.served)
  loading = app
  setTimeout(() => {
    if (loading === app) loading = undefined
  }, 0)
  beforeAll(async () => {
    pending = beginTestApp(resolved)
    started = await pending.started
  }, resolved.setupTimeout + HOOK_MARGIN_MS)
  afterAll(close, resolved.setupTimeout + HOOK_MARGIN_MS)
}
