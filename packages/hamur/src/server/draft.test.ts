import { afterEach, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { defineCachedFunction, cachedHandler } from "./cache.ts"
import { flushSignedCookies, getCookie, setCookie } from "./cookie.ts"
import { configureAppKey } from "./crypto/app-key.ts"
import { DRAFT_COOKIE, isDraftRequest, readDraftMode, VERCEL_BYPASS_COOKIE } from "./draft.ts"
import { DRAFT_MAX_AGE, setDraftBypass, useDraftMode } from "./draft-mode.ts"
import { createEvent, eventInternals } from "./event.ts"
import { runHandler } from "./handler.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage, useStorage } from "./storage/index.ts"
import { linkRequest } from "./telemetry/request-id.ts"
import type { SiteConfig } from "../config/types.ts"

const silent = { dev: false, warn: () => {} }
const key = (fill: number) => btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => (fill * 31 + i * 7) & 0xff)))
const BUILD = { buildId: "0123456789abcdef", dev: false, path: "/" }

beforeEach(() => configureAppKey(key(1), silent))
afterEach(() => {
  configureAppKey(undefined, silent)
  setDraftBypass(undefined)
  setSystemTime()
})

const T0 = new Date("2026-11-18T12:00:00Z")
const seconds = (date: Date) => Math.floor(date.getTime() / 1000)

const request = (cookie?: string) =>
  createEvent(new Request("http://localhost/blog/a", cookie ? { headers: { cookie } } : {}))

/** The cookie a browser sends back after `enable()` on a request of `build`. */
async function enabledCookie(build = BUILD): Promise<{ pair: string; line: string }> {
  const event = request()
  await readDraftMode(event, build)
  useDraftMode(event).enable()
  await flushSignedCookies(event)
  const line = event.response.headers.getSetCookie().find((entry) => entry.startsWith(`${DRAFT_COOKIE}=`))!
  return { pair: line.split(";")[0]!, line }
}

/** A draft cookie signed with the app key over `value`, as a browser sends it back. */
async function signed(value: string): Promise<string> {
  const event = request()
  setCookie(event, DRAFT_COOKIE, value, { signed: true })
  await flushSignedCookies(event)
  return event.response.headers.getSetCookie()[0]!.split(";")[0]!
}

async function draftOf(cookie: string, build = BUILD): Promise<boolean> {
  const event = request(cookie)
  await readDraftMode(event, build)
  return useDraftMode(event).enabled
}

