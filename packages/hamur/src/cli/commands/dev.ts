import { randomUUID } from "node:crypto"
import { closeSync, mkdirSync, openSync, renameSync, rmSync } from "node:fs"
import { stat } from "node:fs/promises"
import { join, resolve } from "node:path"
import type { ConfigFlags } from "../../config/load.ts"
import { shownPath } from "../../config/errors.ts"
import { openPathFlag } from "../open.ts"
import { startDev } from "../../dev/index.ts"
import { DEV_LOG, isLive, liveDevLock, portOpen, readDevLock, removeDevLock } from "../../dev/lock.ts"
import type { DevInspector } from "../../dev/runner-protocol.ts"
import { CliError, defineCommand, type OptionValues } from "../types.ts"
import type { Output } from "../output.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const BIN = join(import.meta.dir, "../../../bin/hamur.ts")
const START_MS = 60_000
const STOP_MS = 10_000
const POLL_MS = 100
const LOG_LINES = 50
const FAILED_LINES = 20
const SUBCOMMANDS = new Set(["status", "logs", "stop"])
/** The `hamur dev` options a `--background` start passes on to the server it starts. */
const PASSED = ["port", "host", "dotenv", "mode", "open", "qr", "https", "clear-screen", "inspect", "debug"] as const

const devOptions = {
  port: { type: "string" },
  host: { type: "string" },
  dotenv: { type: "string" },
  mode: { type: "string" },
  open: { type: "string" },
  qr: { type: "boolean" },
  https: { type: "boolean" },
  "clear-screen": { type: "boolean" },
  inspect: { type: "string" },
  "inspect-brk": { type: "string" },
  debug: { type: "boolean" },
  background: { type: "boolean" },
  follow: { type: "boolean", short: "f" },
  lines: { type: "string", short: "n" },
} as const

type Values = OptionValues<typeof devOptions>

async function buildDirOf(
  root: string,
  config: ConfigFlags,
  values: Values,
): Promise<{ rootDir: string; buildDir: string }> {
  const { loadConfig } = await import("../../config/load.ts")
  const loaded = await loadConfig({
    rootDir: root,
    dev: true,
    dotenv: values.dotenv,
    mode: values.mode,
    ...config,
  })
  return { rootDir: loaded.rootDir, buildDir: loaded.buildDir }
}

function lastLines(text: string, count: number): string[] {
  const lines = text.split(/\r?\n/)
  if (lines.at(-1) === "") lines.pop()
  return lines.slice(-count)
}

/** `hamur dev logs -f`: what is appended, line by line, until SIGINT; a log a new start replaced or truncated is read from its top. */
async function follow(file: string, from: { ino: number; offset: number }, out: Output): Promise<void> {
  let { ino, offset } = from
  let partial = ""
  let stopped = false
  const stop = () => void (stopped = true)
  process.once("SIGINT", stop)
  try {
    while (!stopped) {
      const info = await stat(file).catch(() => undefined)
      const size = info?.size ?? 0
      if (info?.ino !== ino || size < offset) {
        ino = info?.ino ?? 0
        offset = 0
        partial = ""
      }
      if (size > offset) {
        const text = partial + (await Bun.file(file).slice(offset, size).text())
        offset = size
        const lines = text.split(/\r?\n/)
        partial = lines.pop() ?? ""
        for (const line of lines) out.line(line)
      }
      await Bun.sleep(250)
    }
  } finally {
    process.off("SIGINT", stop)
  }
}

