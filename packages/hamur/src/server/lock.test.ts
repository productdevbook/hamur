import { diagnostic } from "../shared/diagnostic-link.ts"
import { afterAll, afterEach, describe, expect, setSystemTime, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { setServerRuntimeConfig } from "./config.ts"
import { withLock } from "./lock.ts"
import { fsDriver } from "./storage/drivers/fs.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { redisDriver } from "./storage/drivers/redis.ts"
import { sqliteDriver } from "./storage/drivers/sqlite.ts"
import {
  inProcessLease,
  leasedDriver,
  mountStorage,
  unmountStorage,
  useStorage,
  type StorageDriver,
} from "./storage/index.ts"
import { fakeRedis } from "../../../../tests/utils/fake-redis.ts"

const NOW = new Date("2026-12-03T10:00:00Z").getTime()

function deferred<T = void>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

/** Takes the lock on `key` with a fn that waits for `release`, and resolves once fn runs. */
async function hold<T>(key: string, options: { ttl?: number; storage?: string } = {}) {
  const started = deferred()
  const done = deferred<T>()
  const result = withLock(
    key,
    () => {
      started.resolve()
      return done.promise
    },
    options,
  )
  await Promise.race([started.promise, result])
  return { result, release: done.resolve }
}

/** A memory store other processes could share: `reply` holds the answer of an acquire that was made, `removal` a release on its way. */
function sharedDriver() {
  const driver = memoryDriver()
  const lease = inProcessLease(driver)
  const held = {
    reply: undefined as Promise<void> | undefined,
    removal: undefined as Promise<void> | undefined,
    acquired: () => {},
    sent: () => {},
  }
  leasedDriver(driver, {
    shared: true,
    async acquire(key, holder, expires) {
      const taken = await lease.acquire(key, holder, expires)
      const { reply } = held
      held.acquired()
      await reply
      return taken
    },
    async release(key, holder) {
      const { removal } = held
      held.sent()
      await removal
      return lease.release(key, holder)
    },
  })
  return { driver, held }
}

const redis = fakeRedis()
const dirs: string[] = []
const tempDir = async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-lock-"))
  dirs.push(dir)
  return dir
}
afterAll(async () => {
  redis.stop()
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
})

const lockDrivers: Array<[string, () => Promise<StorageDriver>]> = [
  ["memory", async () => memoryDriver()],
  ["fs", async () => fsDriver({ base: await tempDir() })],
  ["sqlite", async () => sqliteDriver({ path: join(await tempDir(), "locks.sqlite") })],
  ["redis", async () => redisDriver({ url: redis.url, base: "bun:" })],
  ["redis over RESP", async () => redisDriver({ url: redis.url, base: "resp:" }, "node")],
]

afterEach(async () => {
  setSystemTime()
  setServerRuntimeConfig(undefined, undefined)
  await unmountStorage("data")
})

