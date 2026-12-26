import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import { link, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import { connect } from "node:net"
import { join } from "node:path"

/** The file every `hamur dev` keeps in `buildDir`, and the log a `--background` server writes beside it. */
export const DEV_LOCK = "dev.lock"
export const DEV_LOG = "dev.log"

export interface DevLock {
  version: 1
  pid: number
  startedAt: string
  /** When the process `pid` started, as the system reports it; a reused pid has another. Absent where it cannot be read. */
  identity?: string
  /** The `Local:` URL, `app.baseURL` included; absent while the server starts. */
  url?: string
  port?: number
  /** The dev MCP endpoint; absent with `devServer.mcp: false`. */
  mcp?: string
}

const isErrno = (error: unknown, code: string): boolean => (error as NodeJS.ErrnoException | undefined)?.code === code

/** `process.kill(pid, 0)`: the process exists, ours or another user's. */
export function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return isErrno(error, "EPERM")
  }
}

/** The start time of `pid`: field 22 of `/proc/<pid>/stat` on Linux, `ps -o lstart=` elsewhere; `undefined` when neither answers. */
export function processIdentity(pid: number): string | undefined {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8")
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19]
  } catch {}
  if (process.platform === "win32") return undefined
  try {
    const result = Bun.spawnSync(["ps", "-o", "lstart=", "-p", String(pid)], { stdout: "pipe", stderr: "ignore" })
    const text = result.stdout.toString().trim()
    return result.exitCode === 0 && text !== "" ? text : undefined
  } catch {
    return undefined
  }
}

function accepts(host: string, port: number): Promise<boolean> {
  return new Promise((done) => {
    const socket = connect({ host, port })
    const end = (open: boolean) => {
      socket.destroy()
      done(open)
    }
    socket.setTimeout(1_000, () => end(false))
    socket.once("connect", () => end(true))
    socket.once("error", () => end(false))
  })
}

/** Whether something accepts a connection on the lock's port, at the host of its URL (`localhost` tried on both loopback addresses). */
export async function portOpen(lock: DevLock): Promise<boolean> {
  if (lock.port === undefined) return false
  const name = lock.url === undefined ? "localhost" : new URL(lock.url).hostname.replace(/^\[(.*)\]$/, "$1")
  const hosts = name === "localhost" ? ["127.0.0.1", "::1"] : [name]
  for (const host of hosts) if (await accepts(host, lock.port)) return true
  return false
}

/** The lock's process still runs: its `pid` is alive and, where the system tells, started when the lock says. A port closed by a runner restart does not end it. */
export function isLive(lock: DevLock): boolean {
  if (!pidAlive(lock.pid)) return false
  if (lock.identity === undefined) return true
  const identity = processIdentity(lock.pid)
  return identity === undefined || identity === lock.identity
}

function parseLock(text: string): DevLock | undefined {
  try {
    const lock = JSON.parse(text) as DevLock
    return typeof lock === "object" && lock !== null && Number.isInteger(lock.pid) && lock.pid > 0 ? lock : undefined
  } catch {
    return undefined
  }
}

/** The lock in `buildDir`, or `undefined` when there is none, it does not parse, or its `pid` is not one of a single process. */
export async function readDevLock(buildDir: string): Promise<DevLock | undefined> {
  const text = await readFile(join(buildDir, DEV_LOCK), "utf8").catch(() => undefined)
  return text === undefined ? undefined : parseLock(text)
}

const sameLock = (a: DevLock, b: DevLock): boolean =>
  a.pid === b.pid && a.startedAt === b.startedAt && a.identity === b.identity

/**
 * Takes `dev.lock` away only when it is still `expected` (`undefined`: a lock that does not parse): it is renamed to a name of its own
 * and read there, and one another process wrote meanwhile is linked back. A read followed by a delete could remove that new lock.
 */
async function retire(buildDir: string, expected: DevLock | undefined): Promise<void> {
  const file = join(buildDir, DEV_LOCK)
  const aside = join(buildDir, `${DEV_LOCK}.${randomUUID()}.old`)
  try {
    await rename(file, aside)
  } catch (error) {
    if (isErrno(error, "ENOENT")) return
    throw error
  }
  try {
    const moved = parseLock(await readFile(aside, "utf8"))
    const ours = expected === undefined ? moved === undefined : moved !== undefined && sameLock(moved, expected)
    if (!ours) await link(aside, file).catch(() => {})
  } finally {
    await rm(aside, { force: true })
  }
}

/** The live lock in `buildDir`; a stale one is retired. */
export async function liveDevLock(buildDir: string): Promise<DevLock | undefined> {
  const text = await readFile(join(buildDir, DEV_LOCK), "utf8").catch(() => undefined)
  if (text === undefined) return undefined
  const lock = parseLock(text)
  if (lock && isLive(lock)) return lock
  await retire(buildDir, lock)
  return undefined
}

/**
 * Takes the lock for this process: its content is written to a file of its own, then linked to `dev.lock`, which fails when one
 * exists, so the lock is never seen empty and two `hamur dev` starting together cannot both hold it. `{ held }` is another's live lock.
 */
export async function takeDevLock(
  buildDir: string,
  pid = process.pid,
): Promise<{ taken: DevLock } | { held: DevLock }> {
  const identity = processIdentity(pid)
  const lock: DevLock = {
    version: 1,
    pid,
    startedAt: new Date().toISOString(),
    ...(identity !== undefined ? { identity } : {}),
  }
  await mkdir(buildDir, { recursive: true })
  const temporary = join(buildDir, `${DEV_LOCK}.${randomUUID()}.tmp`)
  await writeFile(temporary, JSON.stringify(lock) + "\n")
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        await link(temporary, join(buildDir, DEV_LOCK))
        return { taken: lock }
      } catch (error) {
        if (!isErrno(error, "EEXIST") || attempt > 3) throw error
      }
      const held = await liveDevLock(buildDir)
      if (held) return { held }
    }
  } finally {
    await rm(temporary, { force: true })
  }
}

/** Adds the fields the first runner reports, written to a temporary file and renamed over the lock. */
export async function completeDevLock(buildDir: string, lock: DevLock): Promise<void> {
  const temporary = join(buildDir, `${DEV_LOCK}.${randomUUID()}.tmp`)
  await writeFile(temporary, JSON.stringify(lock) + "\n")
  await rename(temporary, join(buildDir, DEV_LOCK))
}

/** Removes `lock` when it is still the one in `buildDir`. */
export async function removeDevLock(buildDir: string, lock: DevLock): Promise<void> {
  await retire(buildDir, lock)
}