/** `hamur dev status`, `logs` and `stop`, which read the dev lock and make no request. */
async function subcommand(
  name: string,
  root: string,
  config: ConfigFlags,
  values: Values,
  out: Output,
): Promise<number> {
  const { rootDir, buildDir } = await buildDirOf(root, config, values)
  if (name === "logs") {
    if (values.follow === true) out.stream()
    const lines = values.lines
    if (lines !== undefined && (!/^\d+$/.test(lines) || Number(lines) < 1))
      throw new CliError("HAMUR_E0213", diagnostic("HAMUR_E0213", { value: JSON.stringify(lines) }))
    const file = join(buildDir, DEV_LOG)
    const log = Bun.file(file)
    if (!(await log.exists()))
      throw new CliError("HAMUR_E0212", diagnostic("HAMUR_E0212", { log: shownPath(rootDir, file) }))
    const { ino } = await stat(file)
    const text = await log.text()
    for (const line of lastLines(text, lines === undefined ? LOG_LINES : Number(lines))) out.line(line)
    if (values.follow === true) await follow(file, { ino, offset: Buffer.byteLength(text) }, out)
    return 0
  }
  const lock = await liveDevLock(buildDir)
  if (name === "status") {
    let line: string
    if (!lock) {
      out.result({ state: "not-running" })
      line = "not running"
    } else if (lock.url === undefined) {
      out.result({ state: "starting", pid: lock.pid })
      line = `starting (pid ${lock.pid})`
    } else if (await portOpen(lock)) {
      out.result({ state: "running", url: lock.url, pid: lock.pid })
      line = `running at ${lock.url}`
    } else {
      out.result({ state: "restarting", url: lock.url, pid: lock.pid })
      line = `restarting at ${lock.url} (pid ${lock.pid})`
    }
    out.summary(line)
    out.detail(line)
    return lock?.url === undefined ? 1 : 0
  }
  if (!lock) {
    out.line("not running")
    return 0
  }
  if (lock.pid === 1) throw new CliError("HAMUR_E0290", diagnostic("HAMUR_E0290", {}))
  try {
    process.kill(lock.pid, "SIGTERM")
  } catch {}
  const deadline = Date.now() + STOP_MS
  while (Date.now() < deadline && (isLive(lock) || (await portOpen(lock)))) await Bun.sleep(POLL_MS)
  if (isLive(lock)) {
    try {
      process.kill(lock.pid, "SIGKILL")
    } catch {}
  }
  await removeDevLock(buildDir, lock)
  out.line(`stopped hamur dev (pid ${lock.pid})`)
  return 0
}

/** `--background`: the same command, detached, its output in `<buildDir>/dev.log`; returns once the dev lock has its URL. */
async function background(root: string, config: ConfigFlags, values: Values, out: Output): Promise<number> {
  if (values["inspect-brk"] !== undefined) throw new CliError("HAMUR_E0209", diagnostic("HAMUR_E0209", {}))
  const rootDir = resolve(root)
  // A config that does not load still starts the server, whose log then shows the error.
  const buildDir = await buildDirOf(root, config, values).then(
    ({ buildDir }) => buildDir,
    () => join(rootDir, ".hamur"),
  )
  const running = await liveDevLock(buildDir)
  if (running) {
    out.line(running.url === undefined ? `already starting (pid ${running.pid})` : `already running at ${running.url}`)
    return 0
  }
  const file = join(buildDir, DEV_LOG)
  const shown = shownPath(rootDir, file)
  const args = PASSED.flatMap((key) => {
    const value = values[key]
    if (value === undefined || value === false) return []
    if (value === true) return [`--${key}`]
    return [`--${key}=${value}`]
  })
  if (config.configFile !== undefined) args.push(`--config=${config.configFile}`)
  for (const entry of config.set ?? []) args.push(`--set=${entry}`)
  if (config.logLevel !== undefined) args.push(`--log-level=${config.logLevel}`)
  mkdirSync(buildDir, { recursive: true })
  // The output goes to a file of its own until the child holds the lock, so a start that loses a race never truncates the log of the server that won.
  const pending = join(buildDir, `${DEV_LOG}.${randomUUID()}.tmp`)
  const fd = openSync(pending, "w")
  let child: Bun.Subprocess
  try {
    child = Bun.spawn([process.execPath, BIN, "dev", rootDir, "--format", "text", ...args], {
      cwd: process.cwd(),
      env: process.env,
      detached: true,
      stdin: "ignore",
      stdout: fd,
      stderr: fd,
    })
  } finally {
    closeSync(fd)
  }
  child.unref()
  let placed = false
  const place = () => {
    if (placed) return
    renameSync(pending, file)
    placed = true
  }
  /** The server another `hamur dev` holds the lock for, reported as a second `hamur dev` reports it; `false` when none does. */
  const heldByOther = async (): Promise<boolean> => {
    const other = await liveDevLock(buildDir)
    if (!other || other.pid === child.pid) return false
    if (!placed) rmSync(pending, { force: true })
    out.line(other.url === undefined ? `already starting (pid ${other.pid})` : `already running at ${other.url}`)
    return true
  }
  const deadline = Date.now() + START_MS
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      if (await heldByOther()) return 0
      place()
      for (const line of lastLines(await Bun.file(file).text(), FAILED_LINES)) out.line(line)
      throw new CliError("HAMUR_E0210", diagnostic("HAMUR_E0210", { code: String(child.exitCode), log: shown }))
    }
    const lock = await readDevLock(buildDir)
    if (lock?.pid === child.pid) {
      place()
      if (lock.url !== undefined) {
        out.line(`[hamur] Local: ${lock.url}`)
        if (lock.mcp !== undefined) out.line(`[hamur] Dev MCP: ${lock.mcp}`)
        out.line(`[hamur] Log: ${shown}`)
        return 0
      }
    }
    await Bun.sleep(POLL_MS)
  }
  child.kill("SIGTERM")
  await Promise.race([child.exited, Bun.sleep(STOP_MS)])
  if (child.exitCode === null) child.kill("SIGKILL")
  if (!(await heldByOther())) place()
  throw new CliError("HAMUR_E0211", diagnostic("HAMUR_E0211", { seconds: START_MS / 1000, log: shown }))
}

