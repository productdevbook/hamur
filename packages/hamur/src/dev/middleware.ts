import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { rm } from "node:fs/promises"
import { join, relative, resolve, sep } from "node:path"
import { loadedFromDotenv } from "../config/dotenv.ts"
import type { DevMiddleware, DevMiddlewareOptions } from "../kit/programmatic.ts"
import { createAppKey, DEV_KEY_ENV } from "../server/crypto/app-key.ts"
import { createServerRouter, type LazyServerRoute } from "../server/routes.ts"
import { stripBase } from "../shared/url.ts"
import { holdsDevConfig, realPath, writeDevBunfig } from "./bunfig.ts"
import { devBunfigDefines, openDevConfig, startFiles } from "./plan.ts"
import { matchDevRoute } from "./routes.ts"
import { runDev, SHELL_ROUTE, STALE_MESSAGE, type DevParts, type DevSocketsData } from "./runner.ts"
import { devKeyWarnedFile } from "./runner-protocol.ts"

const HAMUR_PATHS = "/_hamur/"

/** The file of `--config=<file>`, `--config <file>`, `-c=<file>` or `-c <file>` in the flags Bun started with, resolved from `cwd`. */
export function configFlag(execArgv: readonly string[], cwd: string): string | undefined {
  for (const [index, arg] of execArgv.entries()) {
    const value = arg.startsWith("--config=")
      ? arg.slice("--config=".length)
      : arg.startsWith("-c=")
        ? arg.slice("-c=".length)
        : arg === "--config" || arg === "-c"
          ? execArgv[index + 1]
          : undefined
    if (value !== undefined) return resolve(cwd, value)
  }
  return undefined
}

/** Bun reads `--config`, else the `bunfig.toml` of the start directory: either must carry what the generated file does. */
async function startedWithDevConfig(
  file: string,
  changed: boolean,
  cwd: string,
  define: Record<string, string>,
): Promise<boolean> {
  const flagged = configFlag(process.execArgv, cwd)
  if (flagged !== undefined) return !changed && realPath(flagged) === realPath(file)
  const own = Bun.file(join(cwd, "bunfig.toml"))
  return (await own.exists()) && holdsDevConfig(await own.text(), cwd, define)
}

/** `createDevMiddleware`: Hamur's whatever it answers, a 404 or an error page included: `/_hamur/*`, a server route's path (any method) and a path the page router matches. */
export async function ownsPath(parts: Pick<DevParts, "hamur">, pathname: string): Promise<boolean> {
  const { hamur } = parts
  const { baseURL } = hamur.options.app
  const path = stripBase(pathname, baseURL)
  if (pathname.startsWith(HAMUR_PATHS) || path?.startsWith(HAMUR_PATHS)) return true
  if (path === undefined) return false
  try {
    if (createServerRouter(hamur.serverRoutes as unknown as LazyServerRoute[], baseURL).methods(pathname)) return true
    return (await matchDevRoute(hamur, path)) !== undefined
  } catch {
    // A path the routers refuse (a bad escape) got Hamur's own answer for it.
    return true
  }
}

const isHamurSocket = (ws: Bun.ServerWebSocket<unknown>): boolean =>
  (ws.data as { hamur?: unknown } | null | undefined)?.hamur === true
const asHamurSocket = (ws: Bun.ServerWebSocket<unknown>) => ws as unknown as Bun.ServerWebSocket<DevSocketsData>

export async function createDevMiddleware(options: DevMiddlewareOptions = {}): Promise<DevMiddleware> {
  const cwd = process.cwd()
  const rootDir = resolve(options.rootDir ?? ".")
  const runner = { rootDir, overrides: options.overrides }
  const start = await openDevConfig(runner, await startFiles(runner))
  const { config } = start.config
  const devDir = join(config.buildDir, "dev")
  // As `hamur dev`: rootDir's dotenv files over those Bun read from the start directory, a variable set outside them over both.
  const fromCwd = await loadedFromDotenv(process.env, cwd)
  const set = Object.fromEntries(Object.entries(process.env).filter(([key, value]) => fromCwd[key] !== value))
  const define = await devBunfigDefines(config, {
    ...process.env,
    ...(await loadedFromDotenv(process.env, rootDir)),
    ...set,
  })
  const { file, changed } = await writeDevBunfig(rootDir, devDir, define)
  if (!(await startedWithDevConfig(file, changed, cwd, define))) {
    throw new DiagnosticError(
      "HAMUR_E1314",
      diagnostic("HAMUR_E1314", { file: relative(cwd, file).split(sep).join("/") }),
    )
  }
  process.env[DEV_KEY_ENV] ??= createAppKey()
  await rm(devKeyWarnedFile(devDir), { force: true })
  const parts = await runDev(runner, start, { embedded: true })
  let closed = false

  return {
    routes: { [SHELL_ROUTE]: parts.shell },
    async fetch(request, server) {
      const { pathname } = new URL(request.url)
      if (
        closed ||
        (stripBase(pathname, parts.hamur.options.app.baseURL) === undefined && !pathname.startsWith(HAMUR_PATHS))
      )
        return undefined
      if (parts.stale())
        return new Response(STALE_MESSAGE, { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } })
      const owned = await ownsPath(parts, pathname)
      // A path Hamur may leave to the host is read from a clone, so the host can still read its body.
      const readable = owned || request.body === null ? request : request.clone()
      const answer = await parts.fetch(request, server as unknown as Bun.Server<DevSocketsData>, readable, owned)
      return answer === undefined ? null : answer === null ? undefined : answer
    },
    websocket: {
      open: (ws) => (isHamurSocket(ws) ? parts.websocket.open?.(asHamurSocket(ws)) : undefined),
      message: (ws, message) => (isHamurSocket(ws) ? parts.websocket.message?.(asHamurSocket(ws), message) : undefined),
      close: (ws, code, reason) =>
        isHamurSocket(ws) ? parts.websocket.close?.(asHamurSocket(ws), code, reason) : undefined,
    },
    close: () => {
      closed = true
      return parts.close()
    },
  }
}
