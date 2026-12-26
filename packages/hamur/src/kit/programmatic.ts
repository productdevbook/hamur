import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { join, resolve } from "node:path"
import { isPlainObject } from "../shared/merge.ts"
import type { BuildOutputs, HamurContext } from "../build/context.ts"
import type { HamurConfig, ResolvedConfig } from "../config/types.ts"

export interface LoadHamurConfigOptions {
  rootDir?: string
  dev?: boolean
  mode?: string
  dotenv?: string
  overrides?: HamurConfig
}

export interface LoadHamurOptions extends LoadHamurConfigOptions {
  debug?: boolean
}

export interface BuildHamurOptions {
  force?: boolean
  analyze?: "text" | "html" | "json"
  checkLinks?: boolean
}

export interface DevServerOptions {
  rootDir?: string
  port?: number
  host?: string
  overrides?: HamurConfig
}

export interface PreviewHamurOptions {
  rootDir?: string
  port?: number
  host?: string
}

/** A server `createDevServer` or `previewHamur` started: its `Local:` URL, and `close()`, which resolves once it and every process it started have stopped. */
export interface HamurServer {
  url: string
  close(): Promise<void>
}

function checkPort(fn: string, port: number | undefined): void {
  if (port !== undefined && !(Number.isInteger(port) && port >= 0 && port < 65536))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: `${fn}()`,
        subject: "port",
        problem: `must be an integer from 0 to 65535 (got ${port})`,
      }),
    )
}

/** The merged, validated, frozen config with its layers, as the loader returns it; no module runs. */
export async function loadHamurConfig(options: LoadHamurConfigOptions = {}): Promise<ResolvedConfig> {
  const { loadConfig } = await import("../config/load.ts")
  return loadConfig({
    rootDir: options.rootDir,
    dev: options.dev,
    mode: options.mode,
    dotenv: options.dotenv,
    overrides: options.overrides,
  })
}

/** The context `hamur build` and `hamur dev` create, modules run; `overrides` win over the config file. */
export async function loadHamur(options: LoadHamurOptions = {}): Promise<HamurContext> {
  const { createContext } = await import("../build/context.ts")
  return createContext({
    rootDir: options.rootDir,
    dev: options.dev,
    mode: options.mode,
    dotenv: options.dotenv,
    overrides: options.overrides,
    debug: options.debug,
  })
}

/** The production build with its prerender, as `hamur build`; then the `close` hook, also when the build fails. */
export async function buildHamur(hamur: HamurContext, options: BuildHamurOptions = {}): Promise<BuildOutputs> {
  const { build, closingAfter } = await import("../build/build.ts")
  return closingAfter(hamur, () => {
    const { analyze } = options
    if (analyze !== undefined && analyze !== "text" && analyze !== "html" && analyze !== "json")
      throw new DiagnosticError(
        "HAMUR_E1279",
        diagnostic("HAMUR_E1279", {
          fn: "buildHamur()",
          subject: "analyze",
          problem: `must be "text", "html" or "json" (got ${JSON.stringify(analyze)})`,
        }),
      )
    return build(hamur, {
      force: options.force === true,
      checkLinks: options.checkLinks === true,
      ...(analyze ? { analyze: { mode: analyze } } : {}),
    })
  })
}

/** The runner imports the modules of `overrides.use` again, in a process of its own. */
async function jsonUses(uses: NonNullable<HamurConfig["use"]>): Promise<HamurConfig["use"]> {
  const { usesToJson } = await import("./module.ts")
  return (await usesToJson(uses, "overrides.use")) as HamurConfig["use"]
}

/** The paths under `path` of the values that JSON, which carries the options to another process, drops or changes. */
function lostInJson(value: unknown, path: string, above = new Set<object>()): string[] {
  if (value === null || value === undefined || typeof value === "string" || typeof value === "boolean") return []
  if (typeof value === "number") return Number.isFinite(value) ? [] : [path]
  if (typeof value !== "object" || above.has(value)) return [path]
  const list = Array.isArray(value)
  if (!list && !isPlainObject(value)) return "toJSON" in value ? [] : [path]
  above.add(value)
  const lost = Object.entries(value).flatMap(([key, item]) =>
    lostInJson(item, list ? `${path}[${key}]` : `${path}.${key}`, above),
  )
  above.delete(value)
  return lost
}

