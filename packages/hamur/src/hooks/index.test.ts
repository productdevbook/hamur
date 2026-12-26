import { describe, expect, test } from "bun:test"
import { createHooks, hookEach, hookResults } from "./index.ts"

interface TestHooks {
  a: (value: number) => void | Promise<void>
  b: () => void
}

describe("createHooks", () => {
  test("callHook runs hooks in registration order", async () => {
    const hooks = createHooks<TestHooks>()
    const order: string[] = []
    hooks.hook("a", () => void order.push("first"))
    hooks.hook("a", () => void order.push("second"))
    hooks.hook("a", () => void order.push("third"))
    await hooks.callHook("a", 1)
    expect(order).toEqual(["first", "second", "third"])
  })

  test("callHook awaits each async hook before the next", async () => {
    const hooks = createHooks<TestHooks>()
    const order: string[] = []
    hooks.hook("a", async () => {
      await Bun.sleep(10)
      order.push("slow")
    })
    hooks.hook("a", () => void order.push("fast"))
    await hooks.callHook("a", 1)
    expect(order).toEqual(["slow", "fast"])
  })

  test("a paused call keeps its listener list while another call sees changes", async () => {
    const hooks = createHooks<TestHooks>()
    const seen: string[] = []
    const pause = Promise.withResolvers<void>()
    hooks.hook("a", (n) => (n === 1 ? pause.promise : undefined))
    const stop = hooks.hook("a", (n) => void seen.push("old" + n))
    const first = hooks.callHook("a", 1)
    stop()
    hooks.hook("a", (n) => void seen.push("new" + n))
    await hooks.callHook("a", 2)
    pause.resolve()
    await first
    expect(seen).toEqual(["new2", "old1"])
  })

  test("hooks receive the arguments", async () => {
    const hooks = createHooks<TestHooks>()
    const seen: number[] = []
    hooks.hook("a", (value) => void seen.push(value))
    await hooks.callHook("a", 42)
    expect(seen).toEqual([42])
  })

  test("hook returns an unhook function", async () => {
    const hooks = createHooks<TestHooks>()
    let calls = 0
    const unhook = hooks.hook("b", () => void calls++)
    await hooks.callHook("b")
    unhook()
    await hooks.callHook("b")
    expect(calls).toBe(1)
  })

  test("removeHook removes by function identity", async () => {
    const hooks = createHooks<TestHooks>()
    let calls = 0
    const fn = () => void calls++
    hooks.hook("b", fn)
    hooks.removeHook("b", fn)
    await hooks.callHook("b")
    expect(calls).toBe(0)
  })

  test("hookOnce runs once", async () => {
    const hooks = createHooks<TestHooks>()
    let calls = 0
    hooks.hookOnce("b", () => void calls++)
    await hooks.callHook("b")
    await hooks.callHook("b")
    expect(calls).toBe(1)
  })

  test("hookOnce can be removed before it runs, by original function or unhook", async () => {
    const hooks = createHooks<TestHooks>()
    let calls = 0
    const fn = () => void calls++
    hooks.hookOnce("b", fn)
    hooks.removeHook("b", fn)
    const unhook = hooks.hookOnce("b", fn)
    unhook()
    await hooks.callHook("b")
    expect(calls).toBe(0)
  })

  test("an error in a hook rejects callHook and stops later hooks", async () => {
    const hooks = createHooks<TestHooks>()
    let reached = false
    hooks.hook("b", () => {
      throw new Error("boom")
    })
    hooks.hook("b", () => void (reached = true))
    await expect(hooks.callHook("b")).rejects.toThrow("boom")
    expect(reached).toBe(false)
  })

  test("an async rejection rejects callHook", async () => {
    const hooks = createHooks<TestHooks>()
    hooks.hook("a", async () => {
      throw new Error("async boom")
    })
    await expect(hooks.callHook("a", 1)).rejects.toThrow("async boom")
  })

  test("callHookParallel starts every hook before awaiting", async () => {
    const hooks = createHooks<TestHooks>()
    const events: string[] = []
    hooks.hook("a", async () => {
      events.push("start 1")
      await Bun.sleep(10)
      events.push("end 1")
    })
    hooks.hook("a", async () => {
      events.push("start 2")
      await Bun.sleep(1)
      events.push("end 2")
    })
    await hooks.callHookParallel("a", 1)
    expect(events).toEqual(["start 1", "start 2", "end 2", "end 1"])
  })

  test("callHookParallel rejects when a hook throws synchronously", async () => {
    const hooks = createHooks<TestHooks>()
    hooks.hook("b", () => {
      throw new Error("sync boom")
    })
    await expect(hooks.callHookParallel("b")).rejects.toThrow("sync boom")
  })

  test("calling a hook with no listeners resolves", async () => {
    const hooks = createHooks<TestHooks>()
    await hooks.callHook("b")
    await hooks.callHookParallel("b")
  })

  test("wrap sees each callHook, callHookParallel, hookEach and hookResults call and the call still settles with the hooks", async () => {
    const calls: string[] = []
    const hooks = createHooks<TestHooks>({
      wrap: async (name, run) => {
        calls.push(`${name}:start`)
        try {
          await run()
        } finally {
          calls.push(`${name}:end`)
        }
      },
    })
    const seen: number[] = []
    hooks.hook("a", async (value) => {
      await Bun.sleep(1)
      seen.push(value)
    })
    await hooks.callHook("a", 1)
    await hooks.callHookParallel("a", 2)
    await hookEach(hooks, "a", (hook) => hook(3))
    expect(await hookResults(hooks, "a", 4)).toEqual([undefined])
    expect(seen).toEqual([1, 2, 3, 4])
    expect(calls).toEqual(Array.from({ length: 4 }, () => ["a:start", "a:end"]).flat())
  })

  test("wrap ends when a hook throws, and the call rejects", async () => {
    const ended: string[] = []
    const hooks = createHooks<TestHooks>({
      wrap: async (name, run) => {
        try {
          await run()
        } finally {
          ended.push(name)
        }
      },
    })
    hooks.hook("b", () => {
      throw new Error("boom")
    })
    await expect(hooks.callHook("b")).rejects.toThrow("boom")
    expect(ended).toEqual(["b"])
  })
})
