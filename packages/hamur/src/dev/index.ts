import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { watch } from "node:fs"
import { rm } from "node:fs/promises"
import { basename, dirname, join, relative, resolve, sep } from "node:path"
import { loadedFromDotenv, readModeDotenv } from "../config/dotenv.ts"
import { sourceDirs } from "../build/layers.ts"
import { reportVersionWarnings } from "../build/peers.ts"
import { CONFIG_FILE_NAMES, loadConfig } from "../config/load.ts"
import { buildLogger, fromWire, setBuildLogLevel, type WireLogRecord } from "../log/index.ts"
import { usesToJson } from "../kit/module.ts"
import { openUrl } from "../cli/open.ts"
import { qrMatrix } from "../cli/qr.ts"
import { createAppKey, DEV_KEY_ENV } from "../server/crypto/app-key.ts"
import { devBunfigDefines, writeDevBunfig } from "./bunfig.ts"
import { devCertificateNames, ensureDevCertificate } from "./cert.ts"
import { inUse, isWildcardHost, networkUrls } from "./listen.ts"
import { CLEAR_TERMINAL, openTarget } from "./shortcuts.ts"
import { devCertDir, usesDevCertificate } from "./tls.ts"
import { devKeyWarnedFile } from "./ssr.ts"
import { completeDevLock, removeDevLock, takeDevLock, type DevLock } from "./lock.ts"
import { cpuProfArgs } from "../cli/cpu-prof.ts"
import {
  createDevToken,
  DEPENDENCY_FILES,
  DEV_MCP_PATH,
  DEV_TOKEN_ENV,
  dotenvFiles,
  RESTART_EXIT_CODE,
  RUNNER_ENV,
  runnerReader,
  type RunnerOptions,
  type RunnerReport,
} from "./runner-protocol.ts"

const RUNNER = join(import.meta.dir, "runner.ts")
/** How long a stopped runner has to close before it is killed, so a stop always ends. */
const STOP_GRACE_MS = 5_000

const PROTOCOLS_NOTICE =
  "server.http2 and server.http3 apply to the built server; hamur dev serves HTTP/1.1 (try them with hamur preview and devServer.https)"

/** One dev session: `ready` is the `Local:` URL of the first runner that serves, `exited` the session's exit code once it ends. */
export interface DevSession {
  ready: Promise<string>
  exited: Promise<number>
  stop(): void
}

/** A runner's record, written as the supervisor's own so the CLI's sinks (the `log` and `diagnostic` records of `jsonl`) see it. */
export function replay(wire: WireLogRecord): void {
  const { err, bindings, fields } = fromWire(wire)
  const logger = buildLogger().child(bindings)
  // The runner applied its own level; the supervisor's must not filter a second time.
  const level = setBuildLogLevel("trace")
  try {
    if (err !== undefined) logger[wire.level](err, wire.msg, fields)
    else logger[wire.level](wire.msg, fields)
  } finally {
    setBuildLogLevel(level)
  }
}

/** `hamur dev`: the session until it ends, stopped by SIGINT or SIGTERM. `stdout` is the runner's (see `devSession`). */
export async function startDev(
  options: RunnerOptions,
  stdout: "inherit" | 2 = "inherit",
  onReady?: (url: string) => void,
): Promise<number> {
  reportVersionWarnings(options.rootDir)
  const session = devSession(options, stdout)
  if (onReady) void session.ready.then(onReady, () => {})
  const stop = () => session.stop()
  process.on("SIGINT", stop)
  process.on("SIGTERM", stop)
  try {
    return await session.exited
  } finally {
    process.off("SIGINT", stop)
    process.off("SIGTERM", stop)
  }
}

/**
 * `Bun.serve` takes dev-bundler plugins only from bunfig `[serve.static]`, read at process start, so the dev
 * server runs in a child `bun --config=.hamur/dev/bunfig.toml` process; it exits with 75 to be restarted.
 * `stdout` is the runner's: the terminal's, or the CLI's stderr when stdout holds a format's records.
 */