describe("useDraftMode cookie", () => {
  test("enable() signs the build id, the issue time and the lifetime with the app key, and the cookie it sets makes the next request a draft request", async () => {
    setSystemTime(T0)
    const { pair, line } = await enabledCookie()
    expect(pair).toMatch(
      new RegExp(`^${DRAFT_COOKIE}=${BUILD.buildId}\\.${seconds(T0)}\\.${DRAFT_MAX_AGE}\\.[A-Za-z0-9_-]{43}$`),
    )
    expect(line).toContain(`Max-Age=${DRAFT_MAX_AGE}`)
    expect(line).toContain("HttpOnly")
    expect(line).toContain("Secure")
    expect(line).toContain("SameSite=None")
    expect(line).toContain("Path=/")
    expect(await draftOf(pair)).toBe(true)
    expect(await draftOf("")).toBe(false)
  })

  test("under hamur dev the cookie is SameSite=Lax without Secure, under app.baseURL", async () => {
    const { line } = await enabledCookie({ ...BUILD, dev: true, path: "/app/" })
    expect(line).toContain("SameSite=Lax")
    expect(line).not.toContain("Secure")
    expect(line).toContain("Path=/app/")
  })

  test("a tampered MAC, a forged value, an unsigned build id and another cookie's MAC are ignored", async () => {
    const { pair } = await enabledCookie()
    const mac = pair.slice(pair.lastIndexOf(".") + 1)
    const flipped = `${pair.slice(0, -1)}${pair.endsWith("A") ? "B" : "A"}`
    expect(await draftOf(flipped)).toBe(false)
    expect(await draftOf(`${DRAFT_COOKIE}=ffffffffffffffff.${pair.split(".")[1]}.${DRAFT_MAX_AGE}.${mac}`)).toBe(false)
    expect(
      await draftOf(`${DRAFT_COOKIE}=${BUILD.buildId}.${Number(pair.split(".")[1]) + 1}.${DRAFT_MAX_AGE}.${mac}`),
    ).toBe(false)
    expect(await draftOf(`${DRAFT_COOKIE}=${BUILD.buildId}.${pair.split(".")[1]}.999999999.${mac}`)).toBe(false)
    expect(await draftOf(`${DRAFT_COOKIE}=${BUILD.buildId}`)).toBe(false)
    expect(await draftOf(`${DRAFT_COOKIE}=1`)).toBe(false)
    expect(
      await draftOf(`other=${pair.slice(DRAFT_COOKIE.length + 1)}; ${DRAFT_COOKIE}=${BUILD.buildId}.${"A".repeat(43)}`),
    ).toBe(false)
  })

  test("a cookie counts for maxAge seconds after enable(), one day by default, and no longer", async () => {
    setSystemTime(T0)
    const { pair } = await enabledCookie()
    setSystemTime(new Date(T0.getTime() + (DRAFT_MAX_AGE - 1) * 1000))
    expect(await draftOf(pair)).toBe(true)
    setSystemTime(new Date(T0.getTime() + DRAFT_MAX_AGE * 1000))
    expect(await draftOf(pair)).toBe(false)

    setSystemTime(T0)
    const event = request()
    await readDraftMode(event, BUILD)
    useDraftMode(event).enable({ maxAge: 600 })
    await flushSignedCookies(event)
    const [line] = event.response.headers.getSetCookie()
    expect(line).toContain("Max-Age=600")
    const short = line!.split(";")[0]!
    setSystemTime(new Date(T0.getTime() + 599_000))
    expect(await draftOf(short)).toBe(true)
    setSystemTime(new Date(T0.getTime() + 600_000))
    expect(await draftOf(short)).toBe(false)
  })

  test("a value issued in the future, or of the wrong shape, is ignored even when its signature verifies", async () => {
    setSystemTime(T0)
    expect(await draftOf(await signed(`${BUILD.buildId}.${seconds(T0) + 30}.${DRAFT_MAX_AGE}`))).toBe(true)
    expect(await draftOf(await signed(`${BUILD.buildId}.${seconds(T0) + 3600}.${DRAFT_MAX_AGE}`))).toBe(false)
    expect(await draftOf(await signed(BUILD.buildId))).toBe(false)
    expect(await draftOf(await signed(`${BUILD.buildId}.${seconds(T0)}`))).toBe(false)
    expect(await draftOf(await signed(`${BUILD.buildId}.${seconds(T0)}.0`))).toBe(false)
    expect(await draftOf(await signed(`${BUILD.buildId}.-1.${DRAFT_MAX_AGE}`))).toBe(false)
  })

  test("enable() refuses a maxAge that is not a positive whole number of seconds", async () => {
    const event = request()
    await readDraftMode(event, BUILD)
    for (const maxAge of [0, -1, 1.5, Number.NaN, Infinity])
      expect(() => useDraftMode(event).enable({ maxAge })).toThrow(
        "HAMUR_E2483 useDraftMode maxAge must be a positive whole number of seconds",
      )
  })

  test("a cookie of another build is ignored, so a deploy ends draft mode", async () => {
    const { pair } = await enabledCookie()
    expect(await draftOf(pair, { ...BUILD, buildId: "fedcba9876543210" })).toBe(false)
  })

  test("a cookie counts for the tenant of the request that enabled it alone; one of an app without tenants is as before", async () => {
    const of = (tenant: string | null | undefined, cookie?: string) => {
      const event = request(cookie)
      eventInternals(event).tenant = tenant ? ({ tenant } as SiteConfig) : (tenant as null | undefined)
      return event
    }
    const isDraft = async (tenant: string | null | undefined, cookie: string) =>
      (await readDraftMode(of(tenant, cookie), BUILD)).enabled
    const enabledBy = async (tenant: string | null | undefined) => {
      const event = of(tenant)
      await readDraftMode(event, BUILD)
      useDraftMode(event).enable()
      await flushSignedCookies(event)
      return event.response.headers.getSetCookie()[0]!.split(";")[0]!
    }
    const sites = ["a", "a.b", "b", null]
    for (const site of sites) {
      const cookie = await enabledBy(site)
      for (const other of sites)
        expect([site, other, await isDraft(other, cookie)]).toEqual([site, other, site === other])
    }
    const plain = await enabledBy(undefined)
    expect(decodeURIComponent(plain).split(".")).toHaveLength(4)
    expect([await isDraft(undefined, plain), await isDraft("a", plain)]).toEqual([true, false])
  })

  test("a cookie signed with another app key is ignored; one signed with a rotated key still counts", async () => {
    const { pair } = await enabledCookie()
    configureAppKey(key(2), silent)
    expect(await draftOf(pair)).toBe(false)
    configureAppKey(`${key(2)},${key(1)}`, silent)
    expect(await draftOf(pair)).toBe(true)
  })

  test("enable() without HAMUR_KEY throws, and a request with a draft cookie is no draft request", async () => {
    const { pair } = await enabledCookie()
    configureAppKey(undefined, silent)
    const event = request(pair)
    await readDraftMode(event, BUILD)
    expect(useDraftMode(event).enabled).toBe(false)
    expect(() => useDraftMode(event).enable()).toThrow("HAMUR_E2484 useDraftMode needs HAMUR_KEY; run hamur create-key")
    expect(event.response.headers.getSetCookie()).toEqual([])
  })

  test("enable() on an event the app handler did not serve throws", () => {
    expect(() => useDraftMode(request()).enable()).toThrow(
      "HAMUR_E2485 useDraftMode needs the event of a request the app handler serves",
    )
  })

  test("disable() deletes the cookie with the attributes it was set with", async () => {
    const event = request()
    await readDraftMode(event, BUILD)
    useDraftMode(event).disable()
    const [line] = event.response.headers.getSetCookie()
    expect(line).toStartWith(`${DRAFT_COOKIE}=;`)
    expect(line).toContain("Max-Age=0")
    expect(line).toContain("Path=/")
    expect(line).toContain("HttpOnly")
  })

  test("on vercel enable() also sets __prerender_bypass to the ISR bypass token, and disable() deletes it", async () => {
    setDraftBypass(() => "bypass-token-of-at-least-32-characters")
    const event = request()
    await readDraftMode(event, BUILD)
    useDraftMode(event).enable()
    await flushSignedCookies(event)
    const bypass = event.response.headers.getSetCookie().find((line) => line.startsWith(`${VERCEL_BYPASS_COOKIE}=`))!
    expect(bypass).toStartWith(`${VERCEL_BYPASS_COOKIE}=bypass-token-of-at-least-32-characters;`)
    expect(bypass).toContain("HttpOnly")
    expect(bypass).toContain("Secure")
    const off = request()
    await readDraftMode(off, BUILD)
    useDraftMode(off).disable()
    expect(off.response.headers.getSetCookie().map((line) => line.split("=")[0])).toEqual([
      DRAFT_COOKIE,
      VERCEL_BYPASS_COOKIE,
    ])
  })
})

