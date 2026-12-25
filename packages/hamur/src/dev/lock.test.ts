import { afterEach, expect, test } from "bun:test"
import { existsSync, readdirSync } from "node:fs"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  completeDevLock,
  DEV_LOCK,
  isLive,
  liveDevLock,
  processIdentity,
  readDevLock,
  removeDevLock,
  takeDevLock,
  type DevLock,
} from "./lock.ts"

const dirs: string[] = []
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true })
})

async function buildDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-lock-"))
  dirs.push(dir)
  return join(dir, ".hamur")
}

async function deadPid(): Promise<number> {
  const proc = Bun.spawn([process.execPath, "-e", ""], { stdout: "ignore", stderr: "ignore" })
  await proc.exited
  return proc.pid
}

test("the first take writes { version, pid, startedAt } and a second finds it held", async () => {
  const dir = await buildDir()
  const first = await takeDevLock(dir)
  expect("taken" in first && first.taken).toMatchObject({ version: 1, pid: process.pid })
  expect(await readDevLock(dir)).toEqual((first as { taken: unknown }).taken as never)
  const second = await takeDevLock(dir, process.pid + 1)
  expect("held" in second && second.held.pid).toBe(process.pid)
})

test("a lock whose pid is dead is stale: it is replaced, and liveDevLock removes it", async () => {
  const dir = await buildDir()
  const dead = await deadPid()
  await takeDevLock(dir, dead)
  const taken = await takeDevLock(dir)
  expect("taken" in taken && taken.taken.pid).toBe(process.pid)
  await rm(join(dir, DEV_LOCK))
  await takeDevLock(dir, dead)
  expect(await liveDevLock(dir)).toBeUndefined()
  expect(existsSync(join(dir, DEV_LOCK))).toBe(false)
})

test("a lock stays live while its port is closed by a runner restart, and is never retired then", async () => {
  const dir = await buildDir()
  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("ok") })
  const taken = await takeDevLock(dir)
  if (!("taken" in taken)) throw new Error("not taken")
  const lock = {
    ...taken.taken,
    url: `http://127.0.0.1:${server.port}/`,
    port: server.port!,
    mcp: `http://127.0.0.1:${server.port}/_hamur/dev/mcp`,
  }
  await completeDevLock(dir, lock)
  expect(await readDevLock(dir)).toEqual(lock)
  await server.stop(true)
  expect(isLive(lock)).toBe(true)
  expect(await liveDevLock(dir)).toEqual(lock)
  expect(await readDevLock(dir)).toEqual(lock)
})

test("a lock whose pid now belongs to another process is stale", async () => {
  const dir = await buildDir()
  if (processIdentity(process.pid) === undefined) return
  const reused: DevLock = {
    version: 1,
    pid: process.pid,
    startedAt: new Date(0).toISOString(),
    identity: "not-this-process",
  }
  await takeDevLock(dir, await deadPid())
  await writeFile(join(dir, DEV_LOCK), JSON.stringify(reused))
  expect(isLive(reused)).toBe(false)
  expect(await liveDevLock(dir)).toBeUndefined()
  const taken = await takeDevLock(dir)
  expect("taken" in taken && taken.taken.identity).toBe(processIdentity(process.pid)!)
})

test("a lock of process 1 is live while its start time matches, as in a container", async () => {
  const dir = await buildDir()
  const identity = processIdentity(1)
  if (identity === undefined) return
  await takeDevLock(dir, await deadPid())
  const lock: DevLock = { version: 1, pid: 1, startedAt: new Date().toISOString(), identity }
  await writeFile(join(dir, DEV_LOCK), JSON.stringify(lock))
  expect(await takeDevLock(dir)).toEqual({ held: lock })
  await writeFile(join(dir, DEV_LOCK), JSON.stringify({ ...lock, identity: "another-run" }))
  expect("taken" in (await takeDevLock(dir))).toBe(true)
})

test("a lock with pid 0 or a negative pid does not parse", async () => {
  const dir = await buildDir()
  await takeDevLock(dir, await deadPid())
  for (const pid of [0, -1]) {
    await writeFile(join(dir, DEV_LOCK), JSON.stringify({ version: 1, pid, startedAt: new Date().toISOString() }))
    expect(await readDevLock(dir)).toBeUndefined()
  }
})

test("removing a lock leaves one another process took since, and a take leaves no temporary file", async () => {
  const dir = await buildDir()
  const first = await takeDevLock(dir, await deadPid())
  if (!("taken" in first)) throw new Error("not taken")
  await rm(join(dir, DEV_LOCK))
  const second = await takeDevLock(dir)
  if (!("taken" in second)) throw new Error("not taken")
  await removeDevLock(dir, first.taken)
  expect(await readDevLock(dir)).toEqual(second.taken)
  await removeDevLock(dir, second.taken)
  expect(readdirSync(dir)).toEqual([])
})

test("a lock that does not parse is replaced", async () => {
  const dir = await buildDir()
  await takeDevLock(dir, await deadPid())
  await writeFile(join(dir, DEV_LOCK), "{")
  const taken = await takeDevLock(dir)
  expect("taken" in taken).toBe(true)
})
