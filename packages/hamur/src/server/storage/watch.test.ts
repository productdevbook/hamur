import { afterEach, expect, test } from "bun:test"
import { utimesSync, writeFileSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fsDriver } from "./drivers/fs.ts"
import { memoryDriver } from "./drivers/memory.ts"
import { overlayDriver } from "./drivers/overlay.ts"
import {
  createStorage,
  mountConfigured,
  mountStorage,
  unmountStorage,
  useStorage,
  type Storage,
  type StorageDriver,
  type StorageEvent,
} from "./index.ts"
import { prefixStorage } from "./prefix.ts"
import { restoreSnapshot, snapshot } from "./snapshot.ts"

const dirs: string[] = []
const tempDir = async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-watch-"))
  dirs.push(dir)
  return dir
}
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const until = async (done: () => boolean, what: string, ms = 10_000) => {
  const end = Date.now() + ms
  while (!done()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`)
    await sleep(10)
  }
}

/** FSEvents starts its stream after `watch` returns and reports nothing from before: write a probe until the watcher reports it. */
const untilLive = async (base: string, events: Array<[StorageEvent, string]>) => {
  for (let n = 0; !events.some(([, key]) => key === "probe"); n++) {
    if (n >= 200) throw new Error("Timed out waiting for the watcher to report a probe write")
    writeFileSync(join(base, "probe.data"), `0\n${n}`)
    await sleep(25)
  }
  await sleep(150)
  events.length = 0
}

const recorder = (storage: Storage) => {
  const events: Array<[StorageEvent, string]> = []
  const unwatch = storage.watch((event, key) => void events.push([event, key]))
  return { events, unwatch }
}

const stores: Array<[string, () => Promise<{ driver: StorageDriver; storage: Storage }>]> = [
  [
    "memory",
    async () => {
      const driver = memoryDriver()
      return { driver, storage: createStorage(driver) }
    },
  ],
  [
    "fs",
    async () => {
      const driver = fsDriver({ base: join(await tempDir(), "base") })
      return { driver, storage: createStorage(driver) }
    },
  ],
]

for (const [name, make] of stores) {
  test(`${name}: writes fire once each and stop after unwatch`, async () => {
    const { driver, storage } = await make()
    const { events, unwatch } = recorder(storage)
    await storage.setItem("a", 1)
    await storage.setItemRaw("b", new Uint8Array([1]))
    await storage.setItems([
      { key: "c", value: 3 },
      { key: "a", value: undefined },
    ])
    await storage.increment("n")
    await storage.setMeta("b", { x: 1 })
    await storage.removeMeta("b")
    await storage.removeItem("b")
    await storage.setItem("p:1", 1)
    await storage.setItem("p:2", 2)
    await storage.clear("p")
    await sleep(150)
    expect(events).toEqual([
      ["update", "a"],
      ["update", "b"],
      ["remove", "a"],
      ["update", "c"],
      ["update", "n"],
      ["update", "b"],
      ["update", "b"],
      ["remove", "b"],
      ["update", "p:1"],
      ["update", "p:2"],
      ["remove", "p:1"],
      ["remove", "p:2"],
    ])
    unwatch()
    const count = events.length
    await storage.setItem("z", 1)
    await storage.removeItem("z")
    await sleep(150)
    expect(events.length).toBe(count)
    await driver.dispose?.()
  })

  test(`${name}: a throwing callback does not stop the others`, async () => {
    const { driver, storage } = await make()
    storage.watch(() => {
      throw new Error("boom")
    })
    const { events } = recorder(storage)
    await storage.setItem("a", 1)
    expect(events).toEqual([["update", "a"]])
    await driver.dispose?.()
  })

  test(`${name}: a snapshot restores into an equal storage`, async () => {
    const { storage } = await make()
    await storage.setItem("a", { x: 1 })
    await storage.setItem("b:c", [1, 2])
    await storage.setItem("b:d", "text")
    await storage.setItem("gone", 1, { ttl: 0.01 })
    await storage.setItemRaw("raw", new Uint8Array([255, 254, 0]))
    await sleep(30)
    const data = await snapshot(storage)
    expect(data).toEqual({ a: { x: 1 }, "b:c": [1, 2], "b:d": "text", raw: new Uint8Array([255, 254, 0]).buffer })
    const target = (await make()).storage
    await restoreSnapshot(target, data)
    expect(await snapshot(target)).toEqual(data)
    expect(await target.getItemRaw("raw")).toEqual(new Uint8Array([255, 254, 0]))
    expect(await snapshot(storage, "b")).toEqual({ c: [1, 2], d: "text" })
    await restoreSnapshot(target, { z: 1 }, "moved")
    expect(await target.getItem("moved:z")).toBe(1)
  })
}

test("fs: a file written by another process fires update, and its removal fires remove", async () => {
  const dir = await tempDir()
  const base = join(dir, "base")
  const go = join(dir, "go")
  const driver = fsDriver({ base })
  const storage = createStorage(driver)
  const { events, unwatch } = recorder(storage)
  const script = `
    import { existsSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
    mkdirSync(${JSON.stringify(join(base, "a"))}, { recursive: true });
    const file = ${JSON.stringify(join(base, "a", "b.data"))};
    writeFileSync(file, "0\\n42");
    while (!existsSync(${JSON.stringify(go)})) await new Promise((resolve) => setTimeout(resolve, 10));
    rmSync(file);
  `
  const child = Bun.spawn([process.execPath, "-e", script], { stdout: "ignore", stderr: "inherit" })
  try {
    await until(() => events.length >= 1, "the update of the written file")
    expect(events).toEqual([["update", "a:b"]])
    writeFileSync(go, "")
    expect(await child.exited).toBe(0)
    await until(() => events.length >= 2, "the removal of the file")
    await sleep(100)
    expect(events).toEqual([
      ["update", "a:b"],
      ["remove", "a:b"],
    ])
  } finally {
    child.kill()
    unwatch()
    await driver.dispose?.()
  }
})

test("fs: a write from this process does not fire twice", async () => {
  const driver = fsDriver({ base: join(await tempDir(), "base") })
  const storage = createStorage(driver)
  const { events, unwatch } = recorder(storage)
  await storage.setItem("a", 1)
  await storage.setItem("a", 2)
  await storage.setMeta("a", { x: 1 })
  await storage.removeItem("a")
  await sleep(250)
  expect(events).toEqual([
    ["update", "a"],
    ["update", "a"],
    ["update", "a"],
    ["remove", "a"],
  ])
  unwatch()
  await driver.dispose?.()
})

test("fs: dispose stops the watcher", async () => {
  const base = join(await tempDir(), "base")
  const driver = fsDriver({ base })
  const storage = createStorage(driver)
  const { events } = recorder(storage)
  await driver.dispose?.()
  await createStorage(fsDriver({ base })).setItem("late", 1)
  await sleep(150)
  expect(events).toEqual([])
})

test("fs: the watcher runs until the last unwatch", async () => {
  const base = join(await tempDir(), "base")
  const driver = fsDriver({ base })
  const storage = createStorage(driver)
  const first = recorder(storage)
  const second = recorder(storage)
  await untilLive(base, second.events)
  first.unwatch()
  await createStorage(fsDriver({ base })).setItem("a", 1)
  await until(() => second.events.length > 0, "the update of a")
  await sleep(150)
  expect(second.events).toEqual([["update", "a"]])
  second.unwatch()
  await createStorage(fsDriver({ base })).setItem("b", 1)
  await sleep(150)
  expect(second.events).toEqual([["update", "a"]])
  await driver.dispose?.()
})

test("a prefixStorage view reports relative keys of its own prefix", async () => {
  const parent = createStorage(memoryDriver())
  const view = prefixStorage(parent, "u")
  const { events, unwatch } = recorder(view)
  await view.setItem("1", 1)
  await parent.setItem("u:a:2", 2)
  await parent.setItem("other:3", 3)
  await parent.setItem("u", 4)
  await view.removeItem("1")
  expect(events).toEqual([
    ["update", "1"],
    ["update", "a:2"],
    ["remove", "1"],
  ])
  unwatch()
  await view.setItem("5", 5)
  expect(events.length).toBe(3)
})

test("a Uint8Array written with setItem survives a snapshot as a value", async () => {
  const source = createStorage(memoryDriver())
  await source.setItem("k", new Uint8Array([1, 2, 3]))
  const data = await snapshot(source)
  expect(data.k).toBeInstanceOf(Uint8Array)
  const target = createStorage(memoryDriver())
  await restoreSnapshot(target, data)
  expect(await target.getItem("k")).toEqual(new Uint8Array([1, 2, 3]))
})

test("fs: a same-size external overwrite right after an own write is reported", async () => {
  const base = join(await tempDir(), "base")
  const driver = fsDriver({ base })
  const storage = createStorage(driver)
  const { events, unwatch } = recorder(storage)
  await untilLive(base, events)
  for (let i = 0; i < 20; i++) {
    await storage.setItem("k", 1)
    writeFileSync(join(base, "k.data"), "0\n2")
    await sleep(120)
  }
  expect(events.filter(([, key]) => key === "k").length).toBeGreaterThanOrEqual(40)
  expect(events.length).toBe(40)
  unwatch()
  await driver.dispose?.()
})

test("fs: an external write is reported once when a later event finds the same content", async () => {
  const base = join(await tempDir(), "base")
  const driver = fsDriver({ base })
  const storage = createStorage(driver)
  const { events, unwatch } = recorder(storage)
  await storage.setItem("k", 1)
  writeFileSync(join(base, "k.data"), "0\n2")
  await sleep(150)
  utimesSync(join(base, "k.data"), new Date(), new Date())
  await sleep(150)
  expect(events).toEqual([
    ["update", "k"],
    ["update", "k"],
  ])
  writeFileSync(join(base, "k.data"), "0\n1")
  await sleep(150)
  expect(events.length).toBe(3)
  unwatch()
  await driver.dispose?.()
})

test("clear announces only what is gone; noClear announces nothing", async () => {
  const kept = createStorage(fsDriver({ base: join(await tempDir(), "base"), noClear: true }))
  await kept.setItem("p:1", 1)
  const { events } = recorder(kept)
  await kept.clear("p")
  expect(events).toEqual([])
  expect(await kept.getItem("p:1")).toBe(1)
})

test("a key written during a clear and deleted by it gets a remove, a kept one does not", async () => {
  const inner = memoryDriver()
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const driver: StorageDriver = {
    ...inner,
    getItem: inner.getItem,
    clear: async (prefix) => {
      await gate
      await inner.clear(prefix)
    },
  }
  const storage = createStorage(driver)
  await storage.setItem("p:old", 1)
  const { events } = recorder(storage)
  const clearing = storage.clear("p")
  await sleep(10)
  await storage.setItem("p:new", 2)
  release()
  await clearing
  expect(
    events
      .filter(([event]) => event === "remove")
      .map(([, key]) => key)
      .sort(),
  ).toEqual(["p:new", "p:old"])
})

test("a driver whose watch throws does not break storage.watch and is retried", async () => {
  let calls = 0
  const inner = memoryDriver()
  const driver: StorageDriver = {
    ...inner,
    watch() {
      calls++
      if (calls === 1) throw new Error("ENOSPC")
      return () => {}
    },
  }
  const storage = createStorage(driver)
  const first = recorder(storage)
  await storage.setItem("a", 1)
  expect(first.events).toEqual([["update", "a"]])
  const second = recorder(storage)
  expect(calls).toBe(2)
  first.unwatch()
  second.unwatch()
})

test("an async listener's rejection does not crash", async () => {
  const storage = createStorage(memoryDriver())
  storage.watch(async () => {
    throw new Error("async boom")
  })
  const { events } = recorder(storage)
  await storage.setItem("a", 1)
  await sleep(20)
  expect(events).toEqual([["update", "a"]])
})

test("listeners follow a mount to the driver that replaces it", async () => {
  const name = `watch-${crypto.randomUUID()}`
  const events: Array<[StorageEvent, string]> = []
  useStorage(name).watch((event, key) => void events.push([event, key]))
  const view = prefixStorage(useStorage(name), "u")
  const viewed: string[] = []
  view.watch((_event, key) => void viewed.push(key))
  const replaced = mountStorage(name, memoryDriver())
  await replaced.setItem("u:a", 1)
  expect(events).toEqual([["update", "u:a"]])
  expect(viewed).toEqual(["a"])
  await unmountStorage(name)
})

test("an overlay reports a change another process made in one of its layers", async () => {
  const lower = join(await tempDir(), "lower")
  const top = join(await tempDir(), "top")
  const factories = { fs: (options: Record<string, unknown>, mount?: string) => fsDriver(options as never, mount) }
  const driver = overlayDriver(
    {
      layers: [
        { driver: "fs", base: top },
        { driver: "fs", base: lower },
      ],
    },
    factories,
  )
  const storage = createStorage(driver)
  const { events, unwatch } = recorder(storage)
  const other = (base: string) => createStorage(fsDriver({ base }))
  const reported = () => events.filter(([, key]) => key === "a")
  const seen = (key: string) => events.some(([, name]) => name === key)
  for (let n = 0; !seen("probe"); n++) {
    await other(lower).setItem("probe", n)
    await sleep(50)
    if (n >= 100) throw new Error("Timed out waiting for the overlay to report a probe write")
  }
  await other(lower).setItem("a", 1)
  await until(() => reported().length === 1, "the update of a from the lower layer", 5_000)
  expect(reported()).toEqual([["update", "a"]])
  await storage.setItem("a", 2)
  await other(lower).setItem("a", 3)
  await other(lower).setItem("fence", 1)
  await until(() => seen("fence"), "the event after the shadowed write", 5_000)
  expect(reported()).toEqual([
    ["update", "a"],
    ["update", "a"],
  ])
  await storage.removeItem("a")
  await other(top).setItem("fence-top", 1)
  await until(() => seen("fence-top"), "the event after the removal", 5_000)
  expect(reported().at(-1)).toEqual(["remove", "a"])
  unwatch()
  await driver.dispose?.()
})

test("watch opens a mount that opens at its first use, and waits for a call when it cannot open yet", async () => {
  const name = `watch-${crypto.randomUUID()}`
  let watched = 0
  mountConfigured(name, {}, () => ({ ...memoryDriver(), watch: () => (watched++, () => {}) }))
  const unwatch = useStorage(name).watch(() => {})
  expect(watched).toBe(1)
  unwatch()
  let ready = false
  mountConfigured(name, {}, () => {
    if (!ready) throw new Error("no such bucket")
    return { ...memoryDriver(), watch: () => (watched++, () => {}) }
  })
  const events: string[] = []
  const stop = useStorage(name).watch((event, key) => events.push(`${event} ${key}`))
  await expect(useStorage(name).getItem("a")).rejects.toThrow("no such bucket")
  expect(watched).toBe(1)
  ready = true
  await useStorage(name).setItem("a", 1)
  expect(watched).toBe(2)
  expect(events).toEqual(["update a"])
  stop()
})

test("an async listener of a prefixed view that rejects does not crash", async () => {
  const storage = createStorage(memoryDriver())
  const view = prefixStorage(storage, "u")
  view.watch(async () => {
    throw new Error("async boom")
  })
  await view.setItem("a", 1)
  await sleep(20)
})