describe("isDraftRequest", () => {
  test("is true for a request called in process from a draft request, and false without a recorded state", async () => {
    const { pair } = await enabledCookie()
    const outer = request(pair)
    await readDraftMode(outer, BUILD)
    const inner = request()
    linkRequest(inner.request, outer)
    expect(isDraftRequest(inner)).toBe(true)
    expect(isDraftRequest(request(pair))).toBe(false)
    expect(eventInternals(request()).draft).toBeUndefined()
  })
})

describe("cache bypass", () => {
  async function draftEvent(path = "/blog/a"): Promise<ReturnType<typeof request>> {
    const { pair } = await enabledCookie()
    const event = createEvent(new Request(`http://localhost${path}`, { headers: { cookie: pair } }))
    await readDraftMode(event, BUILD)
    return event
  }

  test("defineCachedFunction runs its function for a draft request and neither reads nor writes an entry", async () => {
    const base = "draft-functions"
    mountStorage(base, memoryDriver())
    let calls = 0
    const fn = defineCachedFunction(async (_event: ReturnType<typeof request>) => ++calls, {
      maxAge: 60,
      base,
      getKey: () => "k",
    })
    expect(await fn(request())).toBe(1)
    expect(await fn(request())).toBe(1)
    const keys = await useStorage(base).getKeys()
    expect(await fn(await draftEvent())).toBe(2)
    expect(await fn(await draftEvent())).toBe(3)
    expect(await useStorage(base).getKeys()).toEqual(keys)
    expect(await fn(request())).toBe(1)
  })

  test("a cached handler runs its handler on the real event of a draft request, cookies included, and stores nothing", async () => {
    const base = "draft-handlers"
    mountStorage(base, memoryDriver())
    let calls = 0
    const seen: Array<string | undefined> = []
    const handler = cachedHandler((event) => (seen.push(getCookie(event, DRAFT_COOKIE)), { n: ++calls }), {
      maxAge: 60,
      base,
    })
    expect(await (await runHandler(handler, request())).json()).toEqual({ n: 1 })
    const keys = await useStorage(base).getKeys()
    const draft = await draftEvent()
    expect(await (await runHandler(handler, draft)).json()).toEqual({ n: 2 })
    expect(seen[1]).toBe(getCookie(draft, DRAFT_COOKIE))
    expect(seen[1]).toBeDefined()
    expect(await useStorage(base).getKeys()).toEqual(keys)
    expect(await (await runHandler(handler, request())).json()).toEqual({ n: 1 })
    expect(seen).toHaveLength(2)
  })
})
