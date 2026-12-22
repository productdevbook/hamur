import { DiagnosticError, diagnostic, type DiagnosticCode } from "../shared/diagnostics/index.ts"
import { watch, type FSWatcher } from "node:fs"
import { rm, stat } from "node:fs/promises"
import { join, relative, resolve, sep } from "node:path"
import { loadedFromDotenv } from "../config/dotenv.ts"
import { ConfigError } from "../config/errors.ts"
import { reportVersionWarnings } from "../build/peers.ts"
import { buildLogger, fromWire, setBuildLogLevel, type WireLogRecord } from "../log/index.ts"
import { openUrl } from "../cli/open.ts"
import { qrMatrix } from "../cli/qr.ts"
import { createAppKey, DEV_KEY_ENV } from "../server/crypto/app-key.ts"
import { devBunfigFile, keptDevBunfig, saveDevBunfig, type DevBunfig } from "./bunfig.ts"
import { inUse, isWildcardHost, networkUrls } from "./listen.ts"
import { CLEAR_TERMINAL, openTarget } from "./shortcuts.ts"
import { devCertDir } from "./tls.ts"
import { completeDevLock, removeDevLock, takeDevLock, type DevLock } from "./lock.ts"
import { cpuProfArgs, dropProfiles } from "../cli/cpu-prof.ts"
import {
  createDevToken,
  DEV_MCP_PATH,
  DEV_TOKEN_ENV,
  devKeyWarnedFile,
  RESTART_EXIT_CODE,
  RUNNER_ENV,
  runnerReader,
  type DevPlan,
  type RunnerOptions,
  type RunnerReport,
  type RunnerStart,
  type StartFailure,
  type SupervisorAnswer,
} from "./runner-protocol.ts"
import { baseline, changedSince, fileStamps, sameStamps, type FileStamps } from "./stamps.ts"
import { askToStop } from "./stop.ts"

const START = join(import.meta.dir, "start.ts")
/** How long a stopped runner has to close before it is killed, so a stop always ends. */
const STOP_GRACE_MS = 5_000
/** Processes of one start: a config that changes a file it reads, or a define, at each evaluation never settles. */
const MAX_TRIES = 3
/** Starts that fail in a row, each with a file changed meanwhile, before the next one waits for a save. */
const MAX_RETRIES = 3

const PROTOCOLS_NOTICE =
  "server.http2 and server.http3 apply to the built server; hamur dev serves HTTP/1.1 (try them with hamur preview and devServer.https)"

/** Ends a runner by its own exit, so what its config and modules started ends with it. */
async function end(runner: Bun.Subprocess): Promise<void> {
  if (runner.exitCode !== null || runner.signalCode !== null) return
  askToStop(runner)
  const timer = setTimeout(() => runner.kill("SIGKILL"), STOP_GRACE_MS)
  await runner.exited
  clearTimeout(timer)
}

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

/** The coded error of a runner's start, made again from its report. */
class StartError extends ConfigError {
  constructor(code: string, text: string, at: string | undefined) {
    super(code as DiagnosticCode, text, { at })
  }
}

function errorOf({ message, code, text, at, stack }: StartFailure): Error {
  const error = code === undefined || text === undefined ? new Error(message) : new StartError(code, text, at)
  if (stack !== undefined) error.stack = stack
  return error
}

/** The checks of `--qr` and `--inspect`, made once, before the first runner serves. */
function checkFlags(options: RunnerOptions, plan: DevPlan): void {
  if (options.qr) {
    if (!isWildcardHost(plan.host))
      throw new DiagnosticError(
        "HAMUR_E1312",
        diagnostic("HAMUR_E1312", {
          problem: `needs a wildcard host; pass --host or set devServer.host to "0.0.0.0"`,
        }),
      )
    const [network] = networkUrls(plan.https ? "https:" : "http:", plan.port)
    if (network === undefined)
      throw new DiagnosticError(
        "HAMUR_E1312",
        diagnostic("HAMUR_E1312", { problem: "found no network address to encode" }),
      )
    qrMatrix(network)
  }
  if (options.inspect && inUse(options.inspect.port))
    throw new DiagnosticError("HAMUR_E1313", diagnostic("HAMUR_E1313", { port: options.inspect.port }))
}

/**
 * `Bun.serve` takes dev-bundler plugins only from bunfig `[serve.static]`, read at process start, so the dev
 * server runs in a child `bun --config=.hamur/dev/bunfig.toml` process; it exits with 75 to be restarted.
 * The child evaluates the config and reports a plan; one started with another bunfig than its plan's is started again, until
 * two in a row read the same files, as a define may differ at each evaluation, or `MAX_TRIES` ran.
 * `stdout` is the runner's: the terminal's, or the CLI's stderr when stdout holds a format's records.
 * `options.overrides.use` is the JSON of `usesToJson`.
 */
