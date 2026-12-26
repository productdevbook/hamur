import { afterEach, expect, setSystemTime, spyOn, test } from "bun:test"
import { bodyETag, defineCachedFunction, setShortCacheDigest, sha256 } from "../server/cache.ts"
import { unmountStorage } from "../server/storage/index.ts"
import { platformSteps } from "./bun.ts"

const base = "bun-cache-keys"

afterEach(async () => {
  setShortCacheDigest(undefined)
  setSystemTime()
  await unmountStorage(base)
})

test("short keys keep the portable digest and read entries written before preset startup", async () => {
  setShortCacheDigest(undefined)
  const keys = ["", "abc", "\0", "a\0b", "é", "e\u0301", "🍞", "\ud800", "\udfff", "é".repeat(512)]
  const portable = await Promise.all(keys.map(sha256))
  let calls = 0
  const read = () =>
    defineCachedFunction(
      function bread(key: string) {
        return { key, calls: ++calls }
      },
      { base, maxAge: 60, integrity: "v1", getKey: (key) => key },
    )
  const before = read()
  const key = "a\0🍞\udfff"
  const stored = await before.resolveKeys(key)
  expect((await before(key)).calls).toBe(1)
  platformSteps({})
  const digest = spyOn(crypto.subtle, "digest")
  try {
    expect(await Promise.all(keys.map(sha256))).toEqual(portable)
    const after = read()
    expect(await after.resolveKeys(key)).toEqual(stored)
    expect((await after(key)).calls).toBe(1)
    expect(digest).not.toHaveBeenCalled()
    await bodyETag(new Uint8Array([1]))
    expect(digest).toHaveBeenCalledTimes(1)
  } finally {
    digest.mockRestore()
  }
})

test("a key over 1024 UTF-8 bytes waits for Web Crypto and observes expiry during hashing", async () => {
  platformSteps({})
  let calls = 0
  const read = defineCachedFunction(() => ++calls, {
    base,
    maxAge: 1,
    swr: false,
    getKey: () => "é".repeat(512) + "x",
  })
  const start = Date.now()
  setSystemTime(new Date(start))
  expect(await read()).toBe(1)
  const pending = Promise.withResolvers<void>()
  const resume = Promise.withResolvers<void>()
  const hash = crypto.subtle.digest.bind(crypto.subtle)
  const digest = spyOn(crypto.subtle, "digest").mockImplementationOnce(async (algorithm, bytes) => {
    pending.resolve()
    await resume.promise
    return hash(algorithm, bytes)
  })
  try {
    const hit = read()
    await pending.promise
    setSystemTime(new Date(start + 1000))
    resume.resolve()
    expect(await hit).toBe(2)
    expect(digest).toHaveBeenCalledTimes(1)
  } finally {
    resume.resolve()
    digest.mockRestore()
  }
})
