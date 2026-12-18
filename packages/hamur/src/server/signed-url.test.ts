import { afterEach, beforeEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { configureAppKey } from "./crypto/app-key.ts"
import { createEvent } from "./event.ts"
import { signURL, verifySignedURL } from "./signed-url.ts"

const keyText = (fill: number) =>
  btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => (fill * 31 + i * 7) & 0xff)))
const NEW = keyText(1)
const OLD = keyText(2)
const silent = { dev: false, warn: () => {} }
const NOW = new Date("2026-12-03T10:00:00Z")
const FORBIDDEN = { status: 403, message: "Invalid or expired link" }

const at = (path: string) => createEvent(new Request(`http://localhost${path}`))
const accepts = (path: string, purpose?: string) => verifySignedURL(at(path), purpose === undefined ? {} : { purpose })

beforeEach(() => {
  setSystemTime(NOW)
  configureAppKey(NEW, silent)
})
afterEach(() => {
  setSystemTime()
  configureAppKey(undefined, silent)
})

describe("signURL", () => {
  test("appends expires (now plus ttl, default 3600) and a base64url signature to the query", async () => {
    const url = new URL(await signURL("/unsubscribe?list=news"), "http://localhost")
    expect(url.pathname).toBe("/unsubscribe")
    expect(url.searchParams.get("list")).toBe("news")
    expect(url.searchParams.get("expires")).toBe(String(NOW.getTime() / 1000 + 3600))
    expect(url.searchParams.get("signature")).toMatch(/^[A-Za-z0-9_-]{43}$/)
    const short = new URL(await signURL("/a", { ttl: 60 }), "http://localhost")
    expect(short.searchParams.get("expires")).toBe(String(NOW.getTime() / 1000 + 60))
  })

  test("a path that is not an app path throws the TypeError", async () => {
    await expect(signURL("https://x")).rejects.toThrow(
      'HAMUR_E2292 signURL takes an app path that starts with "/" (got "https://x")',
    )
    for (const path of ["//evil.example/a", "/\\evil.example/a", "unsubscribe"])
      await expect(signURL(path)).rejects.toThrow(`signURL takes an app path that starts with "/" (got "${path}")`)
  })

  test("a ttl that is not a positive integer throws", async () => {
    for (const ttl of [0, -1, 1.5, Number.NaN])
      await expect(signURL("/a", { ttl })).rejects.toThrow("signURL ttl must be a positive integer of seconds")
  })
})

describe("verifySignedURL", () => {
  test("accepts the link it signed, and the link with its query in another order", async () => {
    const signed = await signURL("/unsubscribe?user=42&list=news&list=deals", { purpose: "unsubscribe" })
    await expect(accepts(signed, "unsubscribe")).resolves.toBeUndefined()
    const url = new URL(signed, "http://localhost")
    const reversed = new URLSearchParams([...url.searchParams].reverse())
    await expect(accepts(`${url.pathname}?${reversed}`, "unsubscribe")).resolves.toBeUndefined()
  })

  test("a changed query, path or signature, and a missing or repeated one, answer 403", async () => {
    const signed = await signURL("/unsubscribe?user=42")
    const url = new URL(signed, "http://localhost")
    const signature = url.searchParams.get("signature")!
    const expires = url.searchParams.get("expires")!
    const cases = [
      signed.replace("user=42", "user=43"),
      `${signed}&extra=1`,
      signed.replace("/unsubscribe", "/confirm"),
      signed.replace(`expires=${expires}`, `expires=${Number(expires) + 1}`),
      `/unsubscribe?user=42&expires=${expires}`,
      `/unsubscribe?user=42&signature=${signature}`,
      `${signed}&signature=${signature}`,
      signed.replace(signature, `${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`),
      `${signed}=`,
    ]
    for (const path of cases) await expect(accepts(path)).rejects.toMatchObject(FORBIDDEN)
  })

  test("a link signed for another purpose answers 403", async () => {
    const signed = await signURL("/confirm?user=42", { purpose: "confirm-email" })
    await expect(accepts(signed, "unsubscribe")).rejects.toMatchObject(FORBIDDEN)
    await expect(accepts(signed)).rejects.toMatchObject(FORBIDDEN)
    await expect(accepts(signed, "confirm-email")).resolves.toBeUndefined()
  })

  test("an expired link answers 403 by the server's clock", async () => {
    const signed = await signURL("/unsubscribe?user=42", { ttl: 60 })
    setSystemTime(new Date(NOW.getTime() + 59_000))
    await expect(accepts(signed)).resolves.toBeUndefined()
    setSystemTime(new Date(NOW.getTime() + 60_000))
    await expect(accepts(signed)).rejects.toMatchObject(FORBIDDEN)
  })

  test("the keys of the last 1,000 purposes are kept: one used again stays, the least recent is derived again and still verifies", async () => {
    const derive = spyOn(crypto.subtle, "deriveKey")
    try {
      const first = await signURL("/a", { purpose: "kept-first" })
      const second = await signURL("/a", { purpose: "kept-second" })
      for (let i = 0; i < 998; i++) await signURL("/a", { purpose: `kept-${i}` })
      await accepts(first, "kept-first")
      await signURL("/a", { purpose: "kept-last" })
      derive.mockClear()
      await accepts(first, "kept-first")
      expect(derive).toHaveBeenCalledTimes(0)
      await accepts(second, "kept-second")
      expect(derive).toHaveBeenCalledTimes(1)
    } finally {
      derive.mockRestore()
    }
  })

  test("a link signed under the old key verifies after rotation, and not once the old key is dropped", async () => {
    configureAppKey(OLD, silent)
    const signed = await signURL("/unsubscribe?user=42")
    configureAppKey(`${NEW},${OLD}`, silent)
    await expect(accepts(signed)).resolves.toBeUndefined()
    configureAppKey(NEW, silent)
    await expect(accepts(signed)).rejects.toMatchObject(FORBIDDEN)
  })
})