/** The dev server of `hamur dev`, restarts included; resolves once it serves, rejects with the startup error's message. */
export async function createDevServer(options: DevServerOptions = {}): Promise<HamurServer> {
  checkPort("createDevServer", options.port)
  const { devSession } = await import("../dev/index.ts")
  const { overrides } = options
  const passed = overrides?.use === undefined ? overrides : { ...overrides, use: await jsonUses(overrides.use) }
  const lost = lostInJson(passed, "overrides")
  if (lost.length)
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "createDevServer()",
        subject: lost.join(", "),
        problem:
          "cannot be handed to the dev server, which runs in a process of its own: a function, or a value JSON changes, belongs in hamur.config.ts",
      }),
    )
  const session = devSession({
    rootDir: options.rootDir ?? ".",
    port: options.port,
    host: options.host,
    overrides: passed,
  })
  let closing: Promise<void> | undefined
  const close = () =>
    (closing ??= (async () => {
      session.stop()
      await session.exited.catch(() => {})
    })())
  try {
    return { url: await session.ready, close }
  } catch (error) {
    await close()
    throw error
  }
}

export interface DevMiddlewareOptions {
  rootDir?: string
  overrides?: HamurConfig
}

/** `createDevMiddleware`: the dev server as parts of a host's `Bun.serve`. */
export interface DevMiddleware {
  /** `{ "/_hamur/shell": HTMLBundle }`: the dev bundler's route, spread into the host's `routes`. */
  routes: Record<string, Bun.HTMLBundle>
  /** `Response`: Hamur answered. `null`: Hamur upgraded the request to a WebSocket (the host returns nothing). `undefined`: not Hamur's, the host answers. */
  fetch(request: Request, server: Bun.Server<unknown>): Promise<Response | null | undefined>
  /** The handler for the sockets `fetch` upgraded; their `ws.data.hamur` is `true`, and it ignores any other socket. */
  websocket: Bun.WebSocketHandler<unknown>
  /** Ends the SSR processes, the watchers and the dev processes. The host's server is the host's to stop. */
  close(): Promise<void>
}

/** Imported by path, as the runner is spawned by path, so the kit's import graph never reaches the dev runtime. */
const MIDDLEWARE = join(import.meta.dir, "../dev/middleware.ts")

/** `createDevMiddleware`, Bun only: rejects unless Bun started with `--config=<buildDir>/dev/bunfig.toml`, which it writes. */
export async function createDevMiddleware(options: DevMiddlewareOptions = {}): Promise<DevMiddleware> {
  const { createDevMiddleware: create } = (await import(MIDDLEWARE)) as {
    createDevMiddleware(options: DevMiddlewareOptions): Promise<DevMiddleware>
  }
  return create(options)
}

const CLI = join(import.meta.dir, "../../bin/hamur.ts")
const LOCAL = /➜ Local: (\S+)/
const PREVIEW_FAILED = /^Preview failed: (.+)$/m
const CLI_ERROR = /^error: (.+)$/gm

/**
 * `hamur preview` in a child process, so the built server's modules never load into the caller and each call serves
 * the build on disk; resolves on its `Local:` line, and the child ends with `close()` or with the caller's process.
 */
export async function previewHamur(options: PreviewHamurOptions = {}): Promise<HamurServer> {
  checkPort("previewHamur", options.port)
  const args = [
    CLI,
    "preview",
    resolve(options.rootDir ?? "."),
    "--format",
    "text",
    ...(options.port === undefined ? [] : ["--port", String(options.port)]),
    ...(options.host ? ["--host", options.host] : []),
  ]
  const child = Bun.spawn([process.execPath, ...args], {
    env: { ...process.env, NODE_ENV: "production" },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const kill = () => child.kill()
  process.on("exit", kill)
  let closing: Promise<void> | undefined
  const close = () =>
    (closing ??= (async () => {
      child.kill()
      await child.exited
      process.off("exit", kill)
    })())
  let settled = false
  let stdout = ""
  let stderr = ""
  const pump = async (
    stream: ReadableStream<Uint8Array>,
    write: (chunk: Uint8Array) => void,
    append: (text: string) => void,
  ) => {
    const decoder = new TextDecoder()
    for await (const chunk of stream) {
      write(chunk)
      if (!settled) append(decoder.decode(chunk, { stream: true }))
    }
  }
  try {
    const url = await new Promise<string>((served, failed) => {
      const onOut = (text: string) => {
        stdout += text
        const local = LOCAL.exec(stdout)
        if (local) served(local[1]!)
        const failure = PREVIEW_FAILED.exec(stdout)
        if (failure) failed(new Error(`hamur/kit: previewHamur(): ${failure[1]}`))
      }
      const drained = Promise.all([
        pump(child.stdout, (chunk) => void process.stdout.write(chunk), onOut),
        pump(
          child.stderr,
          (chunk) => void process.stderr.write(chunk),
          (text) => void (stderr += text),
        ),
      ])
      void Promise.all([child.exited, drained]).then(([code]) => {
        const error = [...stderr.matchAll(CLI_ERROR)].at(-1)?.[1]
        failed(new Error(error ?? (stdout.trim() || `hamur preview exited with code ${code} before it served`)))
      })
    })
    settled = true
    return { url, close }
  } catch (error) {
    settled = true
    await close()
    throw error
  }
}
