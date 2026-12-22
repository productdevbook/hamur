import { join } from "node:path"
import { afterAll, describe, expect, test } from "bun:test"
import { availableParallelism } from "node:os"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { addBuildLogSink, type LogRecord } from "../log/index.ts"
import { SHUTDOWN_TIMEOUT } from "./drain.ts"
import { getPreset } from "./index.ts"
import { checkPreset } from "./check.ts"
import { clusterSize, RESPAWN_FIRST, RESPAWN_MAX, RESPAWN_RESET, respawnDelay } from "./node-cluster.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "/api/pid": `export default () => ({ pid: process.pid });`,
  "/api/slow": `export default async () => { await new Promise((resolve) => setTimeout(resolve, 500)); return { pid: process.pid, slow: true }; };`,
}

const apps: FakeApp[] = []
const served: ServedOutput[] = []
afterAll(async () => {
  for (const one of served) await one.stop()
  await Promise.all(apps.map((app) => app.cleanup()))
})

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

async function pidOf(origin: string): Promise<number> {
  const response = await fetch(`${origin}/api/pid`, { headers: { connection: "close" } })
  expect(response.status).toBe(200)
  return ((await response.json()) as { pid: number }).pid
}

/** Asks for pids until `done` holds for the set seen in the last `window` answers, or fails at the deadline. */
async function pidsUntil(
  origin: string,
  done: (pids: Set<number>) => boolean,
  window = 20,
  ms = 20_000,
): Promise<Set<number>> {
  const deadline = performance.now() + ms
  while (performance.now() < deadline) {
    const pids = new Set(await Promise.all(Array.from({ length: window }, () => pidOf(origin))))
    if (done(pids)) return pids
    await Bun.sleep(50)
  }
  throw new Error(`no ${window} answers met the condition within ${ms} ms`)
}

async function until(condition: () => boolean, ms: number): Promise<void> {
  const deadline = performance.now() + ms
  while (!condition()) {
    if (performance.now() > deadline) throw new Error(`condition not met within ${ms} ms`)
    await Bun.sleep(25)
  }
}

describe("clusterSize and respawnDelay", () => {
  test("the env wins over node.cluster, auto is availableParallelism and unset is one process", () => {
    expect(clusterSize("2", 3)).toBe(2)
    expect(clusterSize(undefined, 3)).toBe(3)
    expect(clusterSize("", 3)).toBe(3)
    expect(clusterSize("auto", 1)).toBe(availableParallelism())
    expect(clusterSize(undefined, "auto")).toBe(availableParallelism())
    expect(clusterSize(undefined, undefined)).toBeUndefined()
  })

  test("a bad HAMUR_CLUSTER_WORKERS is refused with the value", () => {
    for (const value of ["0", "-1", "1.5", "two", " 2"]) {
      expect(() => clusterSize(value, undefined)).toThrow(
        `HAMUR_E2158 HAMUR_CLUSTER_WORKERS must be a positive integer or "auto" (got ${JSON.stringify(value)})`,
      )
    }
  })

  test("the backoff starts at 100 ms, doubles to 10 s and starts again after a worker lived 60 s", () => {
    const slot = { delay: RESPAWN_FIRST }
    const waits = Array.from({ length: 10 }, () => respawnDelay(slot, 5))
    expect(waits).toEqual([100, 200, 400, 800, 1600, 3200, 6400, 10_000, 10_000, 10_000])
    expect(RESPAWN_MAX).toBe(10_000)
    expect(respawnDelay(slot, RESPAWN_RESET - 1)).toBe(10_000)
    expect(respawnDelay(slot, RESPAWN_RESET)).toBe(100)
    expect(respawnDelay(slot, 5)).toBe(200)
  })
})

describe("the build log of node.cluster", () => {
  test("node logs that memory storage and caches are per worker; another preset says node.cluster is not read", async () => {
    const app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node", node: { cluster: 2 } }));`,
    )
    apps.push(app)
    const records: LogRecord[] = []
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    try {
      const hamur = await createContext({ rootDir: app.root })
      await checkPreset(hamur, getPreset("node"))
      await checkPreset(hamur, getPreset("bun"))
    } finally {
      remove()
    }
    expect(
      records
        .filter((record) => record.msg.replace(/^HAMUR_W\d{4} /, "").startsWith("node.cluster"))
        .map((record) => [record.level, record.msg]),
    ).toEqual([
      ["info", "node.cluster: memory storage and in-process caches are per worker"],
      ["warn", diagnostic("HAMUR_W2080", "node.cluster is read by the node preset only")],
    ])
  }, 30_000)
})

describe("HAMUR_CLUSTER_WORKERS=2 node .output/server/index.mjs", () => {
  let root: string
  let server: ServedOutput

  test("50 requests are answered by two distinct worker pids, neither the primary's", async () => {
    const app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node", node: { cluster: 3 } }));`,
    )
    apps.push(app)
    root = app.root
    await build(await createContext({ rootDir: root }))
    server = await serveOutput(root, "node", { HAMUR_CLUSTER_WORKERS: "2" })
    served.push(server)
    await pidsUntil(server.origin, (pids) => pids.size === 2)
    const pids = await Promise.all(Array.from({ length: 50 }, () => pidOf(server.origin)))
    expect(new Set(pids).size).toBe(2)
  }, 60_000)

  test("a killed worker is replaced and the cluster answers from two pids again", async () => {
    const before = await pidsUntil(server.origin, (pids) => pids.size === 2)
    const [killed, kept] = [...before]
    process.kill(killed!, "SIGKILL")
    await until(() => !alive(killed!), 5_000)
    const after = await pidsUntil(server.origin, (pids) => pids.size === 2 && !pids.has(killed!))
    expect(after.has(kept!)).toBe(true)
    const how = process.platform === "win32" ? "1" : "SIGKILL"
    expect(server.output()).toContain(`worker ${killed} exited with ${how}; a new worker starts in ${RESPAWN_FIRST} ms`)
  }, 30_000)

  test.skipIf(process.platform === "win32")(
    "SIGTERM drains both workers: the request in flight is answered, both exit and the primary exits 0 within the drain timeout (skipped on Windows: SIGTERM ends a process with no handler run)",
    async () => {
      const workers = await pidsUntil(server.origin, (pids) => pids.size === 2)
      const slow = fetch(`${server.origin}/api/slow`, { headers: { connection: "close" } })
      await Bun.sleep(200)
      const logged = server.output().length
      const start = performance.now()
      server.kill("SIGTERM")
      const response = await slow
      expect(response.status).toBe(200)
      expect(((await response.json()) as { slow: boolean }).slow).toBe(true)
      expect(await server.exited).toBe(0)
      // real clock: exiting once the request is answered, not when the drain timeout (10 s) ends, is the behaviour under test; the request takes 0.5 s
      expect(performance.now() - start).toBeLessThan(SHUTDOWN_TIMEOUT)
      for (const pid of workers) expect([pid, alive(pid)]).toEqual([pid, false])
      expect(server.output().slice(logged)).not.toContain("a new worker starts")
    },
    30_000,
  )
})