export function devSession(options: RunnerOptions, stdout: "inherit" | 2 = "inherit"): DevSession {
  let child: Bun.Subprocess | undefined
  let stopping = false
  let wake: (() => void) | undefined
  let url: string | undefined
  let failure: string | undefined
  let served!: (url: string) => void
  let refused!: (error: unknown) => void
  const ready = new Promise<string>((resolve, reject) => {
    served = resolve
    refused = reject
  })
  ready.catch(() => {})
  const stop = () => {
    stopping = true
    wake?.()
    const runner = child
    if (!runner || runner.exitCode !== null || runner.signalCode !== null) return
    runner.kill("SIGTERM")
    const timer = setTimeout(() => runner.kill("SIGKILL"), STOP_GRACE_MS)
    void runner.exited.then(() => clearTimeout(timer))
  }
  let opens: string | false = false
  let base = "/"
  let mcp = true
  let lock: { dir: string; held: DevLock } | undefined
  let httpsNotice: string | undefined
  let protocolsNotice: string | undefined
  let brkSpawned = false
  const onReport = (report: RunnerReport) => {
    if ("log" in report) replay(report.log)
    else if ("brkSpawned" in report) brkSpawned = true
    else if ("failed" in report) {
      failure = report.failed
      if (url === undefined) refused(new Error(report.failed))
    } else if (url === undefined) {
      served((url = report.ready))
      if (lock) void completeLock(lock, report.ready)
      if (httpsNotice !== undefined) buildLogger("hamur").info(httpsNotice)
      if (protocolsNotice !== undefined) buildLogger("hamur").info(protocolsNotice)
      if (opens !== false) openUrl(openTarget(report.ready, base, opens))
    }
  }

  /** The URL, port and dev MCP endpoint, once the first runner serves; a restart keeps them. */
  const completeLock = async (taken: { dir: string; held: DevLock }, ready: string): Promise<void> => {
    const served = new URL(ready)
    const port = Number(served.port) || (served.protocol === "https:" ? 443 : 80)
    taken.held = {
      ...taken.held,
      url: new URL(base, served).href,
      port,
      ...(mcp ? { mcp: new URL(base.replace(/\/$/, "") + DEV_MCP_PATH, served).href } : {}),
    }
    await completeDevLock(taken.dir, taken.held).catch((error: unknown) =>
      buildLogger("hamur").warn(
        `Could not write the dev lock: ${error instanceof Error ? error.message : String(error)}`,
      ),
    )
  }

  const supervise = async (): Promise<number> => {
    const rootDir = resolve(options.rootDir)
    // Bun never overrides a set variable, so the runner, which starts in rootDir, reads rootDir's dotenv files fresh only without these.
    const env: Record<string, string | undefined> = { ...process.env }
    for (const [key, value] of Object.entries(await loadedFromDotenv(process.env, process.cwd()))) {
      if (env[key] === value) delete env[key]
    }
    const flags = {
      configFile: options.configFile,
      set: options.set,
      logLevel: options.logLevel,
      debug: options.debug,
      command: options.command,
    }
    const initial = await loadConfig({
      rootDir,
      dev: true,
      dotenv: options.dotenv,
      mode: options.mode,
      overrides: options.overrides,
      ...flags,
    })
    const runnerUses =
      options.overrides?.use === undefined ? undefined : await usesToJson(options.overrides.use, "overrides.use")
    const taken = await takeDevLock(initial.buildDir)
    if ("held" in taken) {
      failure =
        taken.held.url === undefined
          ? `already starting (pid ${taken.held.pid})`
          : `already running at ${taken.held.url}`
      process.stdout.write(failure + "\n")
      return 0
    }
    lock = { dir: initial.buildDir, held: taken.taken }
    if (options.qr) {
      const host = options.host ?? initial.devServer.host
      if (!isWildcardHost(host))
        throw new DiagnosticError(
          "HAMUR_E1312",
          diagnostic("HAMUR_E1312", {
            problem: `needs a wildcard host; pass --host or set devServer.host to "0.0.0.0"`,
          }),
        )
      const [network] = networkUrls(
        options.https || initial.devServer.https ? "https:" : "http:",
        options.port ?? initial.devServer.port,
      )
      if (network === undefined)
        throw new DiagnosticError(
          "HAMUR_E1312",
          diagnostic("HAMUR_E1312", { problem: "found no network address to encode" }),
        )
      qrMatrix(network)
    }
    if (options.inspect && inUse(options.inspect.port))
      throw new DiagnosticError("HAMUR_E1313", diagnostic("HAMUR_E1313", { port: options.inspect.port }))
    const devDir = join(initial.buildDir, "dev")
    const restartNames = new Set([
      ...(options.configFile === undefined ? CONFIG_FILE_NAMES : []),
      "bunfig.toml",
      ...DEPENDENCY_FILES,
      ...[...dotenvFiles(rootDir, options.dotenv, options.mode)]
        .filter((file) => dirname(file) === rootDir)
        .map((file) => basename(file)),
    ])
    const restartDirs = new Map<string, Set<string>>([[rootDir, restartNames]])
    for (const { srcDir } of sourceDirs(initial))
      restartDirs.set(srcDir, new Set([...(restartDirs.get(srcDir) ?? []), "env.ts"]))
    if (options.configFile !== undefined) {
      const configFile = resolve(rootDir, options.configFile)
      restartDirs.set(
        dirname(configFile),
        new Set([...(restartDirs.get(dirname(configFile)) ?? []), basename(configFile)]),
      )
    }

    const devKey = createAppKey()
    const devToken = createDevToken()
    await rm(devKeyWarnedFile(devDir), { force: true })
    let watchers: ReturnType<typeof watch>[] | undefined
    let saves = 0
    const watchRestartFiles = () => {
      watchers ??= [...restartDirs].flatMap(([dir, names]) => {
        try {
          return [
            watch(dir, (_event, name) => {
              if (!name || !names.has(String(name))) return
              saves++
              wake?.()
            }),
          ]
        } catch {
          return []
        }
      })
    }

    try {
      let restarted = false
      let spawnedAt = 0
      while (true) {
        let code: number
        try {
          spawnedAt = saves
          failure = undefined
          if (
            restarted &&
            options.clearScreen &&
            (options.format ?? "text") === "text" &&
            runnerReader(options) === "terminal"
          )
            process.stdout.write(CLEAR_TERMINAL)
          const config = await loadConfig({
            rootDir,
            dev: true,
            dotenv: options.dotenv,
            mode: options.mode,
            overrides: options.overrides,
            ...flags,
          })
          opens = options.open ?? config.devServer.open
          base = config.app.baseURL
          mcp = config.devServer.mcp
          if (config.server.http2 === true || config.server.http3 === true) protocolsNotice = PROTOCOLS_NOTICE
          else protocolsNotice = undefined
          if (usesDevCertificate(config.devServer.https, options.https)) {
            const certDir = devCertDir(config.buildDir)
            await ensureDevCertificate({
              dir: certDir,
              names: devCertificateNames(options.host ?? config.devServer.host),
            })
            httpsNotice ??=
              "HTTPS with a self-signed certificate; the browser warns until you trust " +
              relative(rootDir, join(certDir, "cert.pem")).split(sep).join("/")
          }
          // The runner reads rootDir's dotenv files fresh at its start; the static values its client bundle inlines must match them.
          const modeFiles = options.mode === undefined ? {} : await readModeDotenv(rootDir, options.mode)
          const source = { ...process.env, ...(await loadedFromDotenv(env, rootDir)), ...modeFiles, ...env }
          const { file: bunfig } = await writeDevBunfig(rootDir, devDir, await devBunfigDefines(config, source))
          // `port: 0` picks a port once; a restarted runner keeps it, so the session's URL stays the same.
          const port = options.port === 0 && url !== undefined ? Number(new URL(url).port) : options.port
          const inspect = options.inspect && brkSpawned ? { ...options.inspect, brk: false } : options.inspect
          if (stopping) return 0
          child = Bun.spawn([process.execPath, ...cpuProfArgs(options.cpuProf), `--config=${bunfig}`, RUNNER], {
            cwd: rootDir,
            env: {
              ...env,
              [DEV_KEY_ENV]: devKey,
              [DEV_TOKEN_ENV]: devToken,
              [RUNNER_ENV]: JSON.stringify({
                ...options,
                ...(runnerUses === undefined ? {} : { overrides: { ...options.overrides, use: runnerUses } }),
                rootDir,
                port,
                inspect,
              }),
            },
            stdio: ["inherit", stdout, "inherit"],
            ipc: onReport,
          })
          code = await child.exited
        } catch (error) {
          if (!restarted || url === undefined) throw error
          buildLogger("hamur").error(`${error instanceof Error ? error.message : error}`)
          code = 1
        }
        if (stopping) return 0
        if (code === RESTART_EXIT_CODE) {
          restarted = true
          watchRestartFiles()
          continue
        }
        if (!restarted || code === 0) return code
        // A session that never served has no page to fix it from: its failed start ends it, as the first start's does.
        if (url === undefined) return code
        // Watching starts before the message: whoever reads it may save at once, and a save made before the watch exists is lost.
        watchRestartFiles()
        buildLogger("hamur").error(
          `The dev server stopped (exit ${code}); fix the error and save hamur.config.*, bunfig.toml, .env or app/env.ts to restart`,
        )
        // A save made while the runner was starting (it crashed on the half-written file) must not be lost.
        if (saves === spawnedAt) await new Promise<void>((done) => (wake = () => ((wake = undefined), done())))
        if (stopping) return 0
      }
    } finally {
      for (const watcher of watchers ?? []) watcher.close()
    }
  }

  const release = async () => {
    if (lock) await removeDevLock(lock.dir, lock.held).catch(() => {})
  }
  const exited = supervise()
    .finally(release)
    .then(
      (code) => {
        if (url === undefined) refused(new Error(failure ?? `The dev server exited with code ${code} before it served`))
        return code
      },
      (error: unknown) => {
        refused(error)
        throw error
      },
    )
  return { ready, exited, stop }
}
