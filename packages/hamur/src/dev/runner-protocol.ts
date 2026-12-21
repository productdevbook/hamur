import { join, resolve } from "node:path"
import { bunDotenvNames } from "../config/dotenv.ts"
import type { CpuProf } from "../cli/cpu-prof.ts"
import { detectReader, type OutputFormat, type Reader } from "../cli/reader.ts"
import type { ConfigFlags } from "../config/load.ts"
import type { HamurConfig } from "../config/types.ts"
import type { LogLevel } from "../log/index.ts"
import type { LogSink } from "../log/logger.ts"
import { toWire, type WireLogRecord } from "../log/wire.ts"
import { DiagnosticError } from "../shared/diagnostics/index.ts"
import type { FileStamps } from "./stamps.ts"

export const RESTART_EXIT_CODE = 75
export const RUNNER_ENV = "HAMUR_DEV_RUNNER"
/** `startDev` hands the dev token to each runner in this variable, so a restart keeps it. */
export const DEV_TOKEN_ENV = "HAMUR_DEV_TOKEN"

/** The dev MCP endpoint, below `app.baseURL`; the supervisor writes its URL into the dev lock. */
export const DEV_MCP_PATH = "/_hamur/dev/mcp"

/** 32 random bytes, base64url: 43 characters. */
export const createDevToken = (): string =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url")

export interface RunnerOptions extends ConfigFlags {
  rootDir: string
  port?: number
  host?: string
  dotenv?: string
  mode?: string
  debug?: boolean
  /** `--open[=<path>]`: the app path to open once; unset takes `devServer.open`. */
  open?: string
  /** `--qr`. */
  qr?: boolean
  /** `--https`: serve the dev certificate unless `devServer.https` is `{ key, cert }`. */
  https?: boolean
  /** `--clear-screen`: the supervisor clears a terminal before each restarted runner. */
  clearScreen?: boolean
  /** The command's output format, detected by the CLI; the runner writes its log lines for it. */
  format?: OutputFormat
  /** Who reads the output, detected by the CLI; detected here from the process when a caller leaves it out. */
  reader?: Reader
  /** `--inspect` or `--inspect-brk`: each SSR process runs with Bun's inspector. */
  inspect?: DevInspector
  /** `--cpu-prof`: the runner and each SSR process run under `bun --cpu-prof` into this folder. */
  cpuProf?: CpuProf
  overrides?: HamurConfig
  /** `setup({ storage: "memory" })` of `hamur/test`. */
  storage?: "app" | "memory"
}

/** What `RUNNER_ENV` holds. */
export interface RunnerStart extends RunnerOptions {
  /** The files that restart the runner, hashed before its process started: Bun reads the dotenv files as it starts. */
  files: FileStamps
}

/** `options.reader`, or what this process's streams say when the caller left it out. */
export const runnerReader = (options: Pick<RunnerOptions, "reader">): Reader =>
  options.reader ??
  detectReader({ env: process.env, stdin: process.stdin, stdout: process.stdout, stderr: process.stderr }).reader

/** Where each SSR process listens; `brk` stops the first one on its first line. */
export interface DevInspector {
  host: string
  port: number
  brk: boolean
}

/** `host:port/hamur`, the fixed path that keeps the URL the same for every SSR process of a session. */
export const inspectorTarget = (inspector: DevInspector): string =>
  (inspector.host.includes(":") ? "[" + inspector.host + "]" : inspector.host) + ":" + inspector.port + "/hamur"

export const inspectorUrl = (inspector: DevInspector): string => "ws://" + inspectorTarget(inspector)

/** What the supervisor reads of the app's config, which only the runner's process evaluates. */
export interface DevPlan {
  buildDir: string
  /** The text of `<buildDir>/dev/bunfig.toml`. */
  bunfig: string
  /** Folder → the file names in it that restart the runner. */
  restartOn: Record<string, string[]>
  /** The files that restart the runner, as they were before the config was evaluated. */
  files: FileStamps
  baseURL: string
  host: string
  port: number
  /** `devServer.open`. */
  open: string | false
  mcp: boolean
  /** Whether the server answers over TLS, for the URL of `--qr`. */
  https: boolean
  /** Whether it serves the dev certificate. */
  certificate: boolean
  /** `server.http2` or `server.http3` is on: one info line says dev serves HTTP/1.1. */
  builtProtocols: boolean
  /** The build logger's level with the config's `logLevel`; absent under `--debug`, whose level stays. */
  logLevel?: LogLevel | "silent"
}

/** The error that stops a start, as the parts the supervisor makes it again from. */
export interface StartFailure {
  message: string
  code?: string
  text?: string
  at?: string
  stack?: string
}

export function startFailure(error: unknown): StartFailure {
  if (!(error instanceof Error)) return { message: String(error) }
  const { message, stack } = error
  return error instanceof DiagnosticError
    ? { message, stack, code: error.code, text: error.text, at: error.at }
    : { message, stack }
}

/**
 * What a runner tells the supervisor over IPC: the plan it waits to have answered, the `Local:` URL once it serves, the error
 * that stops its start, that it spawned the `--inspect-brk` process, after which every runner starts with `--inspect`, or, under
 * `--format jsonl`, a log record for the supervisor to write as its own.
 */
export type RunnerReport =
  { plan: DevPlan } | { ready: string } | { failed: StartFailure } | { brkSpawned: true } | { log: WireLogRecord }

/** The supervisor's answer to a plan; a runner it does not suit is ended instead. */
export interface SupervisorAnswer {
  /** The files the runner compares with once it watches: `DevPlan.files`, or after the last try of a start what they hold now. */
  go: FileStamps
}

/** Bun may drop a message sent right before `process.exit`; the callback, or a short wait, lets it leave first. */
export async function tellSupervisor(message: RunnerReport): Promise<void> {
  if (!process.send) return
  await Promise.race([new Promise<void>((sent) => process.send!(message, () => sent())), Bun.sleep(200)])
}

/** Under `--format jsonl`, where the runner's records go. */
export const supervisorSink: LogSink = {
  write: (record) => void process.send?.({ log: toWire(record) } satisfies RunnerReport),
}

/** Marks that this `hamur dev` printed the missing-`HAMUR_KEY` warning; the supervisor removes it when it starts. */
export const devKeyWarnedFile = (devDir: string) => join(devDir, "app-key-warned")

/** Restart names in `rootDir` only, not in a layer or a nested package. */
export const DEPENDENCY_FILES = new Set(["package.json", "bun.lock", "bun.lockb"])

/** The names `hamur dev` restarts on in `rootDir`, besides `hamur.config.*` and `bunfig.toml`. */
export function dotenvFiles(rootDir: string, dotenv?: string, mode?: string): Set<string> {
  const names = [
    ...bunDotenvNames(process.env.NODE_ENV),
    ...(mode === undefined ? [] : [`.env.${mode}`, `.env.${mode}.local`]),
  ]
  const files = new Set(names.map((name) => join(rootDir, name)))
  if (dotenv) files.add(resolve(rootDir, dotenv))
  return files
}