/** `--inspect[=<[host:]port>]` or `--inspect-brk[=<[host:]port>]`; the CLI turns a bare flag into `=127.0.0.1:9229`. */
export function inspectFlag(values: Pick<Values, "inspect" | "inspect-brk">): DevInspector | undefined {
  const plain = values.inspect
  const brk = values["inspect-brk"]
  if (plain !== undefined && brk !== undefined) throw new CliError("HAMUR_E0187", diagnostic("HAMUR_E0187", {}))
  const value = plain ?? brk
  if (value === undefined) return undefined
  const flag = plain === undefined ? "--inspect-brk" : "--inspect"
  const bracketed = /^\[([^\]]*)\](?::(.*))?$/.exec(value)
  if (!bracketed && value.split(":").length > 2)
    throw new CliError("HAMUR_E0188", diagnostic("HAMUR_E0188", { flag, value: JSON.stringify(value) }))
  const colon = value.lastIndexOf(":")
  const portText = bracketed ? (bracketed[2] ?? "") : colon < 0 ? value : value.slice(colon + 1)
  const host = bracketed ? bracketed[1]! : colon < 0 ? "" : value.slice(0, colon)
  const port = Number(portText)
  if (!/^\d+$/.test(portText) || port < 1 || port > 65535)
    throw new CliError("HAMUR_E0189", diagnostic("HAMUR_E0189", { flag, portText: JSON.stringify(portText) }))
  return { host: host || "127.0.0.1", port, brk: brk !== undefined }
}

export const dev = defineCommand({
  usage:
    "hamur dev [root] [--port <n>] [--host <name>] [--dotenv <file>] [--mode <name>] [--open[=<path>]] [--qr] [--https] [--clear-screen] [--inspect[=<[host:]port>]] [--inspect-brk[=<[host:]port>]] [--background] [--debug]\n       hamur dev status [root]\n       hamur dev logs [root] [-f] [-n <count>]\n       hamur dev stop [root]",
  positional: "root",
  positionals: 2,
  subcommands: [...SUBCOMMANDS],
  rootOf: ([first, second]) => (first !== undefined && SUBCOMMANDS.has(first) ? second : first),
  loadsConfig: true,
  profiles: true,
  options: devOptions,
  async run({ root, positionals, values, debug, config, cpuProf, out }) {
    const [first, second] = positionals
    if (first !== undefined && SUBCOMMANDS.has(first)) return subcommand(first, second ?? ".", config, values, out)
    if (second !== undefined) throw new CliError("HAMUR_E0068", diagnostic("HAMUR_E0068", { argument: second }))
    if (values.background === true) return background(root, config, values, out)
    const port = values.port === undefined ? undefined : Number(values.port)
    if (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65535))
      throw new CliError("HAMUR_E0101", diagnostic("HAMUR_E0101", { flag: "port", value: String(values.port) }))
    const open = openPathFlag(values.open)
    const inspect = inspectFlag(values)
    // One flag also sets the app logger's level in the processes this command starts.
    if (config.logLevel !== undefined) process.env.HAMUR_LOG_LEVEL = config.logLevel
    out.stream()
    return startDev(
      {
        rootDir: root,
        port,
        host: values.host,
        dotenv: values.dotenv,
        mode: values.mode,
        open,
        qr: values.qr === true,
        https: values.https === true,
        clearScreen: values["clear-screen"] === true,
        format: out.format,
        reader: out.detection.reader,
        inspect,
        cpuProf,
        debug,
        ...config,
      },
      out.childStdout,
      out.format === "agent"
        ? () =>
            out.next(
              "hamur dev --background",
              "returns once the server serves; hamur dev logs and hamur dev stop follow it",
            )
        : undefined,
    )
  },
})