export function devSession(options: RunnerOptions, stdout: "inherit" | 2 = "inherit"): DevSession {
  const rootDir = resolve(options.rootDir)
  let child: Bun.Subprocess | undefined
  /** `child` has its `"go"`. */
  let running = false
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
    if (child) void end(child)
  }
  let plan: DevPlan | undefined
  let lock: { dir: string; held: DevLock } | undefined
  let completing = Promise.resolve()
  let brkSpawned = false

  const onReady = (report: string, { baseURL, certificate, buildDir, builtProtocols, mcp, open }: DevPlan) => {
    if (lock) completing = completeLock(lock, report, baseURL, mcp)
    if (url !== undefined) return
    served((url = report))
    if (certificate)
      buildLogger("hamur").info(
        "HTTPS with a self-signed certificate; the browser warns until you trust " +
          relative(rootDir, join(devCertDir(buildDir), "cert.pem"))
            .split(sep)
            .join("/"),
      )
    if (builtProtocols) buildLogger("hamur").info(PROTOCOLS_NOTICE)
    const opens = options.open ?? open
    if (opens !== false) openUrl(openTarget(report, baseURL, opens))
  }

  const onReport = (report: RunnerReport) => {
    if ("log" in report) replay(report.log)
    else if ("brkSpawned" in report) brkSpawned = true
    else if ("failed" in report) {
      failure = report.failed.message
      if (url === undefined) refused(errorOf(report.failed))
    } else if ("ready" in report && plan) onReady(report.ready, plan)
  }

  /** The URL, port and dev MCP endpoint of a runner that serves, written when a restart changed them too. */
  const completeLock = async (
    taken: { dir: string; held: DevLock },
    ready: string,
    baseURL: string,
    mcp: boolean,
  ): Promise<void> => {
    const served = new URL(ready)
    const next: DevLock = {
      ...taken.held,
      url: new URL(baseURL, served).href,
      port: Number(served.port) || (served.protocol === "https:" ? 443 : 80),
      mcp: mcp ? new URL(baseURL.replace(/\/$/, "") + DEV_MCP_PATH, served).href : undefined,
    }
    if (next.url === taken.held.url && next.mcp === taken.held.mcp) return
    taken.held = next
    await completeDevLock(taken.dir, next).catch((error: unknown) =>
      buildLogger("hamur").warn(
        `Could not write the dev lock: ${error instanceof Error ? error.message : String(error)}`,
      ),
    )
  }

  const release = async () => {
    await completing
    if (lock) await removeDevLock(lock.dir, lock.held).catch(() => {})
  }

  /** Holds the lock of `buildDir`, given up only once the next one is taken; the line to print when another `hamur dev` has it. */
  const holdLock = async (buildDir: string): Promise<string | undefined> => {
    if (lock?.dir === buildDir) return undefined
    const taken = await takeDevLock(buildDir)
    if ("held" in taken)
      return taken.held.url === undefined
        ? `already starting (pid ${taken.held.pid})`
        : `already running at ${taken.held.url}`
    await release()
    lock = { dir: buildDir, held: taken.taken }
    await rm(devKeyWarnedFile(join(buildDir, "dev")), { force: true })
    return undefined
  }

  let saves = 0
  const watchers = new Map<string, FSWatcher>()
  let watching = false
  const watchRestartFiles = () => {
    watching = true
    const dirs = plan?.restartOn ?? {}
    for (const dir of Object.keys(dirs)) {
      if (watchers.has(dir)) continue
      try {
        watchers.set(
          dir,
          watch(dir, (_event, name) => {
            if (!name || !plan?.restartOn[dir]?.includes(String(name))) return
            saves++
            wake?.()
          }),
        )
      } catch {}
    }
    for (const [dir, watcher] of watchers) {
      if (Object.hasOwn(dirs, dir)) continue
      watcher.close()
      watchers.delete(dir)
    }
  }

  const supervise = async (): Promise<number> => {
    // Bun never overrides a set variable, so the runner, which starts in rootDir, reads rootDir's dotenv files fresh only without these.
    const env: Record<string, string | undefined> = { ...process.env }
    for (const [key, value] of Object.entries(await loadedFromDotenv(process.env, process.cwd()))) {
      if (env[key] === value) delete env[key]
    }
    env[DEV_KEY_ENV] = createAppKey()
    env[DEV_TOKEN_ENV] = createDevToken()
    // A root that is no directory is reported by the config's own check, from a process that can start.
    const cwd = await stat(rootDir).then(
      (info) => (info.isDirectory() ? rootDir : process.cwd()),
      () => process.cwd(),
    )
    let bunfig: DevBunfig | undefined = await keptDevBunfig(rootDir)
    let checked = false
    /** The files of the last child, as they were before it started. */
    let files: FileStamps = {}

    /** Starts the process that plans; `planned` is `undefined` when it ended with no report. */
    const spawn = () => {
      // `port: 0` picks a port once; a restarted runner keeps it, so the session's URL stays the same.
      const port = options.port === 0 && url !== undefined ? Number(new URL(url).port) : options.port
      const inspect = options.inspect && brkSpawned ? { ...options.inspect, brk: false } : options.inspect
      const { promise: planned, resolve: settle } = Promise.withResolvers<DevPlan | StartFailure | undefined>()
      running = false
      const since = Date.now()
      const spawned = Bun.spawn(
        [process.execPath, ...cpuProfArgs(options.cpuProf), ...(bunfig ? [`--config=${bunfig.file}`] : []), START],
        {
          cwd,
          env: {
            ...env,
            [RUNNER_ENV]: JSON.stringify({ ...options, rootDir, port, inspect, files } satisfies RunnerStart),
          },
          stdio: ["inherit", stdout, "inherit"],
          ipc: (report: RunnerReport) => {
            if ("plan" in report) settle(report.plan)
            else if ("failed" in report && !running) settle(report.failed)
            else onReport(report)
          },
        },
      )
      child = spawned
      void spawned.exited.then(() => settle(undefined))
      return { spawned, planned, since }
    }

    /** One start, of up to `MAX_TRIES` processes: its exit code. */
    const start = async (): Promise<number> => {
      let before: FileStamps | undefined
      for (let tries = 1; ; tries++) {
        if (lock && bunfig) await saveDevBunfig(bunfig)
        files = await baseline({ ...options, rootDir }, files)
        if (stopping) return 0
        const { spawned, planned, since } = spawn()
        try {
          const answer = await planned
          if (answer === undefined) return await spawned.exited
          if ("message" in answer) throw errorOf(answer)
          plan = answer
          files = answer.files
          if (answer.logLevel !== undefined) setBuildLogLevel(answer.logLevel)
          if (watching) watchRestartFiles()
          const first = lock === undefined
          const other = await holdLock(answer.buildDir)
          if (other !== undefined) {
            failure = other
            if (first) process.stdout.write(other + "\n")
            else buildLogger("hamur").error(other)
            return first ? 0 : 1
          }
          if (!checked) checkFlags(options, answer)
          checked = true
          const next = { file: devBunfigFile(answer.buildDir), text: answer.bunfig }
          const suits =
            (bunfig?.file === next.file && bunfig.text === next.text) ||
            (before !== undefined && sameStamps(before, answer.files))
          const now = await fileStamps(Object.keys(answer.files))
          bunfig = next
          before = answer.files
          if (tries < MAX_TRIES && !(suits && sameStamps(answer.files, now))) continue
          files = now
          await saveDevBunfig(next)
          if (answer.certificate) {
            const { devCertificateNames, ensureDevCertificate } = await import("./cert.ts")
            await ensureDevCertificate({ dir: devCertDir(answer.buildDir), names: devCertificateNames(answer.host) })
          }
          if (stopping) return 0
          running = true
          spawned.send({ go: files } satisfies SupervisorAnswer)
          return await spawned.exited
        } finally {
          if (!running) {
            await end(spawned)
            if (options.cpuProf) await dropProfiles(options.cpuProf, spawned.pid, since)
          }
        }
      }
    }

    try {
      let restarted = false
      let retries = 0
      while (true) {
        failure = undefined
        if (
          restarted &&
          options.clearScreen &&
          (options.format ?? "text") === "text" &&
          runnerReader(options) === "terminal"
        )
          process.stdout.write(CLEAR_TERMINAL)
        let code: number
        try {
          code = await start()
        } catch (error) {
          if (!restarted || url === undefined) throw error
          buildLogger("hamur").error(`${error instanceof Error ? error.message : error}`)
          code = 1
        }
        if (stopping) return 0
        if (code === RESTART_EXIT_CODE) {
          restarted = true
          retries = 0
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
        const seen = saves
        const missed = (await changedSince(files)).length > 0
        if (missed && ++retries < MAX_RETRIES) continue
        retries = 0
        if (saves === seen && !stopping) await new Promise<void>((done) => (wake = () => ((wake = undefined), done())))
        if (stopping) return 0
      }
    } finally {
      for (const watcher of watchers.values()) watcher.close()
    }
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
