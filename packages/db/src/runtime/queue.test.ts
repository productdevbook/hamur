import { afterAll, describe, expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import openBunSql from "../connectors/bun-sql.ts"
import openBunSqlite from "../connectors/bun-sqlite.ts"
import type { Database, Dialect } from "../types.ts"
import { createDatabase } from "./database.ts"
import { backoff, createQueueTable, LOCK_MS, startQueueWorker, type ClaimedRow, type QueueWorker } from "./queue.ts"

const directory = await mkdtemp(join(tmpdir(), "hamur-db-queue-"))
const opened: Database[] = []
const workers: QueueWorker[] = []
afterAll(async () => {
  await Promise.all(workers.map((worker) => worker.stop()))
  await Promise.all(opened.map((db) => db.close()))
  await rm(directory, { recursive: true, force: true })
})

let files = 0
const sqliteFile = () => join(directory, `queue-${++files}.sqlite`)

function sqlite(path: string): Database {
  const db = createDatabase("queue", "sqlite", () => openBunSqlite({ name: "queue", dialect: "sqlite", path }))
  opened.push(db)
  return db
}

/** A statement with `?` for each value, split as a tagged template is, so each value is bound at its placeholder. */
function statement(text: string): TemplateStringsArray {
  const parts = text.split("?")
  return Object.assign(parts, { raw: parts }) as unknown as TemplateStringsArray
}

async function rows(db: Database, table = "_hamur_queue") {
  return db.sql<Record<string, unknown>>(
    statement(`SELECT id, task, attempts, run_at, failed_at, last_error FROM "${table}" ORDER BY created_at`),
  )
}

async function until(check: () => Promise<boolean> | boolean, what: string): Promise<void> {
  const end = Date.now() + 10_000
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`)
    await Bun.sleep(5)
  }
}

function clock(start = 1_000_000) {
  const state = { now: start }
  return { state, now: () => state.now }
}

test("backoff is 10 s doubled for each failed run, at most 1 h", () => {
  expect([1, 2, 3, 4, 9, 10, 20].map(backoff)).toEqual([
    10_000, 20_000, 40_000, 80_000, 2_560_000, 3_600_000, 3_600_000,
  ])
})

test("a table name outside A-Z, a-z, 0-9 and _ is refused", () => {
  expect(() => createQueueTable(() => sqlite(":memory:"), { table: "jobs; drop", maxAttempts: 3 })).toThrow(
    diagnostic({ code: "HAMUR_E5558", message: 'Invalid queue table name "jobs; drop"' }, {}),
  )
})

test("a row inserted by one process runs in the next one after a restart", async () => {
  const path = sqliteFile()
  const before = sqlite(path)
  const first = createQueueTable(() => before, { table: "_hamur_queue", maxAttempts: 3 })
  const id = await first.insert("email:welcome", '{"userId":1}', 0)
  await before.close()

  const after = sqlite(path)
  const second = createQueueTable(() => after, { table: "_hamur_queue", maxAttempts: 3 })
  const ran: ClaimedRow[] = []
  const worker = startQueueWorker(second, {
    concurrency: 4,
    pollMs: 5,
    run: async (row) => void ran.push(row),
    error: (error) => {
      throw error
    },
  })
  workers.push(worker)
  await until(async () => (await rows(after)).length === 0, "the row to be deleted")
  await worker.stop()
  expect(ran).toEqual([{ id, task: "email:welcome", payload: '{"userId":1}', attempts: 1, claim: 1 }])
})

test("a delayed row is not claimed before its time", async () => {
  const { state, now } = clock()
  const queue = createQueueTable(() => sqlite(":memory:"), { table: "_hamur_queue", maxAttempts: 3 }, now)
  await queue.insert("report", "undefined", 60)
  expect(await queue.claim(4)).toEqual([])
  state.now += 60_000
  expect((await queue.claim(4)).map((row) => row.task)).toEqual(["report"])
})

test("a row whose process stopped mid-run is claimed again once its lock expired, and kept failed past maxAttempts", async () => {
  const path = sqliteFile()
  const { state, now } = clock()
  const crashed = sqlite(path)
  const before = createQueueTable(() => crashed, { table: "_hamur_queue", maxAttempts: 2 }, now)
  await before.insert("report", "1", 0)
  expect((await before.claim(4)).map((row) => row.attempts)).toEqual([1])
  await crashed.close()

  const db = sqlite(path)
  const queue = createQueueTable(() => db, { table: "_hamur_queue", maxAttempts: 2 }, now)
  state.now += LOCK_MS - 1
  expect(await queue.claim(4)).toEqual([])
  state.now += 1
  const [again] = await queue.claim(4)
  expect(again!.attempts).toBe(2)

  state.now += LOCK_MS
  const ran: string[] = []
  const worker = startQueueWorker(queue, {
    concurrency: 1,
    pollMs: 5,
    run: async (row) => void ran.push(row.id),
    error: (error) => {
      throw error
    },
  })
  workers.push(worker)
  await until(async () => (await queue.failed()).length === 1, "the row to be kept failed")
  await worker.stop()
  expect(ran).toEqual([])
  const [failed] = await queue.failed()
  expect([failed!.attempts, failed!.failedAt, failed!.lastError]).toEqual([
    3,
    state.now,
    "the run did not end before its lock expired: the process running it stopped",
  ])
})

test("a throwing task is retried after the backoff and kept failed after maxAttempts; hamur task retry sets it due again", async () => {
  const db = sqlite(":memory:")
  const { state, now } = clock()
  const queue = createQueueTable(() => db, { table: "_hamur_queue", maxAttempts: 3 }, now)
  const start = state.now
  await queue.insert("flaky", "null", 0)
  let calls = 0
  const worker = startQueueWorker(queue, {
    concurrency: 2,
    pollMs: 5,
    run: async () => {
      calls++
      return { error: new Error(`boom ${calls}`) }
    },
    error: (error) => {
      throw error
    },
  })
  workers.push(worker)

  await until(() => calls === 1, "the first run")
  await until(async () => (await rows(db))[0]?.last_error === "boom 1", "the first failure")
  expect((await rows(db)).map((row) => [Number(row.attempts), Number(row.run_at), row.failed_at])).toEqual([
    [1, start + 10_000, null],
  ])
  state.now = start + 9_999
  worker.wake()
  await Bun.sleep(30)
  expect(calls).toBe(1)

  state.now = start + 10_000
  worker.wake()
  await until(async () => (await rows(db))[0]?.last_error === "boom 2", "the second failure")
  expect(Number((await rows(db))[0]!.run_at)).toBe(start + 10_000 + 20_000)

  state.now = start + 30_000
  worker.wake()
  await until(async () => (await queue.failed()).length === 1, "the row to be kept failed")
  const [failed] = await queue.failed()
  expect([failed!.task, failed!.attempts, failed!.failedAt, failed!.lastError]).toEqual([
    "flaky",
    3,
    start + 30_000,
    "boom 3",
  ])

  state.now += 24 * 60 * 60_000
  worker.wake()
  await Bun.sleep(30)
  expect(calls).toBe(3)

  expect(await queue.retry("no-such-id")).toEqual({ state: "missing" })
  expect(await queue.retry(failed!.id)).toEqual({ state: "due" })
  await until(() => calls === 4, "the run after retry")
  await until(async () => Number((await rows(db))[0]?.attempts) === 1, "the retried row's first failure")
  expect(await queue.failed()).toEqual([])
  await worker.stop()
})

test("a stale claim cannot write the row after retry, and retry refuses a row whose lock is live", async () => {
  const db = sqlite(":memory:")
  const { state, now } = clock()
  const queue = createQueueTable(() => db, { table: "_hamur_queue", maxAttempts: 1 }, now)
  const id = await queue.insert("report", "1", 0)
  const [stale] = await queue.claim(4)
  state.now += LOCK_MS
  const [lost] = await queue.claim(4)
  expect([lost!.attempts, lost!.claim]).toEqual([2, 2])
  await queue.finish(lost!, { error: new Error("boom") })
  expect(await queue.retry(id)).toEqual({ state: "due" })
  const [current] = await queue.claim(4)
  expect([current!.attempts, current!.claim, stale!.attempts]).toEqual([1, 3, 1])

  expect(await queue.renew(stale!)).toBe(false)
  await queue.finish(stale!)
  await queue.finish(stale!, { error: new Error("stale") })
  expect((await rows(db)).map((row) => [row.id, Number(row.attempts), row.last_error, row.failed_at])).toEqual([
    [id, 1, "boom", null],
  ])
  expect(await queue.renew(current!)).toBe(true)
  await queue.finish(current!, { error: new Error("again") })
  const [failed] = await queue.failed()
  expect([failed!.id, failed!.lastError]).toEqual([id, "again"])

  await db.run(statement('UPDATE "_hamur_queue" SET locked_until = ? WHERE id = ?'), state.now + 1000, id)
  expect(await queue.retry(id)).toEqual({ state: "locked", until: state.now + 1000 })
  state.now += 1000
  expect(await queue.retry(id)).toEqual({ state: "due" })
})

test("a row the same worker claims again after its lock expired is held twice: the first run's end frees only its own slot", async () => {
  const db = sqlite(":memory:")
  const { state, now } = clock()
  const table = createQueueTable(() => db, { table: "_hamur_queue", maxAttempts: 5 }, now)
  let renewing = false
  let ending = false
  const queue = {
    ...table,
    renew: (row: ClaimedRow) => (renewing ? table.renew(row) : Promise.reject(new Error("connection lost"))),
  }
  const id = await table.insert("slow", "1", 0)
  const release = new Map<number, () => void>()
  const claims: number[] = []
  const errors: string[] = []
  const worker = startQueueWorker(queue, {
    concurrency: 2,
    pollMs: 5,
    renewMs: 5,
    run: async (row) => {
      claims.push(row.claim)
      if (ending) return undefined
      await new Promise<void>((resolve) => release.set(row.claim, resolve))
      return undefined
    },
    error: (error) => void errors.push((error as Error).message),
  })
  workers.push(worker)
  await until(() => claims.length === 1, "the first claim")
  state.now += LOCK_MS
  await until(() => claims.length === 2, "the same row claimed again")
  expect(claims).toEqual([1, 2])
  renewing = true
  await until(() => errors.some((line) => line.includes("lost its lock")), "the lost lock")

  release.get(1)!()
  await Bun.sleep(30)
  expect((await rows(db)).map((row) => row.id)).toEqual([id])
  await table.insert("slow", "2", 0)
  await table.insert("slow", "3", 0)
  await until(() => claims.length === 3, "a run in the free slot")
  await Bun.sleep(30)
  expect(claims.length).toBe(3)

  state.now += 1000
  await until(async () => {
    const [row] = await db.sql<{ locked_until: unknown }>(
      statement('SELECT locked_until FROM "_hamur_queue" WHERE id = ?'),
      id,
    )
    return Number(row?.locked_until) === state.now + LOCK_MS
  }, "the second claim's lock to be renewed")
  expect(errors.filter((line) => line.includes("lost its lock"))).toEqual([
    `Task run ${id} (slow) lost its lock to another claim; its result will not be written`,
  ])

  ending = true
  for (const resolve of release.values()) resolve()
  await worker.stop()
  expect((await rows(db)).map((row) => row.id)).not.toContain(id)
})

test("a renewal that arrives after a failed run was written does not lock the row again", async () => {
  const db = sqlite(":memory:")
  const { state, now } = clock()
  const queue = createQueueTable(() => db, { table: "_hamur_queue", maxAttempts: 2 }, now)
  await queue.insert("report", "1", 0)
  const [first] = await queue.claim(1)
  await queue.finish(first!, { error: new Error("boom") })
  expect(await queue.renew(first!)).toBe(false)
  state.now += backoff(1)
  const [second] = await queue.claim(1)
  expect(second!.attempts).toBe(2)
  await queue.finish(second!, { error: new Error("boom") })
  expect(await queue.renew(second!)).toBe(false)
  expect((await queue.failed()).map((row) => row.lockedUntil)).toEqual([null])
})

test("a renewal that is overtaken by the end of its run is not reported as a lost lock", async () => {
  const db = sqlite(":memory:")
  const table = createQueueTable(() => db, { table: "_hamur_queue", maxAttempts: 3 })
  await table.insert("report", "1", 0)
  const renewing = Promise.withResolvers<void>()
  const written = Promise.withResolvers<void>()
  const answered = Promise.withResolvers<void>()
  const renewals: boolean[] = []
  const errors: unknown[] = []
  const worker = startQueueWorker(
    {
      ...table,
      async renew(row) {
        renewing.resolve()
        await written.promise
        const kept = await table.renew(row)
        renewals.push(kept)
        return kept
      },
      async finish(row, failure) {
        await table.finish(row, failure)
        written.resolve()
        await answered.promise
      },
    },
    {
      concurrency: 1,
      pollMs: 5,
      renewMs: 5,
      run: async () => {
        await renewing.promise
        return undefined
      },
      error: (error) => void errors.push(error),
    },
  )
  workers.push(worker)
  await until(() => renewals.length > 0, "the late renewal")
  await Bun.sleep(0)
  answered.resolve()
  await worker.stop()
  expect(renewals).not.toContain(true)
  expect(errors).toEqual([])
})

test("the worker runs at most concurrency rows at once, and stop waits for the runs it holds", async () => {
  const db = sqlite(":memory:")
  const queue = createQueueTable(() => db, { table: "_hamur_queue", maxAttempts: 3 })
  for (let index = 0; index < 10; index++) await queue.insert("slow", String(index), 0)
  let active = 0
  let most = 0
  const release: Array<() => void> = []
  const worker = startQueueWorker(queue, {
    concurrency: 3,
    pollMs: 5,
    run: async () => {
      most = Math.max(most, ++active)
      await new Promise<void>((resolve) => release.push(resolve))
      active--
      return undefined
    },
    error: (error) => {
      throw error
    },
  })
  await until(() => release.length === 3, "three runs")
  await Bun.sleep(30)
  expect(release.length).toBe(3)
  let stopped = false
  const stopping = worker.stop().then(() => void (stopped = true))
  await Bun.sleep(10)
  expect(stopped).toBe(false)
  for (const resolve of release.splice(0)) resolve()
  await stopping
  expect(most).toBe(3)
  expect((await rows(db)).length).toBe(7)
})

interface Target {
  name: string
  dialect: Dialect
  url: () => string
  skip?: string
}

const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const targets: Target[] = [
  { name: "sqlite", dialect: "sqlite", url: sqliteFile },
  {
    name: "postgres",
    dialect: "postgres",
    url: () => postgres!,
    skip: postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
  },
]

for (const target of targets) {
  ;(target.skip ? describe.skip : describe)(
    `two processes on ${target.name}${target.skip ? ` (${target.skip})` : ""}`,
    () => {
      test("never run one row twice (500 rows)", async () => {
        const url = target.url()
        const table = `hamur_queue_${process.pid}_${++files}`
        const db = createDatabase("queue", target.dialect, () =>
          target.dialect === "sqlite"
            ? openBunSqlite({ name: "queue", dialect: "sqlite", path: url })
            : openBunSql({ name: "queue", dialect: target.dialect, url }),
        )
        opened.push(db)
        const queue = createQueueTable(() => db, { table, maxAttempts: 3 })
        for (let index = 0; index < 500; index++) await queue.insert("count", String(index), 0)
        const script = join(import.meta.dir, "queue-process.ts")
        const children = [0, 1].map(() =>
          Bun.spawn([process.execPath, script, target.dialect, url, table], { stdout: "pipe", stderr: "pipe" }),
        )
        try {
          const outputs = await Promise.all(
            children.map(async (child) => {
              const [stdout, stderr, code] = await Promise.all([
                new Response(child.stdout).text(),
                new Response(child.stderr).text(),
                child.exited,
              ])
              expect({ code, stderr }).toEqual({ code: 0, stderr: "" })
              return JSON.parse(stdout) as string[]
            }),
          )
          const ran = outputs.flat()
          expect(ran.length).toBe(500)
          expect(new Set(ran).size).toBe(500)
          expect(await rows(db, table)).toEqual([])
        } finally {
          for (const child of children) if (child.exitCode === null) child.kill()
          if (target.dialect !== "sqlite") await db.exec(`DROP TABLE IF EXISTS "${table}"`)
        }
      }, 60_000)
    },
  )
}
