import { expect, test } from "bun:test"
import type { UseScript } from "../types.ts"
import { createProxy, QUEUE_LIMIT } from "./proxy.ts"

function manual<T>(use: () => T) {
  let loaded = false
  const warnings: string[] = []
  const queue = createProxy<T>({
    recording: () => !loaded,
    live: () => (loaded ? use() : undefined),
    warn: (message) => warnings.push(message),
  })
  return {
    queue,
    warnings,
    load() {
      queue.replay(use())
      loaded = true
    },
  }
}

test("await proxy does not hang, and the proxy is not a primitive, a thenable or JSON", async () => {
  const { queue } = manual(() => ({}))
  const proxy = queue.proxy as Record<PropertyKey, unknown>
  expect(proxy.then).toBeUndefined()
  expect(proxy[Symbol.toPrimitive]).toBeUndefined()
  expect(proxy.toJSON).toBeUndefined()
  expect(await queue.proxy).toBe(queue.proxy)
  expect(JSON.stringify({ proxy })).toBe("{}")
})

test("a call at any depth replays with its receiver, and a call that throws is logged without stopping the rest", () => {
  const seen: string[] = []
  const sdk = {
    a: {
      b: {
        tag: "b",
        c(this: { tag: string }, value: string) {
          seen.push(`${this.tag}:${value}`)
        },
      },
    },
    boom() {
      throw new Error("bad")
    },
    last: (value: string) => seen.push(value),
  }
  const { queue, warnings, load } = manual(() => sdk)
  const proxy = queue.proxy as typeof sdk
  proxy.a.b.c("1")
  proxy.boom()
  proxy.last("2")
  load()
  expect(seen).toEqual(["b:1", "2"])
  expect(warnings).toEqual(['[scripts] proxy call "boom" threw: bad'])
})

test("the proxy itself is called when the SDK is a function", () => {
  const seen: unknown[] = []
  const { queue, load } = manual(
    () =>
      (...args: unknown[]) =>
        seen.push(args),
  )
  queue.proxy("a", 1)
  load()
  expect(seen).toEqual([["a", 1]])
})

test("past the cap the oldest calls are dropped with one warning", () => {
  const seen: number[] = []
  const { queue, warnings, load } = manual(() => ({ push: (n: number) => seen.push(n) }))
  for (let n = 0; n < QUEUE_LIMIT + 5; n++) queue.proxy.push(n)
  expect(warnings).toHaveLength(1)
  load()
  expect(seen).toHaveLength(QUEUE_LIMIT)
  expect(seen[0]).toBe(5)
  expect(seen.at(-1)).toBe(QUEUE_LIMIT + 4)
})

test("a call recorded while the queue replays runs after the ones before it", () => {
  const seen: string[] = []
  let queue!: ReturnType<typeof manual<{ one(): void; two(): void }>>
  const sdk = {
    one() {
      seen.push("one")
      queue.queue.proxy.two()
    },
    two: () => seen.push("two"),
  }
  queue = manual(() => sdk)
  queue.queue.proxy.one()
  queue.load()
  expect(seen).toEqual(["one", "two"])
})

interface Gtag {
  gtag(command: "event", name: string, params?: Record<string, string>): void
  analytics: { track(name: string): void }
}

test("proxy is typed as the SDK type: a right call checks and a wrong argument does not", () => {
  const script = { proxy: undefined as unknown as Gtag } as Pick<UseScript<Gtag, never>, "proxy">
  const calls = () => {
    script.proxy.gtag("event", "x")
    script.proxy.analytics.track("x")
    // @ts-expect-error "config" is not a gtag command
    script.proxy.gtag("config", "x")
    // @ts-expect-error name must be a string
    script.proxy.analytics.track(1)
    // @ts-expect-error no such member
    script.proxy.missing()
  }
  expect(calls).toBeInstanceOf(Function)
})