describe("withLock", () => {
  test("two concurrent calls on a memory mount run fn once", async () => {
    mountStorage("data", memoryDriver())
    const gate = deferred()
    let runs = 0
    const job = async () => {
      runs++
      await gate.promise
      return "done"
    }
    const first = withLock("nightly", job)
    const second = withLock("nightly", job)
    expect(await second).toEqual({ ran: false })
    gate.resolve()
    expect(await first).toEqual({ ran: true, value: "done" })
    expect(runs).toBe(1)
    expect(await useStorage("data").hasItem("lock:nightly")).toBe(false)
    expect(await withLock("nightly", job)).toEqual({ ran: true, value: "done" })
    expect(runs).toBe(2)
  })

  test("many concurrent calls run fn once, and other keys do not share the lock", async () => {
    mountStorage("data", memoryDriver())
    const gate = deferred()
    let runs = 0
    const job = () => {
      runs++
      return gate.promise
    }
    const calls = Array.from({ length: 50 }, () => withLock("a", job))
    const other = withLock("b", async () => "b")
    expect(await other).toEqual({ ran: true, value: "b" })
    gate.resolve()
    const answers = await Promise.all(calls)
    expect(answers.filter((answer) => answer.ran)).toHaveLength(1)
    expect(runs).toBe(1)
  })

  test("a throwing fn releases the lock and its error reaches the caller", async () => {
    mountStorage("data", memoryDriver())
    const failure = new Error("job failed")
    await expect(withLock("job", () => Promise.reject(failure))).rejects.toBe(failure)
    expect(await withLock("job", async () => 1)).toEqual({ ran: true, value: 1 })
  })

  test("an aborted fn releases the lock", async () => {
    mountStorage("data", memoryDriver())
    const controller = new AbortController()
    const started = deferred()
    const aborted = withLock(
      "job",
      () =>
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener("abort", () => reject(controller.signal.reason))
          started.resolve()
        }),
    )
    await started.promise
    expect(await withLock("job", async () => 1)).toEqual({ ran: false })
    controller.abort()
    await expect(aborted).rejects.toBe(controller.signal.reason)
    expect(await withLock("job", async () => 2)).toEqual({ ran: true, value: 2 })
  })

  test("the lock frees after ttl, and the late holder does not release its successor's lock", async () => {
    mountStorage("data", memoryDriver())
    setSystemTime(new Date(NOW))
    const first = await hold<string>("job", { ttl: 30 })
    setSystemTime(new Date(NOW + 29_999))
    expect(await withLock("job", async () => 1)).toEqual({ ran: false })

    setSystemTime(new Date(NOW + 30_000))
    const second = await hold<string>("job")
    first.release("late")
    expect(await first.result).toEqual({ ran: true, value: "late" })
    expect(await withLock("job", async () => 2)).toEqual({ ran: false })
    second.release("on time")
    expect(await second.result).toEqual({ ran: true, value: "on time" })
    expect(await withLock("job", async () => 3)).toEqual({ ran: true, value: 3 })
  })

  test("an answer that arrives after the lease ended does not run fn, and leaves the lock of the caller that took it meanwhile", async () => {
    const { driver, held } = sharedDriver()
    mountStorage("data", driver)
    setSystemTime(new Date(NOW))
    const acquired = deferred()
    const answer = deferred()
    held.reply = answer.promise
    held.acquired = () => acquired.resolve()
    let runs = 0
    const late = withLock("job", async () => runs++, { ttl: 30 })
    await acquired.promise
    held.reply = undefined
    setSystemTime(new Date(NOW + 30_000))
    const second = await hold<string>("job")
    answer.resolve()
    expect(await late).toEqual({ ran: false })
    expect(runs).toBe(0)
    expect(await withLock("job", async () => 1)).toEqual({ ran: false })
    second.release("second")
    expect(await second.result).toEqual({ ran: true, value: "second" })
  })

  test("a removal sent before the lease ended that arrives after another caller took the lock leaves that lock", async () => {
    const { driver, held } = sharedDriver()
    mountStorage("data", driver)
    setSystemTime(new Date(NOW))
    const first = await hold<string>("job", { ttl: 30 })
    const sent = deferred()
    const arrival = deferred()
    held.removal = arrival.promise
    held.sent = () => sent.resolve()
    setSystemTime(new Date(NOW + 29_999))
    first.release("first")
    await sent.promise
    held.removal = undefined
    setSystemTime(new Date(NOW + 30_000))
    const second = await hold<string>("job")
    arrival.resolve()
    expect(await first.result).toEqual({ ran: true, value: "first" })
    expect(await withLock("job", async () => 1)).toEqual({ ran: false })
    second.release("second")
    expect(await second.result).toEqual({ ran: true, value: "second" })
    expect(await withLock("job", async () => 2)).toEqual({ ran: true, value: 2 })
  })

  for (const [name, make] of lockDrivers)
    test(`on ${name} one caller holds the lock, only its holder removes it, and an ended lease is taken over`, async () => {
      mountStorage("data", await make())
      const storage = useStorage("data")
      setSystemTime(new Date(NOW))
      const first = await hold<string>("job")
      expect(await withLock("job", async () => 1)).toEqual({ ran: false })
      first.release("first")
      expect(await first.result).toEqual({ ran: true, value: "first" })
      expect(await storage.hasItem("lock:job")).toBe(false)

      const late = await hold<string>("job")
      await storage.setItem("lock:job", 7, { ttl: 60 })
      late.release("late")
      expect(await late.result).toEqual({ ran: true, value: "late" })
      expect(await storage.getItem("lock:job")).toBe(7)

      setSystemTime(new Date(NOW + 59_999))
      expect(await withLock("job", async () => 2)).toEqual({ ran: false })
      setSystemTime(new Date(NOW + 60_000))
      expect(await withLock("job", async () => 3)).toEqual({ ran: true, value: 3 })
      expect(await storage.hasItem("lock:job")).toBe(false)
    })

  for (const [name, client] of [
    ["redis", undefined],
    ["redis over RESP", "node"],
  ] as const)
    for (const [clock, skew] of [
      ["ahead", 3_600_000],
      ["behind", -3_600_000],
    ] as const)
      test(`on ${name} a lease lasts its ttl when the server's clock is ${clock}`, async () => {
        const server = fakeRedis(() => Date.now() + skew)
        try {
          mountStorage("data", redisDriver({ url: server.url }, client))
          setSystemTime(new Date(NOW))
          const first = await hold<string>("job", { ttl: 30 })
          setSystemTime(new Date(NOW + 29_999))
          expect(await withLock("job", async () => 1)).toEqual({ ran: false })
          setSystemTime(new Date(NOW + 30_000))
          expect(await withLock("job", async () => 2)).toEqual({ ran: true, value: 2 })
          first.release("late")
          expect(await first.result).toEqual({ ran: true, value: "late" })
        } finally {
          await unmountStorage("data")
          server.stop()
        }
      })

  test("a lease that ended before redis is asked is not taken", async () => {
    mountStorage("data", redisDriver({ url: redis.url, base: "ended:" }))
    setSystemTime(new Date(NOW))
    await withLock("job", async () => {})
    const sent = redis.commands.length
    const late = withLock("job", async () => 1, { ttl: 30 })
    setSystemTime(new Date(NOW + 30_000))
    expect(await late).toEqual({ ran: false })
    expect(redis.commands.slice(sent)).toEqual([])
  })

  test("a held lock reads as held to an increment of its key, and a counter there keeps the lock from being taken", async () => {
    mountStorage("data", memoryDriver())
    const held = await hold("job")
    expect(await useStorage("data").increment("lock:job", 1, { ttl: 60 })).toBeGreaterThan(1)
    held.release(undefined)
    await held.result
    await useStorage("data").increment("lock:other", 1, { ttl: 60 })
    expect(await withLock("other", async () => 1)).toEqual({ ran: false })
  })

  test("a lock taken and released is announced to the mount's watchers", async () => {
    mountStorage("data", memoryDriver())
    const seen: string[] = []
    const unwatch = useStorage("data").watch((event, key) => void seen.push(`${event} ${key}`))
    await withLock("job", async () => {})
    unwatch()
    expect(seen).toEqual(["update lock:job", "remove lock:job"])
  })

  test("the default ttl is 60 seconds and the storage option picks the mount", async () => {
    mountStorage("locks", memoryDriver())
    try {
      setSystemTime(new Date(NOW))
      const held = await hold("job", { storage: "locks" })
      expect(await useStorage("locks").getMeta("lock:job")).toMatchObject({ expires: NOW + 60_000 })
      expect(await useStorage("data").hasItem("lock:job")).toBe(false)
      setSystemTime(new Date(NOW + 59_999))
      expect(await withLock("job", async () => 1, { storage: "locks" })).toEqual({ ran: false })
      setSystemTime(new Date(NOW + 60_000))
      expect(await withLock("job", async () => 1, { storage: "locks" })).toEqual({ ran: true, value: 1 })
      held.release(undefined)
      await held.result
    } finally {
      await unmountStorage("locks")
    }
  })

  test("a refused mount throws the atomic-increment error at the first call, before fn runs", async () => {
    const base = await mkdtemp(join(tmpdir(), "hamur-lock-"))
    try {
      mountStorage("data", fsDriver({ base }))
      setServerRuntimeConfig(undefined, "cloudflare")
      let runs = 0
      await expect(withLock("job", async () => runs++)).rejects.toThrow(
        diagnostic(
          "HAMUR_E2437",
          'withLock needs an atomic increment; storage "data" uses fs on the cloudflare preset; mount it on redis, db or sqlite',
        ),
      )
      expect(runs).toBe(0)
    } finally {
      await rm(base, { recursive: true, force: true })
    }
  })

  test("memory passes on the node preset; a driver Hamur does not name and a missing mount are refused", async () => {
    setServerRuntimeConfig(undefined, "node")
    mountStorage("data", memoryDriver())
    expect(await withLock("job", async () => 1)).toEqual({ ran: true, value: 1 })
    await unmountStorage("data")
    mountStorage("data", { ...memoryDriver() })
    await expect(withLock("job", async () => 1)).rejects.toThrow(
      diagnostic(
        "HAMUR_E2437",
        'withLock needs an atomic increment; storage "data" uses custom on the node preset; mount it on redis, db or sqlite',
      ),
    )
    await expect(withLock("job", async () => 1, { storage: "nowhere" })).rejects.toThrow(
      diagnostic(
        "HAMUR_E2437",
        'withLock needs an atomic increment; storage "nowhere" is not mounted; mount it on redis, db or sqlite',
      ),
    )
  })

  test("a memory mount with a cap is refused before fn runs, as another write could drop the lock while its holder runs", async () => {
    for (const [name, options] of [
      ["data", { max: 1 }],
      ["data", { maxBytes: 1000 }],
      ["cache", undefined],
    ] as const) {
      if (options) mountStorage(name, memoryDriver(options))
      else useStorage(name)
      try {
        let runs = 0
        await expect(withLock("job", async () => runs++, { storage: name })).rejects.toThrow(
          diagnostic(
            "HAMUR_E2437",
            `withLock needs an atomic increment; storage "${name}" uses memory with max or maxBytes, which can drop a lock before its ttl; mount it on redis, db or sqlite`,
          ),
        )
        expect(runs).toBe(0)
      } finally {
        await unmountStorage(name)
      }
    }
  })

  test("a key or ttl it cannot use throws a TypeError", async () => {
    mountStorage("data", memoryDriver())
    await expect(withLock("", async () => 1)).rejects.toThrow(
      diagnostic("HAMUR_E2435", "withLock key must be a non-empty string"),
    )
    for (const ttl of [0, -1, 1.5, Number.NaN])
      await expect(withLock("job", async () => 1, { ttl })).rejects.toThrow(
        diagnostic("HAMUR_E2436", "withLock ttl must be a positive integer of seconds"),
      )
  })
})
