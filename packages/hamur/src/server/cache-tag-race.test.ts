import { expect, test } from "bun:test"
import { cachedHandler, cacheTag, sha256 } from "./cache.ts"
import { createEvent } from "./event.ts"
import { eventHandler, runHandler, type EventHandler } from "./handler.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage, unmountStorage, useStorage } from "./storage/index.ts"

const text = async (handler: EventHandler, path: string) =>
  (await runHandler(handler, createEvent(new Request(`http://localhost${path}`)))).text()

test("a revalidation on another instance after an awaited cacheTag reaches the entry the fill stores", async () => {
  const shared = memoryDriver()
  mountStorage("cache:tags", shared)
  mountStorage("cache-tag-race-elsewhere", shared)
  mountStorage("cache-tag-race", memoryDriver())
  try {
    let runs = 0
    let tagged!: () => void
    const reading = new Promise<void>((resolve) => (tagged = resolve))
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const a = cachedHandler(
      async (event) => {
        await cacheTag(event, "posts")
        const run = ++runs
        if (run === 1) {
          tagged()
          await gate
        }
        return `a${run}`
      },
      { maxAge: 60, base: "cache-tag-race" },
    )
    const b = eventHandler(async () => {
      await useStorage("cache-tag-race-elsewhere").increment(`tags:${await sha256("posts")}`)
      return "revalidated"
    })

    const filling = text(a, "/a")
    await reading
    expect(await text(b, "/b")).toBe("revalidated")
    release()
    expect(await filling).toBe("a1")
    expect(await text(a, "/a")).toBe("a2")
    expect(await text(a, "/a")).toBe("a2")
  } finally {
    await Promise.all(["cache:tags", "cache-tag-race-elsewhere", "cache-tag-race"].map(unmountStorage))
  }
})

test("cacheTag outside a cached answer resolves at once", async () => {
  const event = createEvent(new Request("http://localhost/plain"))
  await expect(cacheTag(event, "posts")).resolves.toBeUndefined()
})
