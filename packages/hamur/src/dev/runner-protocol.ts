import { join, resolve } from "node:path"
import { bunDotenvNames } from "../config/dotenv.ts"
import type { CpuProf } from "../cli/cpu-prof.ts"
import type { ConfigFlags } from "../config/load.ts"
import type { HamurConfig } from "../config/types.ts"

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
  /** `--clear-screen`: the supervisor clears a TTY before each restarted runner. */
  clearScreen?: boolean
  /** `--inspect` or `--inspect-brk`: each SSR process runs with Bun's inspector. */
  inspect?: DevInspector
  /** `--cpu-prof`: each SSR process runs under `bun --cpu-prof` into this folder. */
  cpuProf?: CpuProf
  overrides?: HamurConfig
  /** `setup({ storage: "memory" })` of `hamur/test`. */
  storage?: "app" | "memory"
}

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

/**
 * What a runner tells the supervisor over IPC: the `Local:` URL once it serves, the message of the error that stops its start, or
 * that it spawned the `--inspect-brk` process, after which every runner starts with `--inspect`.
 */
export type RunnerReport = { ready: string } | { failed: string } | { brkSpawned: true }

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
