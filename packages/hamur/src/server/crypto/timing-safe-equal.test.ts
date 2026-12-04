import { describe, expect, test } from "bun:test"
import { digestEqual } from "./digest-equal.ts"
import { timingSafeEqual } from "./timing-safe-equal.ts"

describe("timingSafeEqual", () => {
  test("strings compare as UTF-8, bytes as they are", () => {
    expect(timingSafeEqual("çalı", "çalı")).toBe(true)
    expect(timingSafeEqual("çalı", "cali")).toBe(false)
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true)
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false)
  })

  test("a different length is unequal in both directions, also when one side is a prefix of the other or empty", () => {
    expect(timingSafeEqual("abc", "abcd")).toBe(false)
    expect(timingSafeEqual("abcd", "abc")).toBe(false)
    expect(timingSafeEqual("", "a")).toBe(false)
    expect(timingSafeEqual("a", "")).toBe(false)
    expect(timingSafeEqual("", "")).toBe(true)
    expect(timingSafeEqual(new Uint8Array([1, 0]), new Uint8Array([1]))).toBe(false)
  })

  test("a difference in the last byte is found", () => {
    const a = new Uint8Array(1024).fill(7)
    const b = a.slice()
    b[1023] = 8
    expect(timingSafeEqual(a, b)).toBe(false)
  })
})

describe("digestEqual", () => {
  test("compares strings of any length through one digest length", async () => {
    expect(await digestEqual("s3cret", "s3cret")).toBe(true)
    expect(await digestEqual("s3cret", "s3cret!")).toBe(false)
    expect(await digestEqual("", "x".repeat(10_000))).toBe(false)
    expect(await digestEqual("x".repeat(10_000), "x".repeat(10_000))).toBe(true)
    expect(await digestEqual("\u00e9", "e\u0301")).toBe(false)
  })
})
