import { afterEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { createAppHandler } from "../runtime/handler.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { readsOf } from "../../../../tests/utils/server-reads.ts"
import { configureAppKey } from "./crypto/app-key.ts"
import { fromBase64Url } from "./crypto/base64url.ts"
import { parseCookies } from "../shared/cookie.ts"
import { createConsoleSink, createLogger } from "../log/index.ts"
import { createEvent, setServerLogger } from "./event.ts"
import { eventHandler } from "./handler.ts"
import { flushSessions, renewSessions, seal, storedSessionId, unseal, useOwnedSession, useSession } from "./session.ts"
import {
  defaultStorage,
  mountStorage,
  noDefaultStorage,
  unmountStorage,
  useStorage,
  type StorageDriver,
} from "./storage/index.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { sendRedirect } from "./utils.ts"
import { defineHandler } from "../runtime/function.ts"
import type { LazyRoute } from "../app/routes.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"

const password = "a-password-that-is-32-chars-long"
const other = "another-password-of-32-characters"

afterEach(() => {
  setSystemTime()
  setServerLogger(createLogger({ sink: createConsoleSink("json") }))
})

const event = (cookie?: string) => createEvent(new Request("http://localhost/", cookie ? { headers: { cookie } } : {}))

function sent(e: ReturnType<typeof event>): string[] {
  return e.response.headers.getSetCookie()
}

function cookieValue(e: ReturnType<typeof event>, name = "__Host-hamur-session"): string {
  const header = sent(e).find((cookie) => cookie.startsWith(`${name}=`))!
  return parseCookies(header.split(";")[0]!)[name]!
}

async function issued(data: Record<string, unknown>, options: Parameters<typeof useSession>[1] = { password }) {
  const first = event()
  const session = await useSession(first, options)
  await session.update(data)
  return {
    id: session.id,
    cookie: cookieValue(first, options.name ?? sent(first)[0]!.split("=")[0]),
    header: sent(first)[0]!,
  }
}

test("a request without the cookie gets an empty session with an id and no set-cookie", async () => {
  const e = event()
  const session = await useSession(e, { password })
  expect(session.data).toEqual({})
  expect(session.id).toMatch(/^[0-9a-f-]{36}$/)
  expect(sent(e)).toEqual([])
})

test("update seals the data into the cookie and the next request reads it back", async () => {
  const marker = "plaintext-marker-7f3b9c1e5a2d4086-lovelace"
  const { id, cookie, header } = await issued({ user: marker, roles: ["admin"] })
  expect(header).toStartWith("__Host-hamur-session=1.")
  expect(header).toContain("Path=/; HttpOnly; Secure; SameSite=Lax")
  expect(header).not.toContain("Max-Age")
  expect(cookie).not.toContain(marker)
  expect(cookie).not.toContain(btoa(marker).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_"))
  const next = await useSession(event(`__Host-hamur-session=${cookie}`), { password })
  expect(next.id).toBe(id)
  expect(next.data).toEqual({ user: marker, roles: ["admin"] })
})

test("update merges, keeps the id, and every seal uses a new salt and iv", async () => {
  const e = event()
  const session = await useSession(e, { password })
  await session.update({ a: 1 })
  const first = cookieValue(e)
  await session.update({ b: 2 })
  const second = cookieValue(e)
  expect(sent(e)).toHaveLength(1)
  expect(session.data).toEqual({ a: 1, b: 2 })
  expect(first.split(".")[1]).not.toBe(second.split(".")[1])
  expect(first.split(".")[2]).not.toBe(second.split(".")[2])
  expect((await useSession(event(`__Host-hamur-session=${second}`), { password })).data).toEqual({ a: 1, b: 2 })
})

test("useSession returns the same session for one event and name", async () => {
  const e = event()
  const a = await useSession(e, { password })
  await a.update({ n: 1 })
  expect(await useSession(e, { password })).toBe(a)
})

test("a tampered cookie reads as an empty session", async () => {
  const { id, cookie } = await issued({ user: "ada" })
  const [version, salt, iv, body] = cookie.split(".") as [string, string, string, string]
  const flip = (text: string, at: number) => text.slice(0, at) + (text[at] === "A" ? "B" : "A") + text.slice(at + 1)
  const variants = [
    [version, flip(salt, 3), iv, body],
    [version, salt, flip(iv, 3), body],
    [version, salt, iv, flip(body, 5)],
    [version, salt, iv, flip(body, body.length - 2)],
    [version, salt, iv, body.slice(0, -4)],
    ["2", salt, iv, body],
    [version, salt, iv],
    [version, salt, iv, `${body}!`],
    [version, salt, iv, ""],
  ].map((parts) => parts.join("."))
  for (const value of [...variants, "garbage", "", "x".repeat(5000)]) {
    const session = await useSession(event(`__Host-hamur-session=${encodeURIComponent(value)}`), { password })
    expect(session.data).toEqual({})
    expect(session.id).not.toBe(id)
  }
})

test("a cookie sealed with another password or for another cookie name reads as empty", async () => {
  const { cookie } = await issued({ user: "ada" })
  expect((await useSession(event(`__Host-hamur-session=${cookie}`), { password: other })).data).toEqual({})
  expect((await useSession(event(`other=${cookie}`), { password, name: "other" })).data).toEqual({})
})

test("maxAge: the cookie carries the remaining Max-Age and the session expires from its creation", async () => {
  setSystemTime(new Date(1_000_000))
  const first = event()
  const session = await useSession(first, { password, maxAge: 60 })
  await session.update({ a: 1 })
  expect(sent(first)[0]).toContain("Max-Age=60")
  const cookie = cookieValue(first)

  setSystemTime(new Date(1_000_000 + 30_000))
  const second = event(`__Host-hamur-session=${cookie}`)
  const later = await useSession(second, { password, maxAge: 60 })
  expect(later.data).toEqual({ a: 1 })
  await later.update({ b: 2 })
  expect(sent(second)[0]).toContain("Max-Age=30")

  setSystemTime(new Date(1_000_000 + 60_000))
  expect(
    (await useSession(event(`__Host-hamur-session=${cookieValue(second)}`), { password, maxAge: 60 })).data,
  ).toEqual({})
})

test("clear empties the session, gives a new id and deletes the cookie with the same attributes", async () => {
  const { id, cookie } = await issued({ user: "ada" }, { password, cookie: { path: "/app", domain: "example.com" } })
  const e = event(`hamur-session=${cookie}`)
  const session = await useSession(e, { password, cookie: { path: "/app", domain: "example.com" } })
  expect(session.data).toEqual({ user: "ada" })
  await session.clear()
  expect(session.data).toEqual({})
  expect(session.id).not.toBe(id)
  const header = sent(e)[0]!
  expect(header).toStartWith(
    "hamur-session=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Domain=example.com; Path=/app",
  )
})

test("cookie options override the defaults; name picks the cookie", async () => {
  const { header } = await issued({ a: 1 }, { password, name: "sid", cookie: { sameSite: "strict", secure: false } })
  expect(header).toStartWith("sid=1.")
  expect(header).toContain("SameSite=Strict")
  expect(header).not.toContain("Secure")
})

test("a password under 32 characters throws, and the message does not hold the password", () => {
  const secret = "short-secret-never-in-a-message"
  let message = ""
  try {
    useSession(event(), { password: secret })
  } catch (error) {
    message = (error as Error).message
  }
  expect(message).toContain("HAMUR_E2271 useSession needs a password of at least 32 characters")
  expect(message).not.toContain(secret)
  expect(() => useSession(event(), { password: "x".repeat(31) })).toThrow(
    "HAMUR_E2271 useSession needs a password of at least 32 characters",
  )
  configureAppKey(undefined, { dev: false, warn: () => {} })
  expect(() => useSession(event(), {})).toThrow(
    "HAMUR_KEY is not set; run hamur create-key --env, or set it in the deployment",
  )
  expect(() => useSession(event(), { password, maxAge: 0 })).toThrow(
    "HAMUR_E2279 useSession maxAge must be at least 1 second",
  )
  expect(() => useSession(event(), { password, maxAge: 0.5 })).toThrow("HAMUR_E2279")
})

test("keys like __proto__ in data stay plain data", async () => {
  const e = event()
  const session = await useSession(e, { password })
  await session.update(JSON.parse('{"__proto__":{"admin":true},"constructor":"c"}'))
  expect(Object.getPrototypeOf(session.data)).toBe(Object.prototype)
  expect((session.data as { admin?: unknown }).admin).toBeUndefined()
  const next = await useSession(event(`__Host-hamur-session=${cookieValue(e)}`), { password })
  expect(Object.getOwnPropertyDescriptor(next.data, "__proto__")?.value).toEqual({ admin: true })
  expect(({} as { admin?: unknown }).admin).toBeUndefined()
  await expect(session.update("x" as never)).rejects.toThrow("HAMUR_E2286 session.update takes an object")
})

test("data too large for two chunks throws instead of being dropped by the browser", async () => {
  const session = await useSession(event(), { password })
  await expect(session.update({ blob: "x".repeat(6000) })).rejects.toThrow(
    'cookie "__Host-hamur-session" would need more than 6144 bytes; keep the data in a session store',
  )
})

test("seal and unseal round-trip; a valid seal of a non-session value reads as an empty session", async () => {
  const value = await seal({ x: 1 }, password, "n")
  expect(await unseal(value, password, "n")).toEqual({ x: 1 })
  expect(await unseal(value, password, "m")).toBeUndefined()
  expect((await useSession(event(`n=${value}`), { password, name: "n" })).data).toEqual({})
})

test("concurrent updates all land, in call order, in the state and the cookie", async () => {
  const e = event()
  const session = await useSession(e, { password })
  await Promise.all([session.update({ a: 1 }), session.update({ b: 2 }), session.update({ a: 3 })])
  expect(session.data).toEqual({ a: 3, b: 2 })
  expect(sent(e)).toHaveLength(1)
  expect((await useSession(event(`__Host-hamur-session=${cookieValue(e)}`), { password })).data).toEqual({ a: 3, b: 2 })
})

test("clear while an update is pending ends cleared, with only the delete header", async () => {
  const e = event()
  const session = await useSession(e, { password })
  const pending = session.update({ user: "admin" })
  await session.clear()
  await pending
  expect(session.data).toEqual({})
  expect(sent(e)).toHaveLength(1)
  expect(sent(e)[0]).toStartWith("__Host-hamur-session=; Max-Age=0")
})

test("a failed update does not block the next one", async () => {
  const session = await useSession(event(), { password })
  await expect(session.update({ blob: "x".repeat(6000) })).rejects.toThrow("would need more than 6144 bytes")
  await session.update({ ok: true })
  expect(session.data).toEqual({ ok: true })
})

test("a second useSession for the same cookie name with other options throws", async () => {
  const e = event()
  await useSession(e, { password, maxAge: 60, cookie: { path: "/a" } })
  expect(await useSession(e, { password, maxAge: 60, cookie: { path: "/a" } })).toBeDefined()
  expect(() => useSession(e, { password: other, maxAge: 60, cookie: { path: "/a" } })).toThrow("other options")
  expect(() => useSession(e, { password, cookie: { path: "/a" } })).toThrow("other options")
  expect(() => useSession(e, { password, maxAge: 60, cookie: { path: "/b" } })).toThrow("other options")
  expect(() => useSession(e, { password, maxAge: 60 })).toThrow("other options")
  expect(await useSession(e, { password: other, name: "second" })).toBeDefined()
})

test("under a second left still gives Max-Age=1, not 0", async () => {
  setSystemTime(new Date(1_000_000))
  const first = event()
  await (await useSession(first, { password, maxAge: 10 })).update({ a: 1 })
  setSystemTime(new Date(1_000_000 + 9_500))
  const second = event(`__Host-hamur-session=${cookieValue(first)}`)
  await (await useSession(second, { password, maxAge: 10 })).update({ b: 2 })
  expect(sent(second)[0]).toContain("Max-Age=1;")
})

test("100 forged cookies with fresh salts are rejected without deriving the master key again", async () => {
  await issued({ warm: true })
  const random = (bytes: number) =>
    btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes))))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "")
  const forged = () => ["1", random(16), random(12), random(48)].join(".")
  const derive = spyOn(crypto.subtle, "deriveBits")
  try {
    const sessions = await Promise.all(
      Array.from({ length: 100 }, () => useSession(event(`__Host-hamur-session=${forged()}`), { password })),
    )
    for (const session of sessions) expect(session.data).toEqual({})
    expect(derive).not.toHaveBeenCalled()
    await useSession(event(`__Host-hamur-session=${forged()}`), { password: crypto.randomUUID() })
    expect(derive).toHaveBeenCalledTimes(1)
  } finally {
    derive.mockRestore()
  }
})

test("storedSessionId: undefined for a new session, the id once opened or updated, undefined after clear", async () => {
  const first = event()
  const session = await useSession(first, { password })
  expect(storedSessionId(session)).toBeUndefined()
  await session.update({ user: 1 })
  expect(storedSessionId(session)).toBe(session.id)
  const next = event(`__Host-hamur-session=${cookieValue(first)}`)
  const opened = await useSession(next, { password })
  expect(storedSessionId(opened)).toBe(session.id)
  await opened.clear()
  expect(storedSessionId(opened)).toBeUndefined()
  const tampered = await useSession(event(`__Host-hamur-session=${cookieValue(first)}x`), { password })
  expect(storedSessionId(tampered)).toBeUndefined()
})

test("regenerate gives a new id and a new lifetime, keeps data, and writes the cookie", async () => {
  setSystemTime(new Date(1_000_000))
  const { id, cookie } = await issued({ user: "ada" }, { password, maxAge: 60 })
  setSystemTime(new Date(1_000_000 + 20_000))
  const e = event(`__Host-hamur-session=${cookie}`)
  const session = await useSession(e, { password, maxAge: 60 })
  await session.regenerate()
  expect(session.id).not.toBe(id)
  expect(session.data).toEqual({ user: "ada" })
  expect(storedSessionId(session)).toBe(session.id)
  expect(sent(e)).toHaveLength(1)
  expect(sent(e)[0]).toContain("Max-Age=60")
  setSystemTime(new Date(1_000_000 + 70_000))
  const next = await useSession(event(`__Host-hamur-session=${cookieValue(e)}`), { password, maxAge: 60 })
  expect(next.id).toBe(session.id)
  expect(next.data).toEqual({ user: "ada" })
})

test("regenerate({ data }) replaces the data; a near-expiry planted cookie does not shorten the login", async () => {
  setSystemTime(new Date(1_000_000))
  const { cookie } = await issued({ role: "admin", redirectTo: "https://evil.example" }, { password, maxAge: 60 })
  setSystemTime(new Date(1_000_000 + 59_000))
  const e = event(`__Host-hamur-session=${cookie}`)
  const session = await useSession(e, { password, maxAge: 60 })
  await session.regenerate({ data: { user: "ada" } })
  expect(session.data).toEqual({ user: "ada" })
  setSystemTime(new Date(1_000_000 + 100_000))
  expect((await useSession(event(`__Host-hamur-session=${cookieValue(e)}`), { password, maxAge: 60 })).data).toEqual({
    user: "ada",
  })
  await expect(session.regenerate({ data: "x" as never })).rejects.toThrow(
    "HAMUR_E2287 session.regenerate data must be an object",
  )
})

test("a write after the session expired mid-request deletes the cookie like clear", async () => {
  setSystemTime(new Date(1_000_000))
  const { cookie } = await issued({ user: "ada" }, { password, maxAge: 10 })
  setSystemTime(new Date(1_000_000 + 9_000))
  const e = event(`__Host-hamur-session=${cookie}`)
  const session = await useSession(e, { password, maxAge: 10 })
  expect(session.data).toEqual({ user: "ada" })
  setSystemTime(new Date(1_000_000 + 10_000))
  await session.update({ more: 1 })
  expect(session.data).toEqual({})
  expect(storedSessionId(session)).toBeUndefined()
  expect(sent(e)).toHaveLength(1)
  expect(sent(e)[0]).toStartWith("__Host-hamur-session=; Max-Age=0")
})

test("after regenerate the old cookie never opens the new id or anything written after it", async () => {
  const { id, cookie } = await issued({ visitor: true })
  const login = event(`__Host-hamur-session=${cookie}`)
  const session = await useSession(login, { password })
  await session.regenerate()
  await session.update({ user: "ada" })
  const old = await useSession(event(`__Host-hamur-session=${cookie}`), { password })
  expect(old.id).toBe(id)
  expect(old.id).not.toBe(session.id)
  expect(old.data).toEqual({ visitor: true })
})

test("regenerate on a new session stores it under a fresh id", async () => {
  const e = event()
  const session = await useSession(e, { password })
  const before = session.id
  await session.regenerate()
  expect(session.id).not.toBe(before)
  expect(storedSessionId(session)).toBe(session.id)
  expect((await useSession(event(`__Host-hamur-session=${cookieValue(e)}`), { password })).id).toBe(session.id)
})

test("updates and regenerate racing in one request end on the new id with every patch", async () => {
  const { id, cookie } = await issued({ a: 1 })
  const e = event(`__Host-hamur-session=${cookie}`)
  const session = await useSession(e, { password })
  await Promise.all([session.update({ b: 2 }), session.regenerate(), session.update({ user: "ada" })])
  expect(session.id).not.toBe(id)
  expect(sent(e)).toHaveLength(1)
  const next = await useSession(event(`__Host-hamur-session=${cookieValue(e)}`), { password })
  expect(next.id).toBe(session.id)
  expect(next.data).toEqual({ a: 1, b: 2, user: "ada" })
})

test("a parallel request on the old cookie can only write the old id with the old data back", async () => {
  const { id, cookie } = await issued({ visitor: true })
  const login = event(`__Host-hamur-session=${cookie}`)
  const parallel = event(`__Host-hamur-session=${cookie}`)
  const [fresh, stale] = await Promise.all([useSession(login, { password }), useSession(parallel, { password })])
  await Promise.all([fresh.regenerate().then(() => fresh.update({ user: "ada" })), stale.update({ seen: 1 })])
  const back = await useSession(event(`__Host-hamur-session=${cookieValue(parallel)}`), { password })
  expect(back.id).toBe(id)
  expect(back.data).toEqual({ visitor: true, seen: 1 })
  const loggedIn = await useSession(event(`__Host-hamur-session=${cookieValue(login)}`), { password })
  expect(loggedIn.id).not.toBe(id)
  expect(loggedIn.data).toEqual({ visitor: true, user: "ada" })
})

test("clear after a pending regenerate ends cleared with only the delete header", async () => {
  const { cookie } = await issued({ user: "ada" })
  const e = event(`__Host-hamur-session=${cookie}`)
  const session = await useSession(e, { password })
  const pending = session.regenerate()
  await session.clear()
  await pending
  expect(session.data).toEqual({})
  expect(storedSessionId(session)).toBeUndefined()
  expect(sent(e)).toHaveLength(1)
  expect(sent(e)[0]).toStartWith("__Host-hamur-session=; Max-Age=0")
})

const passwordA = "password-A-is-at-least-32-characters"
const passwordB = "password-B-is-at-least-32-characters"
const passwordC = "password-C-is-at-least-32-characters"

test("a cookie sealed with an older password opens under [B, A] with rotated true and is sealed with B on update", async () => {
  const old = await issued({ user: "ada" }, { password: passwordA })
  const e = event(`__Host-hamur-session=${old.cookie}`)
  const session = await useSession(e, { password: [passwordB, passwordA] })
  expect(session.data).toEqual({ user: "ada" })
  expect(session.id).toBe(old.id)
  expect(session.rotated).toBe(true)
  await session.update({})
  const resealed = cookieValue(e)
  expect(await unseal(resealed, passwordA, "__Host-hamur-session")).toBeUndefined()
  expect(await unseal(resealed, passwordB, "__Host-hamur-session")).toMatchObject({ id: old.id, data: { user: "ada" } })
  const next = await useSession(event(`__Host-hamur-session=${resealed}`), { password: [passwordB, passwordA] })
  expect(next.rotated).toBe(false)
})

test("a cookie sealed with the first password opens with rotated false; a plain string is never rotated", async () => {
  const fresh = await issued({ n: 1 }, { password: passwordB })
  const session = await useSession(event(`__Host-hamur-session=${fresh.cookie}`), { password: [passwordB, passwordA] })
  expect(session.data).toEqual({ n: 1 })
  expect(session.rotated).toBe(false)
  expect((await useSession(event(`__Host-hamur-session=${fresh.cookie}`), { password: passwordB })).rotated).toBe(false)
  expect((await useSession(event(), { password: [passwordB, passwordA] })).rotated).toBe(false)
})

test("a cookie sealed with a password that is no longer listed reads as a new empty session", async () => {
  const old = await issued({ n: 1 }, { password: passwordA })
  const session = await useSession(event(`__Host-hamur-session=${old.cookie}`), { password: [passwordC] })
  expect(session.data).toEqual({})
  expect(session.id).not.toBe(old.id)
  expect(session.rotated).toBe(false)
})

test("a list needs one to eight passwords of at least 32 characters", () => {
  const list = (count: number) =>
    Array.from({ length: count }, (_, i) => `${String(i).padStart(2, "0")}-${"p".repeat(40)}`)
  expect(() => useSession(event(), { password: list(9) })).toThrow(expect.objectContaining({ code: "HAMUR_E2273" }))
  expect(() => useSession(event(), { password: [] })).toThrow(expect.objectContaining({ code: "HAMUR_E2271" }))
  expect(() => useSession(event(), { password: [passwordA, "x".repeat(31)] })).toThrow("at least 32 characters")
  expect(() => useSession(event(), { password: [passwordA, "x".repeat(31)] })).toThrow(
    expect.objectContaining({ code: "HAMUR_E2271" }),
  )
  expect(() => useSession(event(), { password: [passwordA, 5 as never] })).toThrow(
    expect.objectContaining({ code: "HAMUR_E2271" }),
  )
  expect(useSession(event(), { password: list(8) })).toBeInstanceOf(Promise)
})

test("a second useSession for the name with another list throws, the same list does not", async () => {
  const e = event()
  await useSession(e, { password: [passwordB, passwordA] })
  expect(await useSession(e, { password: [passwordB, passwordA] })).toBeDefined()
  expect(() => useSession(e, { password: [passwordA, passwordB] })).toThrow("other options")
  expect(() => useSession(e, { password: [passwordB] })).toThrow("other options")
  expect(() => useSession(e, { password: passwordB })).toThrow("other options")
})

test("PBKDF2 runs once per listed password per process", async () => {
  const x = `x-${crypto.randomUUID()}-${"x".repeat(32)}`
  const y = `y-${crypto.randomUUID()}-${"y".repeat(32)}`
  const derive = spyOn(crypto.subtle, "deriveBits")
  try {
    const old = await issued({ n: 1 }, { password: y })
    for (let i = 0; i < 3; i++) {
      const session = await useSession(event(`__Host-hamur-session=${old.cookie}`), { password: [x, y] })
      expect(session.rotated).toBe(true)
      await session.update({})
    }
    expect(derive).toHaveBeenCalledTimes(2)
  } finally {
    derive.mockRestore()
  }
})

test("a sparse list, new Array(3) and an undefined entry are refused", () => {
  const sparse: string[] = []
  sparse[1] = passwordA
  expect(() => useSession(event(), { password: sparse })).toThrow(expect.objectContaining({ code: "HAMUR_E2271" }))
  expect(() => useSession(event(), { password: new Array(3) as string[] })).toThrow(
    expect.objectContaining({ code: "HAMUR_E2271" }),
  )
  expect(() => useSession(event(), { password: [undefined as never, passwordA] })).toThrow(
    expect.objectContaining({ code: "HAMUR_E2271" }),
  )
})

test("seal and unseal never use an empty or short key", async () => {
  const sparse: string[] = []
  sparse[1] = passwordA
  await expect(seal({ a: 1 }, sparse, "__Host-hamur-session")).rejects.toThrow(
    expect.objectContaining({ code: "HAMUR_E2272" }),
  )
  await expect(seal({ a: 1 }, [""], "__Host-hamur-session")).rejects.toThrow(
    expect.objectContaining({ code: "HAMUR_E2272" }),
  )
  const sealed = await seal({ a: 1 }, passwordA, "__Host-hamur-session")
  expect(await unseal(sealed, "", "__Host-hamur-session")).toBeUndefined()
  expect(await unseal(sealed, sparse, "__Host-hamur-session")).toBeUndefined()
  expect(await unseal(sealed, ["", passwordA], "__Host-hamur-session")).toBeUndefined()
})

const STORE = "session-test"
const MAX_AGE = 3600
const storeOptions = { password, maxAge: MAX_AGE, storage: STORE }
const DRIVER_CALLS = [
  "getItem",
  "getItems",
  "setItem",
  "setItems",
  "hasItem",
  "removeItem",
  "getKeys",
  "getMeta",
  "clear",
] as const

/** A memory driver that records every call; with `delay`, each write lands only after that many ms. */
function recordingDriver(delay = 0) {
  const inner = memoryDriver()
  const calls: string[] = []
  const driver = { ...inner } as StorageDriver
  for (const method of DRIVER_CALLS) {
    const call = (inner as unknown as Record<string, ((...args: unknown[]) => Promise<unknown>) | undefined>)[method]
    if (!call) continue
    ;(driver as unknown as Record<string, unknown>)[method] = async (...args: unknown[]) => {
      calls.push(method)
      if (delay && (method === "setItem" || method === "setItems" || method === "removeItem")) await Bun.sleep(delay)
      return call.apply(inner, args)
    }
  }
  return {
    driver,
    calls,
    writes: () => calls.filter((call) => call === "setItem" || call === "setItems" || call === "removeItem").length,
  }
}

function mountRecorded(delay = 0) {
  const recorded = recordingDriver(delay)
  mountStorage(STORE, recorded.driver)
  return recorded
}

afterEach(() => unmountStorage(STORE))

async function storedRequest(data: Record<string, unknown>) {
  const first = event()
  const session = await useSession(first, storeOptions)
  await session.update(data)
  await flushSessions(first)
  return { id: session.id, cookie: cookieValue(first) }
}

test("10 KB of data round-trips through the store with a cookie under 200 bytes that holds only the sealed id", async () => {
  mountRecorded()
  const marker = "stored-marker-5c1a9e"
  const big = `${marker}${"x".repeat(10_240)}`
  const { id, cookie } = await storedRequest({ big })
  expect(cookie.length).toBeLessThan(200)
  expect(cookie).not.toContain(marker)
  const sealed = (await unseal(cookie, password, "__Host-hamur-session")) as Record<string, unknown>
  expect(Object.keys(sealed).sort()).toEqual(["createdAt", "id", "store", "touchedAt"])
  expect(sealed.id).toBe(id)
  expect(id).toMatch(/^[A-Za-z0-9_-]{22}$/)
  expect(await useStorage(STORE).getKeys()).toEqual([`__Host-hamur-session:${id}`])
  const next = await useSession(event(`__Host-hamur-session=${cookie}`), storeOptions)
  expect(next.id).toBe(id)
  expect(next.data).toEqual({ big })
})

test("each frame of a socket reads a stored session again, so a revoked one is gone, and cannot write it", async () => {
  mountRecorded()
  const { id, cookie } = await storedRequest({ user: "ada" })
  const socket = event(`__Host-hamur-session=${cookie}`)
  expect((await useSession(socket, storeOptions)).data).toEqual({ user: "ada" })
  await renewSessions(socket)
  const frame = await useSession(socket, storeOptions)
  expect(frame.data).toEqual({ user: "ada" })
  expect(await frame.update({ user: "eve" }).catch((error: Error) => error.message)).toBe(
    "session.update after the response started",
  )
  await useStorage(STORE).removeItem(`__Host-hamur-session:${id}`)
  await renewSessions(socket)
  expect((await useSession(socket, storeOptions)).data).toEqual({})
})

test("a frame counts as use of a session with idleTimeout; a longer silence and a logout on the socket end it", async () => {
  setSystemTime(new Date("2026-11-04T10:00:00Z"))
  const options = { password, idleTimeout: 60 }
  const { cookie } = await issued({ user: "ada" }, options)
  const socket = event(`__Host-hamur-session=${cookie}`)
  const frame = async (seconds: number) => {
    setSystemTime(Date.now() + seconds * 1000)
    await renewSessions(socket)
    return useSession(socket, options)
  }
  expect((await frame(0)).data).toEqual({ user: "ada" })
  expect((await frame(50)).data).toEqual({ user: "ada" })
  expect((await frame(50)).data).toEqual({ user: "ada" })
  expect((await frame(61)).data).toEqual({})

  const other = event(`__Host-hamur-session=${(await issued({ user: "eve" }, options)).cookie}`)
  await (await useSession(other, options)).clear()
  await renewSessions(other)
  expect((await useSession(other, options)).data).toEqual({})
})

test("frames keep a stored session with only idleTimeout alive, and bring none back that was revoked", async () => {
  const recorded = mountRecorded()
  setSystemTime(new Date("2026-11-04T10:00:00Z"))
  const options = { password, idleTimeout: 1800, storage: STORE }
  const first = event()
  const { id } = await (await useSession(first, options)).update({ user: "ada" })
  await flushSessions(first)
  const socket = event(`__Host-hamur-session=${cookieValue(first)}`)
  const frame = async (seconds: number) => {
    setSystemTime(Date.now() + seconds * 1000)
    await renewSessions(socket)
    return (await useSession(socket, options)).data
  }
  const writes = recorded.writes()
  for (const seconds of [600, 600, 600, 600, 600, 600]) expect(await frame(seconds)).toEqual({ user: "ada" })
  expect(recorded.writes() - writes).toBe(3)
  await useStorage(STORE).removeItem(`__Host-hamur-session:${id}`)
  expect(await frame(1000)).toEqual({})
  expect(await useStorage(STORE).getKeys()).toEqual([])
})

test("a cookie session written on a socket ends there by maxAge and idleTimeout", async () => {
  setSystemTime(new Date("2026-11-04T10:00:00Z"))
  for (const [options, steps] of [
    [{ password, maxAge: 100 }, [60, 60]],
    [{ password, idleTimeout: 60 }, [50, 50, 61]],
  ] as const) {
    const socket = event()
    await (await useSession(socket, options)).update({ user: "ada" })
    const seen: unknown[] = []
    for (const seconds of steps) {
      setSystemTime(Date.now() + seconds * 1000)
      await renewSessions(socket)
      seen.push((await useSession(socket, options)).data)
    }
    expect(seen).toEqual([...steps.slice(1).map(() => ({ user: "ada" })), {}])
  }
})

test("the key's ttl and the cookie's Max-Age are both maxAge", async () => {
  mountRecorded()
  setSystemTime(new Date("2026-11-04T10:00:00Z"))
  const first = event()
  const session = await useSession(first, storeOptions)
  await session.update({ a: 1 })
  await flushSessions(first)
  expect(sent(first)[0]).toContain(`Max-Age=${MAX_AGE}`)
  const meta = await useStorage(STORE).getMeta(`__Host-hamur-session:${session.id}`)
  expect(meta.expires).toBe(Date.now() + MAX_AGE * 1000)
})

test("a request that never calls useSession touches no storage; useSession reads once and a read-only request writes nothing", async () => {
  const recorded = mountRecorded()
  const { cookie } = await storedRequest({ user: "ada" })
  recorded.calls.length = 0
  const untouched = event(`__Host-hamur-session=${cookie}`)
  await flushSessions(untouched)
  expect(recorded.calls).toEqual([])
  const reading = event(`__Host-hamur-session=${cookie}`)
  const first = useSession(reading, storeOptions)
  const second = useSession(reading, storeOptions)
  expect((await first).data).toEqual({ user: "ada" })
  expect(await second).toBe(await first)
  await flushSessions(reading)
  expect(recorded.calls).toEqual(["getItem"])
  expect(sent(reading)).toEqual([])
})

test("two concurrent updates in one request land in one write", async () => {
  const recorded = mountRecorded()
  const e = event()
  const session = await useSession(e, storeOptions)
  await Promise.all([session.update({ a: 1 }), session.update({ b: 2 })])
  expect(recorded.writes()).toBe(0)
  await flushSessions(e)
  expect(recorded.writes()).toBe(1)
  const next = await useSession(event(`__Host-hamur-session=${cookieValue(e)}`), storeOptions)
  expect(next.data).toEqual({ a: 1, b: 2 })
})

test("regenerate moves the data to a new id and leaves only a tombstone under the old id", async () => {
  mountRecorded()
  const { id, cookie } = await storedRequest({ cart: [1] })
  const e = event(`__Host-hamur-session=${cookie}`)
  const session = await useSession(e, storeOptions)
  await session.regenerate()
  await session.regenerate()
  await session.update({ user: "ada" })
  await flushSessions(e)
  expect(session.id).not.toBe(id)
  expect((await useStorage(STORE).getKeys()).sort()).toEqual(
    [`__Host-hamur-session:${id}`, `__Host-hamur-session:${session.id}`].sort(),
  )
  expect(await useStorage(STORE).getItem(`__Host-hamur-session:${id}`)).toBe(TOMBSTONE)
  expect((await useSession(event(`__Host-hamur-session=${cookie}`), storeOptions)).data).toEqual({})
  const next = await useSession(event(`__Host-hamur-session=${cookieValue(e)}`), storeOptions)
  expect(next.data).toEqual({ cart: [1], user: "ada" })
})

test("clear ends the key with a tombstone and deletes the cookie", async () => {
  mountRecorded()
  setSystemTime(new Date("2026-11-04T10:00:00Z"))
  const { id, cookie } = await storedRequest({ user: "ada" })
  setSystemTime(new Date("2026-11-04T10:20:00Z"))
  const e = event(`__Host-hamur-session=${cookie}`)
  await (await useSession(e, storeOptions)).clear()
  await flushSessions(e)
  expect(sent(e)[0]).toContain("Max-Age=0")
  expect(await useStorage(STORE).getItem(`__Host-hamur-session:${id}`)).toBe(TOMBSTONE)
  expect((await useStorage(STORE).getMeta(`__Host-hamur-session:${id}`)).expires).toBe(
    Date.parse("2026-11-04T11:00:00Z"),
  )
  expect((await useSession(event(`__Host-hamur-session=${cookie}`), storeOptions)).data).toEqual({})
})

const TOMBSTONE = "hamur:session-ended"

/** A memory driver whose next `getItem` waits for `release()` once `hold()` armed it, before it reads the item or, with `"answer"`, after. */
function gatedDriver() {
  const inner = memoryDriver()
  let gate: Promise<void> | undefined
  let at: "read" | "answer" = "read"
  let open = () => {}
  let reached = () => {}
  let waiting = new Promise<void>((resolve) => (reached = resolve))
  const driver: StorageDriver = {
    ...inner,
    getItem: inner.getItem.bind(inner),
    setItem: inner.setItem.bind(inner),
    hasItem: inner.hasItem.bind(inner),
    removeItem: inner.removeItem.bind(inner),
    getKeys: inner.getKeys.bind(inner),
    clear: inner.clear.bind(inner),
    getMeta: inner.getMeta?.bind(inner),
  }
  driver.getItem = async (key) => {
    if (gate) {
      const held = gate
      gate = undefined
      const answer = at === "answer" ? await inner.getItem(key) : undefined
      reached()
      await held
      if (at === "answer") return answer
    }
    return inner.getItem(key)
  }
  return {
    driver,
    hold(point: "read" | "answer" = "read") {
      at = point
      gate = new Promise<void>((resolve) => (open = resolve))
      waiting = new Promise<void>((resolve) => (reached = resolve))
      return waiting
    },
    release: () => open(),
  }
}

for (const [ending, end] of [
  [
    "a logout or a regenerate on another instance",
    (id: string) => useStorage(STORE).setItem(`__Host-hamur-session:${id}`, TOMBSTONE, { ttl: MAX_AGE }),
  ],
  ["an admin removal", (id: string) => useStorage(STORE).removeItem(`__Host-hamur-session:${id}`)],
] as const) {
  test(`a request racing ${ending} cannot write the ended session back`, async () => {
    const gated = gatedDriver()
    mountStorage(STORE, gated.driver)
    const { id, cookie } = await storedRequest({ user: "ada" })
    const late = event(`__Host-hamur-session=${cookie}`)
    const session = await useSession(late, storeOptions)
    await session.update({ seen: 1 })
    const reread = gated.hold()
    const flushed = flushSessions(late)
    await reread
    await end(id)
    gated.release()
    expect(await flushed).toEqual([["set-cookie", expect.stringMatching(/^__Host-hamur-session=; Max-Age=0/)]])
    expect(await useStorage(STORE).getItem(`__Host-hamur-session:${id}`)).not.toEqual(
      expect.objectContaining({ data: expect.anything() }),
    )
    expect((await useSession(event(`__Host-hamur-session=${cookie}`), storeOptions)).data).toEqual({})
  })
}

for (const ending of ["clear", "regenerate"] as const) {
  test(`${ending} between another request's read of the entry and its write still ends the session`, async () => {
    const gated = gatedDriver()
    mountStorage(STORE, gated.driver)
    const { id, cookie } = await storedRequest({ user: "ada" })
    const late = event(`__Host-hamur-session=${cookie}`)
    await (await useSession(late, storeOptions)).update({ seen: 1 })
    const logout = event(`__Host-hamur-session=${cookie}`)
    await (await useSession(logout, storeOptions))[ending]()
    const reread = gated.hold("answer")
    const written = flushSessions(late)
    await reread
    const ended = flushSessions(logout)
    await Bun.sleep(5)
    gated.release()
    await Promise.all([written, ended])
    expect(await useStorage(STORE).getItem(`__Host-hamur-session:${id}`)).toBe(TOMBSTONE)
    expect((await useSession(event(`__Host-hamur-session=${cookie}`), storeOptions)).data).toEqual({})
  })
}

test("the key's ttl is what is left of maxAge at the write, not maxAge again", async () => {
  mountRecorded()
  setSystemTime(new Date("2026-11-04T10:00:00Z"))
  const { id, cookie } = await storedRequest({ a: 1 })
  setSystemTime(new Date("2026-11-04T10:50:00Z"))
  const e = event(`__Host-hamur-session=${cookie}`)
  await (await useSession(e, storeOptions)).update({ b: 2 })
  await flushSessions(e)
  expect(sent(e)[0]).toContain("Max-Age=600")
  expect((await useStorage(STORE).getMeta(`__Host-hamur-session:${id}`)).expires).toBe(
    Date.parse("2026-11-04T11:00:00Z"),
  )
})

test("removing the key logs the session out; a tampered cookie or a cookie session reads empty without reading the store", async () => {
  const recorded = mountRecorded()
  const { id, cookie } = await storedRequest({ user: "ada" })
  await useStorage(STORE).removeItem(`__Host-hamur-session:${id}`)
  const revoked = await useSession(event(`__Host-hamur-session=${cookie}`), storeOptions)
  expect(revoked.data).toEqual({})
  expect(revoked.id).not.toBe(id)
  recorded.calls.length = 0
  const flipped = `${cookie.slice(0, -2)}${cookie.at(-2) === "A" ? "B" : "A"}${cookie.at(-1)}`
  expect((await useSession(event(`__Host-hamur-session=${flipped}`), storeOptions)).data).toEqual({})
  const cookieSession = await issued({ user: "eve" })
  expect((await useSession(event(`__Host-hamur-session=${cookieSession.cookie}`), storeOptions)).data).toEqual({})
  expect(recorded.calls).toEqual([])
  expect((await useSession(event(`__Host-hamur-session=${cookie}`), { password })).data).toEqual({})
})

test("a write after the answer throws; storage needs maxAge and a mounted store", async () => {
  mountRecorded()
  const e = event()
  const session = await useSession(e, storeOptions)
  await flushSessions(e)
  await expect(session.update({ late: true })).rejects.toThrow("session.update after the response started")
  expect(() => useSession(event(), { password, storage: STORE })).toThrow(
    "HAMUR_E2283 useSession with storage needs maxAge or idleTimeout; a stored session without one is never removed",
  )
  expect(() => useSession(event(), { password, maxAge: 60, storage: "nowhere" })).toThrow(
    'HAMUR_E2284 useSession storage "nowhere" is not mounted',
  )
  noDefaultStorage("nowhere", "set storage.session (the vercel preset has no default)")
  expect(() => useSession(event(), { password, maxAge: 60, storage: "nowhere" })).toThrow(
    'HAMUR_E2284 useSession storage "nowhere" is not mounted; set storage.session (the vercel preset has no default)',
  )
  defaultStorage("nowhere", () => memoryDriver())
  expect(() => useSession(event(), { password, maxAge: 60, storage: "nowhere" })).not.toThrow()
})

describe("login and logout through the app handler", () => {
  const login = (path: string) => ({
    name: path,
    path,
    handler: async () => ({
      default: eventHandler(async (e) => {
        const session = await useSession(e, storeOptions)
        await session.regenerate({ data: { user: "ada" } })
        return sendRedirect(e, "/api/me")
      }),
    }),
  })
  const me = {
    name: "me",
    path: "/api/me",
    handler: async () => ({
      default: eventHandler(async (e) => ({ user: (await useSession(e, storeOptions)).data.user ?? null })),
    }),
  }
  const plain = {
    name: "plain",
    path: "/api/plain",
    handler: async () => ({ default: eventHandler(() => ({ ok: true })) }),
  }
  const lines: Array<[string, string]> = []
  const handler = (dev: boolean) =>
    createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      dev,
      writeLine: (level, line) => void lines.push([level, line]),
      serverRoutes: rawRoutes([login("/api/login"), me, plain]),
    })

  test("the write lands before the redirect is answered, and the next request reads it; a slow store holds the answer", async () => {
    const recorded = mountRecorded(40)
    const app = handler(false)
    const answer = await app.fetch(new Request("http://localhost/api/login"))
    expect(answer.status).toBe(302)
    expect(recorded.writes()).toBe(1)
    expect(await useStorage(STORE).getKeys()).toHaveLength(1)
    const cookie = answer.headers.getSetCookie()[0]!.split(";")[0]!
    expect(await (await app.fetch(new Request("http://localhost/api/me", { headers: { cookie } }))).json()).toEqual({
      user: "ada",
    })
    recorded.calls.length = 0
    await app.fetch(new Request("http://localhost/api/plain", { headers: { cookie } }))
    expect(recorded.calls).toEqual([])
  })

  test("a dev handler prints no warning for a storage session", async () => {
    mountRecorded()
    lines.length = 0
    const app = handler(true)
    const answer = await app.fetch(new Request("http://localhost/api/login"))
    const cookie = answer.headers.getSetCookie()[0]!.split(";")[0]!
    await app.fetch(new Request("http://localhost/api/me", { headers: { cookie } }))
    expect(lines.filter(([level]) => level !== "info" && level !== "debug")).toEqual([])
  })
})

describe("the write on every answer path", () => {
  const login = async (e: Parameters<typeof useSession>[0]) => {
    await (await useSession(e, storeOptions)).regenerate({ data: { user: "ada" } })
    return "in"
  }
  const page: LazyRoute = {
    name: "p",
    path: "/p",
    children: [],
    component: async () => ({ default: "p" }),
    ...readsOf({ user: (_input, { event: e }) => login(e) }),
  }
  const fn = defineHandler({ method: "GET", handler: async (_input: unknown, { event: e }) => login(e) })
  const regenerate = { name: "re", path: "/api/re", handler: async () => ({ default: eventHandler(login) }) }
  const me = {
    name: "me",
    path: "/api/me",
    handler: async () => ({
      default: eventHandler(async (e) => ({ user: (await useSession(e, storeOptions)).data.user ?? null })),
    }),
  }
  const app = () =>
    createAppHandler({
      routes: [page],
      adapter: { render: async () => ({ body: "<p>page</p>" }) },
      rootId: "r",
      writeLine: () => {},
      serverFunctions: new Map([
        ["fnlogin", { name: "login.fn", label: "login.ts#fn", method: "GET" as const, load: async () => fn }],
      ]),
      serverRoutes: rawRoutes([regenerate, me]),
    })
  const sessionCookie = (answer: Response) =>
    answer.headers.getSetCookie().find((line) => line.startsWith("__Host-hamur-session="))

  for (const [path, init] of [
    ["/p", { headers: { accept: "text/html" } }],
    ["/_hamur/fn/fnlogin", {}],
  ] as const) {
    test(`${path}: a slow store holds the answer until the write landed, and the next request reads it`, async () => {
      mountRecorded(40)
      const handler = app()
      const answer = await handler.fetch(new Request(`http://localhost${path}`, init))
      expect(answer.status).toBe(200)
      expect(await useStorage(STORE).getKeys()).toHaveLength(1)
      const cookie = sessionCookie(answer)!.split(";")[0]!
      expect(
        await (await handler.fetch(new Request("http://localhost/api/me", { headers: { cookie } }))).json(),
      ).toEqual({ user: "ada" })
    })
  }

  test("a failed write answers the error without the new cookie and leaves the old session as it was", async () => {
    const recorded = mountRecorded()
    const { cookie } = await storedRequest({ user: "eve" })
    let failing = true
    const setItem = recorded.driver.setItem
    recorded.driver.setItem = async (...args) => {
      if (failing) throw new Error("store down")
      return setItem(...args)
    }
    const handler = app()
    const answer = await handler.fetch(
      new Request("http://localhost/api/re", { headers: { cookie: `__Host-hamur-session=${cookie}` } }),
    )
    expect(answer.status).toBe(500)
    expect(sessionCookie(answer)).toBeUndefined()
    failing = false
    expect(await useStorage(STORE).getKeys()).toHaveLength(1)
    expect((await useSession(event(`__Host-hamur-session=${cookie}`), storeOptions)).data).toEqual({ user: "eve" })
  })
})

describe("idle timeout", () => {
  const T0 = Date.parse("2026-11-04T10:00:00Z")
  const at = (seconds: number) => setSystemTime(new Date(T0 + seconds * 1000))
  const idle = { password, idleTimeout: 1000 }
  const store = (extra: object = {}) => ({ password, storage: STORE, ...extra })

  async function storedIssue(options: Parameters<typeof useSession>[1]) {
    const first = event()
    const created = await useSession(first, options)
    await created.update({ user: "ada" })
    await flushSessions(first)
    return { id: created.id, cookie: cookieValue(first) }
  }

  async function read(options: Parameters<typeof useSession>[1], cookie: string) {
    const e = event(`__Host-hamur-session=${cookie}`)
    const session = await useSession(e, options)
    await flushSessions(e)
    return { e, session }
  }

  test("a session unused for idleTimeout reads as new and empty, a touch restarts the count", async () => {
    at(0)
    const { id, cookie } = await issued({ user: "ada" }, idle)
    at(999)
    const early = (await read(idle, cookie)).session
    expect(early.id).toBe(id)
    expect(early.data).toEqual({ user: "ada" })
    at(1000)
    const late = (await read(idle, cookie)).session
    expect(late.data).toEqual({})
    expect(late.id).not.toBe(id)
    at(600)
    const touched = event(`__Host-hamur-session=${cookie}`)
    await (await useSession(touched, idle)).update({ more: 1 })
    const next = cookieValue(touched)
    at(1500)
    expect((await read(idle, next)).session.data).toEqual({ user: "ada", more: 1 })
    at(1600)
    expect((await read(idle, next)).session.data).toEqual({})
  })

  test("the cookie seals touchedAt, and a cookie sealed without it counts from its creation", async () => {
    at(0)
    const { cookie } = await issued({ a: 1 }, idle)
    expect(await unseal(cookie, password, "__Host-hamur-session")).toMatchObject({ createdAt: T0, touchedAt: T0 })
    const legacy = await seal(
      { id: crypto.randomUUID(), data: { a: 1 }, createdAt: T0 },
      password,
      "__Host-hamur-session",
    )
    at(900)
    expect((await read(idle, legacy)).session.data).toEqual({ a: 1 })
    at(1000)
    expect((await read(idle, legacy)).session.data).toEqual({})
  })

  test("maxAge still counts from creation: a session kept alive by touches ends at maxAge", async () => {
    const both = { password, maxAge: 1000, idleTimeout: 600 }
    at(0)
    const first = await issued({ a: 1 }, both)
    expect(first.header).toContain("Max-Age=600")
    at(450)
    const a = await read(both, first.cookie)
    expect(a.session.data).toEqual({ a: 1 })
    expect(sent(a.e)[0]).toContain("Max-Age=550")
    at(800)
    const b = await read(both, cookieValue(a.e))
    expect(b.session.data).toEqual({ a: 1 })
    expect(sent(b.e)[0]).toContain("Max-Age=200")
    at(999)
    expect((await read(both, cookieValue(b.e))).session.data).toEqual({ a: 1 })
    at(1000)
    expect((await read(both, cookieValue(b.e))).session.data).toEqual({})
  })

  test("a read refreshes the cookie only after more than half of idleTimeout, so at most once per half interval", async () => {
    const options = { ...idle, maxAge: 5000 }
    at(0)
    const { cookie } = await issued({ a: 1 }, options)
    at(500)
    const quiet = await read(options, cookie)
    expect(quiet.session.data).toEqual({ a: 1 })
    expect(sent(quiet.e)).toEqual([])
    at(501)
    const first = await read(options, cookie)
    expect(sent(first.e)).toHaveLength(1)
    expect(sent(first.e)[0]).toContain("Max-Age=1000")
    expect(await unseal(cookieValue(first.e), password, "__Host-hamur-session")).toMatchObject({
      createdAt: T0,
      touchedAt: T0 + 501_000,
    })
    const next = cookieValue(first.e)
    for (const seconds of [502, 700, 1001]) {
      at(seconds)
      expect(sent((await read(options, next)).e)).toEqual([])
    }
    at(1002)
    expect(sent((await read(options, next)).e)).toHaveLength(1)
  })

  test("without idleTimeout a read never writes a cookie", async () => {
    at(0)
    const { cookie } = await issued({ a: 1 })
    at(100_000)
    expect(sent((await read({ password }, cookie)).e)).toEqual([])
  })

  test("storage: a read at 60 % re-issues the seal and writes nothing to the store, a read at 40 % sends nothing", async () => {
    const recorded = mountRecorded()
    const options = store({ idleTimeout: 1000, maxAge: 5000 })
    at(0)
    const first = event()
    const created = await useSession(first, options)
    await created.update({ user: "ada" })
    await flushSessions(first)
    const cookie = cookieValue(first)
    const key = `__Host-hamur-session:${created.id}`
    expect((await useStorage(STORE).getMeta(key)).expires).toBe(T0 + 5000_000)
    expect(sent(first)[0]).toContain("Max-Age=1000")
    at(400)
    recorded.calls.length = 0
    const quiet = await read(options, cookie)
    expect(quiet.session.data).toEqual({ user: "ada" })
    expect(sent(quiet.e)).toEqual([])
    expect(recorded.calls).toEqual(["getItem"])
    at(600)
    recorded.calls.length = 0
    const touched = await read(options, cookie)
    expect(touched.session.data).toEqual({ user: "ada" })
    expect(recorded.calls).toEqual(["getItem"])
    expect(sent(touched.e)[0]).toContain("Max-Age=1000")
    expect((await useStorage(STORE).getMeta(key)).expires).toBe(T0 + 5000_000)
    expect(await unseal(cookieValue(touched.e), password, "__Host-hamur-session")).toMatchObject({
      id: created.id,
      touchedAt: T0 + 600_000,
    })
    at(1500)
    expect((await read(options, cookieValue(touched.e))).session.data).toEqual({ user: "ada" })
  })

  test("storage: a refresh never writes back the data it loaded, so it cannot undo a parallel update", async () => {
    const recorded = mountRecorded()
    const options = store({ idleTimeout: 1000, maxAge: 5000 })
    at(0)
    const first = event()
    const created = await useSession(first, options)
    await created.update({ cart: 1 })
    await flushSessions(first)
    const cookie = cookieValue(first)
    at(600)
    const reader = event(`__Host-hamur-session=${cookie}`)
    expect((await useSession(reader, options)).data).toEqual({ cart: 1 })
    const writer = event(`__Host-hamur-session=${cookie}`)
    await (await useSession(writer, options)).update({ cart: 2 })
    await flushSessions(writer)
    recorded.calls.length = 0
    await flushSessions(reader)
    expect(recorded.writes()).toBe(0)
    expect(await useStorage(STORE).getItem(`__Host-hamur-session:${created.id}`)).toEqual({
      data: { cart: 2 },
      createdAt: T0,
    })
  })

  test("storage: parallel reads past the half interval each re-issue the seal and still write nothing", async () => {
    const recorded = mountRecorded()
    const options = store({ idleTimeout: 1000, maxAge: 5000 })
    at(0)
    const { cookie } = await storedIssue(options)
    at(700)
    recorded.calls.length = 0
    const reads = await Promise.all(Array.from({ length: 5 }, () => read(options, cookie)))
    expect(reads.every(({ e }) => sent(e).length === 1)).toBe(true)
    expect(recorded.writes()).toBe(0)
  })

  test("a read of a session its reader does not own gives the data and renews neither the seal nor the key's ttl", async () => {
    const recorded = mountRecorded()
    at(0)
    const sealed = await issued({ user: "ada" }, idle)
    const { id, cookie } = await storedIssue(store({ idleTimeout: 1000 }))
    const expires = async () => (await useStorage(STORE).getMeta(`__Host-hamur-session:${id}`)).expires
    at(600)
    recorded.calls.length = 0
    for (const [options, value] of [
      [idle, sealed.cookie],
      [store({ idleTimeout: 1000 }), cookie],
    ] as const) {
      const e = event(`__Host-hamur-session=${value}`)
      expect((await useOwnedSession(e, options, (data) => data.user !== "ada")).data).toEqual({ user: "ada" })
      await flushSessions(e)
      expect(sent(e)).toEqual([])
    }
    const frame = async (owned: boolean) => {
      const socket = event(`__Host-hamur-session=${cookie}`)
      await renewSessions(socket)
      await useOwnedSession(socket, store({ idleTimeout: 1000 }), () => owned)
    }
    await frame(false)
    expect(recorded.writes()).toBe(0)
    expect(await expires()).toBe(T0 + 1000_000)
    await frame(true)
    expect(await expires()).toBe(T0 + 1600_000)
  })

  test("storage without maxAge: a refresh renews the key's ttl with the entry as it was re-read, not as it was loaded", async () => {
    const recorded = mountRecorded()
    const options = store({ idleTimeout: 1000 })
    at(0)
    const first = event()
    const created = await useSession(first, options)
    await created.update({ cart: 1 })
    await flushSessions(first)
    const key = `__Host-hamur-session:${created.id}`
    expect((await useStorage(STORE).getMeta(key)).expires).toBe(T0 + 1000_000)
    at(600)
    const reader = event(`__Host-hamur-session=${cookieValue(first)}`)
    await useSession(reader, options)
    const writer = event(`__Host-hamur-session=${cookieValue(first)}`)
    await (await useSession(writer, options)).update({ cart: 2 })
    await flushSessions(writer)
    recorded.calls.length = 0
    await flushSessions(reader)
    expect(recorded.writes()).toBe(1)
    expect(await useStorage(STORE).getItem(key)).toEqual({ data: { cart: 2 }, createdAt: T0 })
    expect((await useStorage(STORE).getMeta(key)).expires).toBe(T0 + 1600_000)
    expect(sent(reader)[0]).toContain("Max-Age=1000")
  })

  test("storage: the cookie's Max-Age is the shorter of what is left of maxAge and idleTimeout, and idleTimeout alone is enough", async () => {
    mountRecorded()
    at(0)
    const options = store({ idleTimeout: 1000, maxAge: 1200 })
    const first = event()
    const created = await useSession(first, options)
    await created.update({ a: 1 })
    await flushSessions(first)
    at(600)
    const touched = await read(options, cookieValue(first))
    expect(sent(touched.e)[0]).toContain("Max-Age=600")
    expect((await useStorage(STORE).getMeta(`__Host-hamur-session:${created.id}`)).expires).toBe(T0 + 1200_000)
    expect(() => useSession(event(), store({ idleTimeout: 60 }))).not.toThrow()
  })

  test("storage: an idle-expired seal reads as empty and clears only its own cookie; the entry ends by its ttl", async () => {
    const inner = memoryDriver()
    const driver: StorageDriver = {
      ...inner,
      getItem: inner.getItem.bind(inner),
      setItem: (key, value) => inner.setItem(key, value),
      hasItem: inner.hasItem.bind(inner),
      removeItem: inner.removeItem.bind(inner),
      getKeys: inner.getKeys.bind(inner),
      clear: inner.clear.bind(inner),
      getMeta: inner.getMeta?.bind(inner),
    }
    mountStorage(STORE, driver)
    const options = store({ idleTimeout: 1000, maxAge: 5000 })
    at(0)
    const { id, cookie } = await storedIssue(options)
    const key = `__Host-hamur-session:${id}`
    at(1000)
    {
      const expired = await read(options, cookie)
      expect(expired.session.data).toEqual({})
      expect(expired.session.id).not.toBe(id)
      expect(sent(expired.e)[0]).toContain("Max-Age=0")
    }
    expect(((await useStorage(STORE).getItem(key)) as { data: object }).data).toEqual({ user: "ada" })
  })

  test("storage: an old seal that is idle-expired cannot end the session a fresher seal keeps alive", async () => {
    mountRecorded()
    const options = store({ idleTimeout: 1000, maxAge: 5000 })
    at(0)
    const { id, cookie: old } = await storedIssue(options)
    at(600)
    const fresh = cookieValue((await read(options, old)).e)
    at(1100)
    const stale = await read(options, old)
    expect(stale.session.data).toEqual({})
    expect(sent(stale.e)[0]).toContain("Max-Age=0")
    at(1101)
    const live = await read(options, fresh)
    expect(live.session.id).toBe(id)
    expect(live.session.data).toEqual({ user: "ada" })
  })

  test("storage: a new session started after an idle expiry works and leaves the old entry to its ttl", async () => {
    mountRecorded()
    const options = store({ idleTimeout: 1000, maxAge: 5000 })
    at(0)
    const { id, cookie } = await storedIssue(options)
    at(2000)
    const e = event(`__Host-hamur-session=${cookie}`)
    const again = await useSession(e, options)
    await again.update({ b: 2 })
    await flushSessions(e)
    expect(again.id).not.toBe(id)
    expect(await useStorage(STORE).getItem(`__Host-hamur-session:${id}`)).not.toBe(TOMBSTONE)
    expect((await read(options, cookieValue(e))).session.data).toEqual({ b: 2 })
  })

  test("idleTimeout must be a whole number of at least 1 second, and the options must agree within a request", () => {
    for (const bad of [0, 0.5, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "60" as never]) {
      expect(() => useSession(event(), { password, idleTimeout: bad })).toThrow(
        "HAMUR_E2280 useSession idleTimeout must be at least 1 second",
      )
    }
    expect(() => useSession(event(), { password, idleTimeout: 1 })).not.toThrow()
    const e = event()
    useSession(e, { password, idleTimeout: 60 })
    expect(() => useSession(e, { password, idleTimeout: 61 })).toThrow(
      'useSession was already called for the cookie "__Host-hamur-session" in this request with other options',
    )
    expect(() => useSession(e, { password })).toThrow("with other options")
  })
})

describe("header sessions", () => {
  const NAME = "x-hamur-session"
  const header = { password, header: NAME }
  const T0 = Date.parse("2026-11-04T10:00:00Z")
  const at = (seconds: number) => setSystemTime(new Date(T0 + seconds * 1000))
  const withHeader = (value?: string, extra: Record<string, string> = {}) =>
    createEvent(
      new Request("http://localhost/", { headers: { ...(value === undefined ? {} : { [NAME]: value }), ...extra } }),
    )
  const carried = (e: ReturnType<typeof event>) => e.response.headers.get(NAME)!
  const unsealHeader = (value: string) => unseal(value, password, `hamur-session\nheader:${NAME}`)

  test("a round trip over two requests keeps the data, sets no cookie and writes the seal to the same header", async () => {
    const first = withHeader()
    const created = await useSession(first, header)
    expect(carried(first)).toBeNull()
    await created.update({ user: "ada" })
    expect(sent(first)).toEqual([])
    expect(first.response.headers.has("set-cookie")).toBe(false)
    const value = carried(first)
    expect(value).toStartWith("1.")
    const parts = value
      .slice(2)
      .split(".")
      .map((part) => fromBase64Url(part)!)
    expect(parts).toHaveLength(3)
    expect(new TextDecoder().decode(Uint8Array.from(parts.flatMap((part) => [...part])))).not.toContain(`"user":"ada"`)
    const second = withHeader(value)
    const next = await useSession(second, header)
    expect(next.id).toBe(created.id)
    expect(next.data).toEqual({ user: "ada" })
    expect(carried(second)).toBeNull()
    await next.update({ more: 1 })
    expect(sent(second)).toEqual([])
    expect((await useSession(withHeader(carried(second)), header)).data).toEqual({ user: "ada", more: 1 })
  })

  test("the header name is not case sensitive and the cookie of the same name is never read", async () => {
    const first = withHeader()
    await (await useSession(first, { password, header: "X-Hamur-Session" })).update({ a: 1 })
    expect(carried(first)).toStartWith("1.")
    const cookieSeal = (await issued({ cookieOnly: true }, { password, name: "hamur-session" })).cookie
    const viaCookie = createEvent(
      new Request("http://localhost/", { headers: { cookie: `hamur-session=${cookieSeal}` } }),
    )
    expect((await useSession(viaCookie, header)).data).toEqual({})
    expect((await useSession(withHeader(carried(first)), { password, header: "X-HAMUR-SESSION" })).data).toEqual({
      a: 1,
    })
  })

  test("regenerate returns the new id in the header, and the old seal still names the old id", async () => {
    const first = withHeader()
    const session = await useSession(first, header)
    await session.update({ cart: [1] })
    const oldValue = carried(first)
    const oldId = session.id
    const second = withHeader(oldValue)
    const again = await useSession(second, header)
    await again.regenerate({ data: { user: "ada" } })
    expect(sent(second)).toEqual([])
    const newValue = carried(second)
    expect(newValue).not.toBe(oldValue)
    expect(again.id).not.toBe(oldId)
    expect(await unsealHeader(newValue)).toMatchObject({ id: again.id, data: { user: "ada" } })
    expect(await unsealHeader(oldValue)).toMatchObject({ id: oldId })
  })

  test("clear sends an empty header value, not a cookie deletion", async () => {
    const first = withHeader()
    await (await useSession(first, header)).update({ a: 1 })
    const second = withHeader(carried(first))
    await (await useSession(second, header)).clear()
    expect(second.response.headers.get(NAME)).toBe("")
    expect(sent(second)).toEqual([])
    expect((await useSession(withHeader(""), header)).data).toEqual({})
  })

  test("a tampered, truncated or foreign header gives an empty session", async () => {
    const first = withHeader()
    await (await useSession(first, header)).update({ user: "ada" })
    const value = carried(first)
    const flipped = `${value.slice(0, -2)}${value.at(-2) === "A" ? "B" : "A"}${value.at(-1)}`
    for (const bad of [flipped, value.slice(0, -4), "garbage", "", `${value}x`]) {
      const session = await useSession(withHeader(bad), header)
      expect(session.data).toEqual({})
    }
    expect((await useSession(withHeader(value), { password: other, header: NAME })).data).toEqual({})
    expect((await useSession(withHeader(value), { password, name: "another", header: NAME })).data).toEqual({})
  })

  test("the header name must be a header token", () => {
    for (const bad of ["", "two words", "colon:", "line\nbreak", "é", 7 as never]) {
      expect(() => useSession(withHeader(), { password, header: bad })).toThrow(
        "HAMUR_E2281 useSession header must be a header name",
      )
    }
    const e = withHeader()
    useSession(e, header)
    expect(() => useSession(e, { password, header: "x-other" })).toThrow("with other options")
    expect(() => useSession(e, { password })).toThrow("with other options")
  })

  test("a header session honours maxAge and idleTimeout: a stale header reads empty and the touch is sent in the header", async () => {
    const options = { ...header, maxAge: 5000, idleTimeout: 1000 }
    at(0)
    const first = withHeader()
    const created = await useSession(first, options)
    await created.update({ a: 1 })
    const value = carried(first)
    at(400)
    const quiet = withHeader(value)
    expect((await useSession(quiet, options)).data).toEqual({ a: 1 })
    expect(carried(quiet)).toBeNull()
    at(600)
    const touched = withHeader(value)
    expect((await useSession(touched, options)).data).toEqual({ a: 1 })
    expect(sent(touched)).toEqual([])
    expect(await unsealHeader(carried(touched))).toMatchObject({ touchedAt: T0 + 600_000 })
    at(1000)
    expect((await useSession(withHeader(value), options)).data).toEqual({})
    expect((await useSession(withHeader(carried(touched)), options)).data).toEqual({ a: 1 })
  })

  test("reserved names are refused in any case: ambient, hop-by-hop and framing headers", () => {
    const reserved = [
      "cookie",
      "Set-Cookie",
      "set-cookie",
      "authorization",
      "Authorization",
      "proxy-authorization",
      "host",
      "content-type",
      "Content-Length",
      "content-encoding",
      "transfer-encoding",
      "connection",
      "keep-alive",
      "upgrade",
      "te",
      "trailer",
      "location",
      "vary",
      "cache-control",
      "access-control-allow-origin",
      "Access-Control-Expose-Headers",
    ]
    for (const bad of reserved) {
      expect(() => useSession(withHeader(), { password, header: bad })).toThrow(
        `HAMUR_E2282 useSession header "${bad.toLowerCase()}" is reserved; use a name of your own such as "x-hamur-session"`,
      )
    }
    for (const fine of ["x-hamur-session", "x-auth", "session", "X-Token", "contents"])
      expect(() => useSession(withHeader(), { password, header: fine })).not.toThrow()
  })

  test("a cookie seal never opens as a header seal of the same name, nor the reverse", async () => {
    const cookieSeal = (await issued({ who: "cookie" }, { password, name: "hamur-session" })).cookie
    expect((await useSession(withHeader(cookieSeal), header)).data).toEqual({})
    const first = withHeader()
    await (await useSession(first, header)).update({ who: "header" })
    const asCookie = createEvent(
      new Request("http://localhost/", { headers: { cookie: `hamur-session=${carried(first)}` } }),
    )
    expect((await useSession(asCookie, { password, name: "hamur-session" })).data).toEqual({})
    const otherHeader = createEvent(
      new Request("http://localhost/", { headers: { "x-other-session": carried(first) } }),
    )
    expect((await useSession(otherHeader, { password, header: "x-other-session" })).data).toEqual({})
  })

  test("a refresh that would pass the size limit is skipped with one warning, and the read still works", async () => {
    const options = { ...header, idleTimeout: 1000 }
    const lines: Array<[string, string]> = []
    let legacy = ""
    for (let size = 2000; size < 3200; size += 1) {
      const candidate = await seal(
        { id: crypto.randomUUID(), data: { blob: "x".repeat(size) }, createdAt: T0 },
        password,
        `hamur-session\nheader:${NAME}`,
      )
      if (candidate.length > 4096 - 2) break
      legacy = candidate
    }
    expect(legacy.length).toBeGreaterThan(4096 - 40)
    const me = {
      name: "me",
      path: "/api/me",
      handler: async () => ({
        default: eventHandler(async (e) => ({ size: String((await useSession(e, options)).data.blob).length })),
      }),
    }
    const app = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      writeLine: (level, line) => void lines.push([level, line]),
      serverRoutes: rawRoutes([me]),
    })
    at(600)
    for (let round = 0; round < 2; round += 1) {
      const answer = await app.fetch(new Request("http://localhost/api/me", { headers: { [NAME]: legacy } }))
      expect(answer.status).toBe(200)
      expect(((await answer.json()) as { size: number }).size).toBeGreaterThan(2000)
      expect(answer.headers.get(NAME)).toBeNull()
    }
    expect(lines.filter(([level, line]) => level === "warn" && line.includes("idle refresh is skipped"))).toHaveLength(
      1,
    )
    const e = withHeader(legacy)
    const session = await useSession(e, options)
    await expect(session.update({ more: "y".repeat(100) })).rejects.toThrow("would be larger than 4096 bytes")
  })

  describe("with storage", () => {
    const options = { ...header, storage: STORE, maxAge: 5000, idleTimeout: 1000 }

    test("a round trip through the store keeps the data, sets no cookie and holds only the sealed id in the header", async () => {
      mountRecorded()
      at(0)
      const first = withHeader()
      const created = await useSession(first, options)
      await created.update({ big: "x".repeat(10_000) })
      expect(carried(first)).toBeNull()
      const lines = await flushSessions(first)
      expect(lines).toEqual([[NAME, carried(first)]])
      expect(carried(first).length).toBeLessThan(200)
      expect(sent(first)).toEqual([])
      const second = withHeader(carried(first))
      const next = await useSession(second, options)
      expect(next.id).toBe(created.id)
      expect(next.data).toEqual({ big: "x".repeat(10_000) })
      await flushSessions(second)
      expect(sent(second)).toEqual([])
    })

    test("regenerate returns the new id in the header and ends the old key", async () => {
      mountRecorded()
      at(0)
      const first = withHeader()
      const created = await useSession(first, options)
      await created.update({ cart: [1] })
      await flushSessions(first)
      const oldValue = carried(first)
      const second = withHeader(oldValue)
      const again = await useSession(second, options)
      await again.regenerate({ data: { user: "ada" } })
      await flushSessions(second)
      expect(again.id).not.toBe(created.id)
      expect(await unsealHeader(carried(second))).toMatchObject({ id: again.id, store: 1 })
      expect(await useStorage(STORE).getItem(`hamur-session:${created.id}`)).toBe(TOMBSTONE)
      expect((await useSession(withHeader(oldValue), options)).data).toEqual({})
      expect((await useSession(withHeader(carried(second)), options)).data).toEqual({ user: "ada" })
    })

    test("a tampered header gives an empty session without reading the store", async () => {
      const recorded = mountRecorded()
      at(0)
      const first = withHeader()
      await (await useSession(first, options)).update({ a: 1 })
      await flushSessions(first)
      const value = carried(first)
      recorded.calls.length = 0
      const flipped = `${value.slice(0, -2)}${value.at(-2) === "A" ? "B" : "A"}${value.at(-1)}`
      expect((await useSession(withHeader(flipped), options)).data).toEqual({})
      expect(recorded.calls).toEqual([])
    })

    test("an idle-expired header session reads as empty and tells the client to drop the header, and leaves its entry to its ttl", async () => {
      mountRecorded()
      at(0)
      const first = withHeader()
      const created = await useSession(first, options)
      await created.update({ a: 1 })
      await flushSessions(first)
      at(1000)
      const second = withHeader(carried(first))
      expect((await useSession(second, options)).data).toEqual({})
      expect(await flushSessions(second)).toEqual([[NAME, ""]])
      expect(second.response.headers.get(NAME)).toBe("")
      expect(await useStorage(STORE).getItem(`hamur-session:${created.id}`)).toEqual({ data: { a: 1 }, createdAt: T0 })
      expect(sent(second)).toEqual([])
    })

    test("a read at 60 % sends the new seal in the header and writes nothing to the store", async () => {
      const recorded = mountRecorded()
      at(0)
      const first = withHeader()
      const created = await useSession(first, options)
      await created.update({ a: 1 })
      await flushSessions(first)
      at(600)
      recorded.calls.length = 0
      const second = withHeader(carried(first))
      await useSession(second, options)
      await flushSessions(second)
      expect(recorded.writes()).toBe(0)
      expect(await unsealHeader(carried(second))).toMatchObject({ id: created.id, touchedAt: T0 + 600_000 })
      expect((await useStorage(STORE).getMeta(`hamur-session:${created.id}`)).expires).toBe(T0 + 5000_000)
    })
  })

  describe("through the app handler", () => {
    const options = { ...header, storage: STORE, maxAge: 5000, idleTimeout: 1000 }
    const login = {
      name: "login",
      path: "/api/login",
      method: "POST",
      handler: async () => ({
        default: eventHandler(async (e) => {
          const session = await useSession(e, options)
          await session.regenerate({ data: { user: "ada" } })
          return { id: session.id }
        }),
      }),
    }
    const me = {
      name: "me",
      path: "/api/me",
      handler: async () => ({
        default: eventHandler(async (e) => ({ user: (await useSession(e, options)).data.user ?? null })),
      }),
    }
    const lines: Array<[string, string]> = []
    const app = (dev = false) =>
      createAppHandler({
        routes: [],
        adapter: { render: async () => ({ body: "" }) },
        rootId: "r",
        dev,
        writeLine: (level, line) => void lines.push([level, line]),
        serverRoutes: rawRoutes([login, me]),
      })
    const post = (init: RequestInit = {}) =>
      new Request("http://localhost/api/login", { method: "POST", body: "a=1", ...init })

    test("the answer carries the header after the write landed, no cookie, and the next request reads it", async () => {
      mountRecorded(20)
      const handler = app()
      const answer = await handler.fetch(post({ headers: { "content-type": "application/json" } }))
      expect(answer.status).toBe(200)
      expect(answer.headers.getSetCookie()).toEqual([])
      const value = answer.headers.get(NAME)!
      expect(value).toStartWith("1.")
      expect(await useStorage(STORE).getKeys()).toHaveLength(1)
      expect(await unsealHeader(value)).toMatchObject({ id: ((await answer.json()) as { id: string }).id })
      const next = await handler.fetch(new Request("http://localhost/api/me", { headers: { [NAME]: value } }))
      expect(await next.json()).toEqual({ user: "ada" })
      expect(next.headers.get(NAME)).toBeNull()
    })

    test("the origin check does not look at the header: a cross-site form post is refused with it, a client that sends no Origin passes", async () => {
      mountRecorded()
      const handler = app()
      const value = (await handler.fetch(post({ headers: { "content-type": "application/json" } }))).headers.get(NAME)!
      const cross = await handler.fetch(
        post({
          headers: {
            [NAME]: value,
            origin: "https://evil.example",
            "sec-fetch-site": "cross-site",
            "content-type": "application/x-www-form-urlencoded",
          },
        }),
      )
      expect(cross.status).toBe(403)
      expect(cross.headers.get(NAME)).toBeNull()
      const cli = await handler.fetch(
        post({ headers: { [NAME]: value, "content-type": "application/x-www-form-urlencoded" } }),
      )
      expect(cli.status).toBe(200)
    })

    test("the empty header value of clear() survives the app handler's response building", async () => {
      mountRecorded()
      const logout = {
        name: "logout",
        path: "/api/logout",
        method: "POST",
        handler: async () => ({
          default: eventHandler(async (e) => {
            await (await useSession(e, options)).clear()
            return sendRedirect(e, "/api/me")
          }),
        }),
      }
      const handler = createAppHandler({
        routes: [],
        adapter: { render: async () => ({ body: "" }) },
        rootId: "r",
        writeLine: () => {},
        serverRoutes: rawRoutes([login, me, logout]),
      })
      const value = (await handler.fetch(post({ headers: { "content-type": "application/json" } }))).headers.get(NAME)!
      const answer = await handler.fetch(
        new Request("http://localhost/api/logout", {
          method: "POST",
          body: "{}",
          headers: { [NAME]: value, "content-type": "application/json" },
        }),
      )
      expect(answer.status).toBe(302)
      expect(answer.headers.get(NAME)).toBe("")
      expect(answer.headers.getSetCookie()).toEqual([])
      const after = await handler.fetch(new Request("http://localhost/api/me", { headers: { [NAME]: value } }))
      expect(await after.json()).toEqual({ user: null })
    })

    test("a failed write answers the error without the header", async () => {
      const recorded = mountRecorded()
      recorded.driver.setItem = async () => {
        throw new Error("store down")
      }
      const answer = await app().fetch(post({ headers: { "content-type": "application/json" } }))
      expect(answer.status).toBe(500)
      expect(answer.headers.get(NAME)).toBeNull()
    })

    test("a dev handler prints no new warning for idle and header sessions", async () => {
      mountRecorded()
      lines.length = 0
      const handler = app(true)
      const answer = await handler.fetch(post({ headers: { "content-type": "application/json" } }))
      const value = answer.headers.get(NAME)!
      at(600)
      await handler.fetch(new Request("http://localhost/api/me", { headers: { [NAME]: value } }))
      at(3000)
      await handler.fetch(new Request("http://localhost/api/me", { headers: { [NAME]: value } }))
      expect(lines.filter(([level]) => level !== "info" && level !== "debug")).toEqual([])
    })
  })
})

describe("header sessions and shared caches", () => {
  const NAME = "x-hamur-session"
  const options = { password, header: NAME, idleTimeout: 1000, maxAge: 5000 }
  const T0 = Date.parse("2026-11-04T10:00:00Z")
  const at = (seconds: number) => setSystemTime(new Date(T0 + seconds * 1000))
  let visits = 0
  const middleware = {
    name: "session",
    handler: async () =>
      ({ default: async (e: Parameters<typeof useSession>[0]) => void (await useSession(e, options)) }) as never,
  }
  const products = {
    name: "products",
    path: "/api/products",
    handler: async () => ({ default: eventHandler(() => ({ n: ++visits })) }),
  }
  const signin = {
    name: "signin",
    path: "/api/signin",
    handler: async () => ({
      default: eventHandler(async (e) => {
        await (await useSession(e, options)).update({ at: ++visits })
        return { n: visits }
      }),
    }),
  }
  const app = (rules: Record<string, object>, routes = [products]) =>
    createAppHandler({
      cdnCacheHeader: "cdn-cache-control",
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      writeLine: () => {},
      serverRoutes: rawRoutes(routes),
      serverMiddleware: [middleware],
      routeRules: rules as never,
    })
  const seal0 = async () => {
    at(0)
    const e = createEvent(new Request("http://localhost/"))
    await (await useSession(e, options)).update({ a: 1 })
    return e.response.headers.get(NAME)!
  }

  test("an answer carrying a refreshed session header is private and never public, and the next visitor does not get the seal", async () => {
    const value = await seal0()
    const handler = app({ "/api/products": { cache: { maxAge: 60 } } })
    at(600)
    const refreshed = await handler.fetch(
      new Request("http://localhost/api/products?a", { headers: { [NAME]: value } }),
    )
    expect(refreshed.headers.get(NAME)).toStartWith("1.")
    expect(refreshed.headers.get("cache-control")).toBe("private, no-store")
    expect(refreshed.headers.get("cdn-cache-control")).toBeNull()
    expect(refreshed.headers.get("vary")?.toLowerCase()).toContain(NAME)
    const stranger = await handler.fetch(new Request("http://localhost/api/products?a"))
    expect(stranger.headers.get(NAME)).toBeNull()
  })

  test("a cached answer that only read a header session is shared per header value: it varies on the header", async () => {
    const value = await seal0()
    const handler = app({ "/api/products": { cache: { maxAge: 60 } } })
    at(100)
    const answer = await handler.fetch(new Request("http://localhost/api/products?b", { headers: { [NAME]: value } }))
    expect(answer.headers.get(NAME)).toBeNull()
    expect(answer.headers.get("cache-control")).toStartWith("public, s-maxage=60")
    expect(answer.headers.get("vary")?.toLowerCase()).toContain(NAME)
  })

  test("a route cache never stores or replays a session header a cached handler sent", async () => {
    at(0)
    const handler = app({ "/api/signin": { cache: { maxAge: 60 } } }, [signin])
    const [one, two] = [
      await handler.fetch(new Request("http://localhost/api/signin")),
      await handler.fetch(new Request("http://localhost/api/signin")),
    ]
    const seals = [one, two].map((response) => response.headers.get(NAME))
    expect(seals[0]).toStartWith("1.")
    expect(seals[1]).toStartWith("1.")
    expect(seals[0]).not.toBe(seals[1])
    for (const response of [one, two]) expect(response.headers.get("cache-control")).toBe("private, no-store")
    expect([((await one.json()) as { n: number }).n, ((await two.json()) as { n: number }).n]).toEqual([
      visits - 1,
      visits,
    ])
  })

  test("a rule's own cache-control cannot make a session header public", async () => {
    const value = await seal0()
    const handler = app({ "/api/products": { headers: { "cache-control": "public, max-age=600" } } })
    at(600)
    const answer = await handler.fetch(new Request("http://localhost/api/products?c", { headers: { [NAME]: value } }))
    expect(answer.headers.get(NAME)).toStartWith("1.")
    expect(answer.headers.get("cache-control")).toBe("private, no-store")
  })
})

describe("flash values", () => {
  const T0 = Date.parse("2026-11-04T10:00:00Z")
  const at = (seconds: number) => setSystemTime(new Date(T0 + seconds * 1000))
  const kinds = [
    { label: "a cookie session", options: { password } as Parameters<typeof useSession>[1], stored: false },
    { label: "a storage session", options: storeOptions as Parameters<typeof useSession>[1], stored: true },
  ]

  /** One request: `run` on the session, the write awaited, and the cookie the client holds afterwards. */
  async function turn<R>(
    options: Parameters<typeof useSession>[1],
    cookie: string | undefined,
    run: (session: Awaited<ReturnType<typeof useSession>>) => Promise<R>,
  ) {
    const e = event(cookie === undefined ? undefined : `__Host-hamur-session=${cookie}`)
    const session = await useSession(e, options)
    const result = await run(session)
    await flushSessions(e)
    const line = sent(e).find((entry) => entry.startsWith("__Host-hamur-session="))
    return { result, session, e, line, cookie: line === undefined ? cookie : cookieValue(e) }
  }

  for (const { label, options, stored } of kinds) {
    describe(label, () => {
      const store = () => (stored ? mountRecorded() : undefined)

      test("set in request 1, consumed in request 2, gone in request 3, and never in data", async () => {
        store()
        const one = await turn(options, undefined, async (session) => {
          await session.update({ user: "ada" })
          await session.flash("notice", "Saved")
          expect(session.data).toEqual({ user: "ada" })
        })
        expect(one.line).toBeDefined()
        const two = await turn(options, one.cookie, async (session) => {
          expect(session.data).toEqual({ user: "ada" })
          return session.consumeFlash("notice")
        })
        expect(two.result).toBe("Saved")
        expect(two.session.data).toEqual({ user: "ada" })
        const three = await turn(options, two.cookie, (session) => session.consumeFlash("notice"))
        expect(three.result).toBeUndefined()
        expect(three.line).toBeUndefined()
        const again = await turn(options, one.cookie, (session) => session.consumeFlash("notice"))
        expect(again.result).toBe(stored ? undefined : "Saved")
      })

      test("the flash is in the store or the seal, apart from data, and consuming removes it from there", async () => {
        store()
        const one = await turn(options, undefined, async (session) => {
          await session.update({ a: 1 })
          await session.flash("notice", { text: "Saved", at: 3 })
        })
        const inside = async (cookie: string, id?: string) =>
          stored
            ? useStorage(STORE).getItem(`__Host-hamur-session:${id}`)
            : unseal(cookie, password, "__Host-hamur-session")
        expect(await inside(one.cookie!, one.session.id)).toMatchObject({
          data: { a: 1 },
          flash: { notice: { text: "Saved", at: 3 } },
        })
        const two = await turn(options, one.cookie, (session) => session.consumeFlash("notice"))
        const left = (await inside(two.cookie!, one.session.id)) as Record<string, unknown>
        expect(left.data).toEqual({ a: 1 })
        expect(Object.keys(left)).not.toContain("flash")
      })

      test("consumeFlash without a value returns undefined and writes nothing", async () => {
        const recorded = store()
        const one = await turn(options, undefined, (session) => session.update({ a: 1 }))
        recorded?.calls.splice(0)
        const two = await turn(options, one.cookie, async (session) => [
          await session.consumeFlash("notice"),
          await session.consumeFlash("toString"),
          await session.consumeFlash("__proto__"),
          await session.consumeFlash("constructor"),
        ])
        expect(two.result).toEqual([undefined, undefined, undefined, undefined])
        expect(two.line).toBeUndefined()
        expect(recorded?.writes() ?? 0).toBe(0)
        const fresh = await turn(options, undefined, (session) => session.consumeFlash("notice"))
        expect(fresh.result).toBeUndefined()
        expect(fresh.line).toBeUndefined()
        recorded?.calls.splice(0)
        await turn(options, one.cookie, (session) => session.consumeFlash("notice"))
        expect(recorded?.writes() ?? 0).toBe(0)
      })

      test("consuming is a write: one write for a consume, and a flash and a consume of one request land together", async () => {
        const recorded = store()
        const one = await turn(options, undefined, (session) => session.flash("notice", "Saved"))
        recorded?.calls.splice(0)
        const two = await turn(options, one.cookie, async (session) => {
          await session.flash("other", 1)
          return Promise.all([
            session.consumeFlash("notice"),
            session.consumeFlash("notice"),
            session.consumeFlash("other"),
          ])
        })
        expect(two.result).toEqual(["Saved", undefined, 1])
        expect(recorded?.writes() ?? 1).toBe(1)
        expect((await turn(options, two.cookie, (session) => session.consumeFlash("other"))).result).toBeUndefined()
      })

      test("a key such as __proto__ is a flash key, and prototype names are not flash values", async () => {
        store()
        const one = await turn(options, undefined, async (session) => {
          await session.flash("__proto__", { polluted: true })
          await session.flash("name", "ada")
        })
        const two = await turn(options, one.cookie, async (session) => {
          const own = await session.consumeFlash("__proto__")
          const prototypeName = await session.consumeFlash("constructor")
          await session.flash("__proto__", { again: 1 })
          return [
            prototypeName,
            own,
            await session.consumeFlash("__proto__"),
            await session.consumeFlash("name"),
            await session.consumeFlash("__proto__"),
          ]
        })
        expect(two.result).toEqual([undefined, { polluted: true }, { again: 1 }, "ada", undefined])
      })

      test("flashing a key again replaces it; null and falsy values are values", async () => {
        store()
        const one = await turn(options, undefined, async (session) => {
          await session.flash("a", "first")
          await session.flash("a", "second")
          await session.flash("n", null)
          await session.flash("z", 0)
          await session.flash("f", false)
          await session.flash("e", "")
        })
        const two = await turn(options, one.cookie, async (session) => [
          await session.consumeFlash("a"),
          await session.consumeFlash("n"),
          await session.consumeFlash("z"),
          await session.consumeFlash("f"),
          await session.consumeFlash("e"),
        ])
        expect(two.result).toEqual(["second", null, 0, false, ""])
      })

      test("a flash survives an update and a read-only request that does not ask for it", async () => {
        store()
        const one = await turn(options, undefined, (session) => session.flash("notice", "Saved"))
        const two = await turn(options, one.cookie, (session) => session.update({ a: 1 }))
        const three = await turn(options, two.cookie, async (session) => session.data)
        expect(three.result).toEqual({ a: 1 })
        expect((await turn(options, three.cookie, (session) => session.consumeFlash("notice"))).result).toBe("Saved")
      })

      test("regenerate keeps the flash, with or without new data; the old id of a storage session sees none", async () => {
        store()
        const one = await turn(options, undefined, async (session) => {
          await session.update({ user: "eve" })
          await session.flash("notice", "Welcome")
        })
        const two = await turn(options, one.cookie, (session) => session.regenerate({ data: { user: "ada" } }))
        expect(two.session.id).not.toBe(one.session.id)
        const old = await turn(options, one.cookie, async (session) => [
          session.data,
          await session.consumeFlash("notice"),
        ])
        expect(old.result).toEqual(stored ? [{}, undefined] : [{ user: "eve" }, "Welcome"])
        const three = await turn(options, two.cookie, async (session) => [
          session.data,
          await session.consumeFlash("notice"),
        ])
        expect(three.result).toEqual([{ user: "ada" }, "Welcome"])
      })

      test("flash then regenerate in one request, and regenerate then flash, both reach the new session", async () => {
        store()
        const one = await turn(options, undefined, async (session) => {
          await session.flash("before", 1)
          await session.regenerate()
          await session.flash("after", 2)
        })
        const two = await turn(options, one.cookie, async (session) => [
          await session.consumeFlash("before"),
          await session.consumeFlash("after"),
        ])
        expect(two.result).toEqual([1, 2])
      })

      test("clear drops the flash; a flash after clear belongs to the new session alone", async () => {
        store()
        const one = await turn(options, undefined, async (session) => {
          await session.update({ user: "ada" })
          await session.flash("old", "gone")
        })
        const two = await turn(options, one.cookie, async (session) => {
          await session.clear()
          expect(await session.consumeFlash("old")).toBeUndefined()
          await session.flash("bye", "Logged out")
        })
        expect(two.session.id).not.toBe(one.session.id)
        const three = await turn(options, two.cookie, async (session) => [
          session.data,
          await session.consumeFlash("old"),
          await session.consumeFlash("bye"),
        ])
        expect(three.result).toEqual([{}, undefined, "Logged out"])
        if (stored) expect(await useStorage(STORE).getItem(`__Host-hamur-session:${one.session.id}`)).toBe(TOMBSTONE)
        const cleared = await turn(options, one.cookie, async (session) => {
          await session.clear()
        })
        expect(cleared.line).toContain("Max-Age=0")
        expect((await turn(options, cleared.cookie, (session) => session.consumeFlash("old"))).result).toBeUndefined()
      })

      test("flash values go through the serializer, in a cookie as in a store", async () => {
        store()
        const when = new Date("2026-11-04T10:00:00Z")
        const one = await turn(options, undefined, async (session) => {
          await session.flash("when", when)
          await session.flash("map", new Map([["a", 1n]]))
          await session.flash("set", new Set([1, 2]))
          await session.flash("html", "</script><script>alert(1)</script>")
        })
        const two = await turn(options, one.cookie, async (session) => [
          await session.consumeFlash("when"),
          await session.consumeFlash("map"),
          await session.consumeFlash("set"),
          await session.consumeFlash("html"),
        ])
        expect(two.result).toEqual([when, new Map([["a", 1n]]), new Set([1, 2]), "</script><script>alert(1)</script>"])
        expect((two.result as unknown[])[0]).toBeInstanceOf(Date)
      })

      test("a value the serializer refuses throws at the flash call with its path, and nothing is kept", async () => {
        store()
        const e = event()
        const session = await useSession(e, options)
        await expect(session.flash("save", (() => {}) as never)).rejects.toThrow(
          new DiagnosticError("HAMUR_E2481", "Cannot serialize a function at flash.save"),
        )
        await expect(session.flash("deep", { user: { save() {} } } as never)).rejects.toThrow(
          new DiagnosticError("HAMUR_E2481", "Cannot serialize a function at flash.deep.user.save"),
        )
        expect(await session.consumeFlash("save")).toBeUndefined()
        await flushSessions(e)
        expect(sent(e)).toEqual([])
      })

      test("the exact messages for a key, a value and a write after the answer", async () => {
        store()
        const e = event()
        const session = await useSession(e, options)
        await expect(session.flash(1 as never, "x")).rejects.toThrow("HAMUR_E2277 session.flash key must be a string")
        await expect(session.consumeFlash(Symbol("k") as never)).rejects.toThrow(
          "HAMUR_E2277 session.consumeFlash key must be a string",
        )
        await expect(session.flash("k", undefined as never)).rejects.toThrow(
          "HAMUR_E2278 session.flash needs a value; undefined cannot be stored",
        )
        expect(await session.consumeFlash("k")).toBeUndefined()
        await flushSessions(e)
        if (stored) {
          await expect(session.flash("k", 1)).rejects.toThrow(new Error("session.flash after the response started"))
          await expect(session.consumeFlash("k")).rejects.toThrow(
            new Error("session.consumeFlash after the response started"),
          )
        }
      })

      test("a refresh-only request neither consumes nor drops a flash", async () => {
        store()
        const timed = { ...options, idleTimeout: 1000 } as Parameters<typeof useSession>[1]
        at(0)
        const one = await turn(timed, undefined, (session) => session.flash("notice", "Saved"))
        at(600)
        const refresh = await turn(timed, one.cookie, async (session) => session.data)
        expect(refresh.line).toBeDefined()
        at(700)
        const two = await turn(timed, refresh.cookie, (session) => session.consumeFlash("notice"))
        expect(two.result).toBe("Saved")
        at(1500)
        const refreshed = await turn(timed, two.cookie, (session) => session.consumeFlash("notice"))
        expect(refreshed.result).toBeUndefined()
      })
    })
  }

  describe("a storage session without maxAge renews the key from the entry as stored", () => {
    test("the renewal writes the entry as re-read, so a flash another request consumed stays gone", async () => {
      mountRecorded()
      const timed = { password, storage: STORE, idleTimeout: 1000 }
      at(0)
      const one = await turn(timed, undefined, (session) => session.flash("notice", "Saved"))
      at(600)
      const stale = event(`__Host-hamur-session=${one.cookie}`)
      await useSession(stale, timed)
      expect((await turn(timed, one.cookie, (session) => session.consumeFlash("notice"))).result).toBe("Saved")
      const sentLines = await flushSessions(stale)
      expect(sentLines).toHaveLength(1)
      expect(await useStorage(STORE).getItem(`__Host-hamur-session:${one.session.id}`)).toEqual({
        data: {},
        createdAt: T0,
      })
    })

    test("a pending flash is still in the entry after a refresh-only request", async () => {
      mountRecorded()
      const timed = { password, storage: STORE, idleTimeout: 1000 }
      at(0)
      const one = await turn(timed, undefined, (session) => session.flash("notice", "Saved"))
      at(600)
      const refresh = await turn(timed, one.cookie, async (session) => session.data)
      expect(refresh.line).toBeDefined()
      expect(await useStorage(STORE).getItem(`__Host-hamur-session:${one.session.id}`)).toEqual({
        data: {},
        flash: { notice: "Saved" },
        createdAt: T0,
      })
    })
  })

  for (const { label, options, stored } of kinds) {
    test(`${label}: flash keeps a copy made at the call, so a later change by the caller changes nothing`, async () => {
      if (stored) mountRecorded()
      const e = event()
      const session = await useSession(e, options)
      const value = { text: "Saved", tags: ["a"] } as Record<string, unknown>
      await session.flash("notice", value)
      value.text = "changed"
      ;(value.tags as string[]).push("b")
      value.save = () => {}
      await flushSessions(e)
      const next = await turn(options, sent(e).length ? cookieValue(e) : undefined, (reader) =>
        reader.consumeFlash("notice"),
      )
      expect(next.result).toEqual({ text: "Saved", tags: ["a"] })
    })
  }

  test("a storage session whose data the serializer refuses fails at the write without naming the session id", async () => {
    mountRecorded()
    const e = event()
    const session = await useSession(e, storeOptions)
    await session.update({ save() {} })
    const failure = await flushSessions(e).then(
      () => undefined,
      (error: Error) => error,
    )
    expect(failure).toBeInstanceOf(DiagnosticError)
    expect(failure!.message).toBe(
      new DiagnosticError("HAMUR_E2481", "Cannot serialize a function at session.data.save").message,
    )
    expect(String(failure!.stack)).not.toContain(session.id)
    expect(await useStorage(STORE).getKeys()).toEqual([])
  })

  describe("a cookie session over its size limit", () => {
    test("a flash that does not fit throws the cookie message and is not kept", async () => {
      const e = event()
      const session = await useSession(e, { password })
      await session.flash("small", 1)
      await expect(session.flash("big", "x".repeat(5000))).rejects.toThrow(
        'cookie "__Host-hamur-session" would need more than 6144 bytes; keep the data in a session store',
      )
      expect(await session.consumeFlash("big")).toBeUndefined()
      expect(await session.consumeFlash("small")).toBe(1)
    })
  })

  describe("a storage session with requests that overlap", () => {
    const withFlash = async () => {
      mountRecorded()
      const one = await turn(storeOptions, undefined, async (session) => {
        await session.update({ a: 1 })
        await session.flash("notice", "Saved")
      })
      return one
    }

    test("a write by a request that never touched the flash does not bring back one that another request consumed", async () => {
      const one = await withFlash()
      const slow = event(`__Host-hamur-session=${one.cookie}`)
      const slowSession = await useSession(slow, storeOptions)
      expect((await turn(storeOptions, one.cookie, (session) => session.consumeFlash("notice"))).result).toBe("Saved")
      await slowSession.update({ b: 2 })
      await flushSessions(slow)
      const next = await turn(storeOptions, one.cookie, async (session) => [
        session.data,
        await session.consumeFlash("notice"),
      ])
      expect(next.result).toEqual([{ a: 1, b: 2 }, undefined])
    })

    test("a write by a request that loaded before a flash was set does not drop it", async () => {
      const one = await withFlash()
      const slow = event(`__Host-hamur-session=${one.cookie}`)
      const slowSession = await useSession(slow, storeOptions)
      await turn(storeOptions, one.cookie, (session) => session.flash("second", 2))
      await slowSession.consumeFlash("notice")
      await slowSession.flash("third", 3)
      await flushSessions(slow)
      const next = await turn(storeOptions, one.cookie, async (session) => [
        await session.consumeFlash("notice"),
        await session.consumeFlash("second"),
        await session.consumeFlash("third"),
      ])
      expect(next.result).toEqual([undefined, 2, 3])
    })

    test("a consume removes the flash it read, not a newer one another request set under the same key", async () => {
      mountRecorded()
      const one = await turn(storeOptions, undefined, (session) => session.flash("notice", "v1"))
      const slow = event(`__Host-hamur-session=${one.cookie}`)
      const slowSession = await useSession(slow, storeOptions)
      await turn(storeOptions, one.cookie, async (session) => {
        expect(await session.consumeFlash("notice")).toBe("v1")
        await session.flash("notice", "v2")
      })
      expect(await slowSession.consumeFlash("notice")).toBe("v1")
      await flushSessions(slow)
      expect((await turn(storeOptions, one.cookie, (session) => session.consumeFlash("notice"))).result).toBe("v2")
    })

    test("a consume of a key the request loaded without a value leaves a flash another request set", async () => {
      const one = await withFlash()
      const slow = event(`__Host-hamur-session=${one.cookie}`)
      const slowSession = await useSession(slow, storeOptions)
      await turn(storeOptions, one.cookie, (session) => session.flash("late", "L"))
      expect(await slowSession.consumeFlash("late")).toBeUndefined()
      await slowSession.flash("mine", "M")
      await slowSession.consumeFlash("mine")
      await flushSessions(slow)
      const next = await turn(storeOptions, one.cookie, async (session) => [
        await session.consumeFlash("late"),
        await session.consumeFlash("mine"),
        await session.consumeFlash("notice"),
      ])
      expect(next.result).toEqual(["L", undefined, "Saved"])
    })

    test("a request racing a logout on another instance cannot write its flash back", async () => {
      const gated = gatedDriver()
      mountStorage(STORE, gated.driver)
      const one = await turn(storeOptions, undefined, (session) => session.update({ a: 1 }))
      const late = event(`__Host-hamur-session=${one.cookie}`)
      const lateSession = await useSession(late, storeOptions)
      await lateSession.flash("notice", "Saved")
      const reread = gated.hold()
      const flushed = flushSessions(late)
      await reread
      await useStorage(STORE).setItem(`__Host-hamur-session:${one.session.id}`, TOMBSTONE, { ttl: MAX_AGE })
      gated.release()
      expect(await flushed).toEqual([["set-cookie", expect.stringMatching(/^__Host-hamur-session=; Max-Age=0/)]])
      expect(await useStorage(STORE).getItem(`__Host-hamur-session:${one.session.id}`)).toBe(TOMBSTONE)
      expect(await useStorage(STORE).getKeys()).toHaveLength(1)
    })
  })

  test("a header session carries the flash in its header", async () => {
    mountRecorded()
    for (const extra of [{}, { storage: STORE, maxAge: 3600 }]) {
      const options = { password, header: "x-hamur-session", maxAge: 3600, ...extra }
      const first = createEvent(new Request("http://localhost/"))
      const session = await useSession(first, options)
      await session.flash("notice", "Saved")
      await flushSessions(first)
      const value = first.response.headers.get("x-hamur-session")!
      const second = createEvent(new Request("http://localhost/", { headers: { "x-hamur-session": value } }))
      const next = await useSession(second, options)
      expect(await next.consumeFlash("notice")).toBe("Saved")
      await flushSessions(second)
      const third = createEvent(
        new Request("http://localhost/", {
          headers: { "x-hamur-session": second.response.headers.get("x-hamur-session")! },
        }),
      )
      expect(await (await useSession(third, options)).consumeFlash("notice")).toBeUndefined()
    }
  })

  test("Session<Data, Flash> types the keys and values", async () => {
    const session = await useSession<{ n: number }, { notice: string; count: number }>(event(), { password })
    const notice: string | undefined = await session.consumeFlash("notice")
    const count: number | undefined = await session.consumeFlash("count")
    await session.flash("count", 1)
    const wrong = () => {
      // @ts-expect-error a flash value has the type of its key
      void session.flash("count", "one")
      // @ts-expect-error a flash key is one of the declared keys
      void session.flash("missing", 1)
      // @ts-expect-error nothing named missing to consume
      void session.consumeFlash("missing")
      // @ts-expect-error flash is not in data
      void session.data.notice
    }
    void wrong
    expect([notice, count]).toEqual([undefined, undefined])
  })

  describe("through the app handler", () => {
    const run = [
      { label: "a cookie session", options: { password } as Parameters<typeof useSession>[1], stored: false },
      { label: "a storage session", options: storeOptions as Parameters<typeof useSession>[1], stored: true },
    ]
    const lines: Array<[string, string]> = []
    const routes = (options: Parameters<typeof useSession>[1]) =>
      rawRoutes([
        {
          name: "save",
          path: "/api/save",
          handler: async () => ({
            default: eventHandler(async (e) => {
              await (await useSession(e, options)).flash("notice", "Saved")
              return sendRedirect(e, "/api/page")
            }),
          }),
        },
        {
          name: "page",
          path: "/api/page",
          handler: async () => ({
            default: eventHandler(async (e) => ({
              notice: (await (await useSession(e, options)).consumeFlash("notice")) ?? null,
            })),
          }),
        },
        {
          name: "plain",
          path: "/api/plain",
          handler: async () => ({ default: eventHandler(async (e) => ({ id: (await useSession(e, options)).id })) }),
        },
      ])
    const app = (options: Parameters<typeof useSession>[1], dev = false) =>
      createAppHandler({
        routes: [],
        adapter: { render: async () => ({ body: "" }) },
        rootId: "r",
        dev,
        writeLine: (level, line) => void lines.push([level, line]),
        serverRoutes: routes(options),
      })
    const cookieOf = (answer: Response, before: string) =>
      answer.headers
        .getSetCookie()
        .find((line) => line.startsWith("__Host-hamur-session="))
        ?.split(";")[0] ?? before
    const get = (handler: ReturnType<typeof app>, path: string, cookie = "") =>
      handler.fetch(new Request(`http://localhost${path}`, cookie ? { headers: { cookie } } : {}))

    for (const { label, options, stored } of run) {
      test(`${label}: a flash set before a redirect is on the next page, and gone after it`, async () => {
        if (stored) mountRecorded(40)
        const handler = app(options)
        const saved = await get(handler, "/api/save")
        expect(saved.status).toBe(302)
        const cookie = cookieOf(saved, "")
        expect(cookie).not.toBe("")
        const page = await get(handler, "/api/page", cookie)
        expect(await page.json()).toEqual({ notice: "Saved" })
        const next = cookieOf(page, cookie)
        expect(await (await get(handler, "/api/page", next)).json()).toEqual({ notice: null })
        const plain = await get(handler, "/api/plain", next)
        expect(plain.status).toBe(200)
      })

      test(`${label}: a dev handler prints no new warning for a flash`, async () => {
        if (stored) mountRecorded()
        lines.length = 0
        const handler = app(options, true)
        const saved = await get(handler, "/api/save")
        const cookie = cookieOf(saved, "")
        const page = await get(handler, "/api/page", cookie)
        await get(handler, "/api/page", cookieOf(page, cookie))
        expect(lines.filter(([level]) => level !== "info" && level !== "debug")).toEqual([])
      })
    }

    test("a failed storage write answers the error and the flash is still there for the next try", async () => {
      const recorded = mountRecorded()
      const handler = app(storeOptions)
      const saved = await get(handler, "/api/save")
      const cookie = cookieOf(saved, "")
      const setItem = recorded.driver.setItem
      recorded.driver.setItem = async () => {
        throw new Error("store down")
      }
      const failed = await get(handler, "/api/page", cookie)
      expect(failed.status).toBe(500)
      recorded.driver.setItem = setItem
      expect(await (await get(handler, "/api/page", cookie)).json()).toEqual({ notice: "Saved" })
    })
  })
})

describe("the default session cookie is __Host-hamur-session", () => {
  test("the default set-cookie is __Host-hamur-session with Path=/, HttpOnly, Secure, SameSite=Lax and no Domain", async () => {
    const { header } = await issued({ user: "ada" })
    expect(header).toMatch(/^__Host-hamur-session=1\.[^;]+; Path=\/; HttpOnly; Secure; SameSite=Lax$/)
    expect(header).not.toContain("Domain")
  })

  test("a valid session sent only as hamur-session reads as a new empty session", async () => {
    const { id, cookie } = await issued({ user: "attacker" })
    const planted = await useSession(event(`hamur-session=${cookie}`), { password })
    expect(planted.data).toEqual({})
    expect(planted.id).not.toBe(id)
    const plain = await issued({ user: "attacker" }, { password, name: "hamur-session" })
    expect((await useSession(event(`hamur-session=${plain.cookie}`), { password })).data).toEqual({})
  })

  test("a domain, secure: false or a path other than / gives hamur-session; a given name is used as written", async () => {
    for (const cookie of [{ domain: ".example.com" }, { secure: false }, { path: "/app" }]) {
      const { header } = await issued({ a: 1 }, { password, cookie })
      expect(header, JSON.stringify(cookie)).toStartWith("hamur-session=1.")
    }
    expect((await issued({ a: 1 }, { password, name: "sid" })).header).toStartWith("sid=1.")
  })

  test("calls without name share one default session: other cookie options that change the default name throw as other options do", () => {
    const e = event()
    useSession(e, { password })
    expect(() => useSession(e, { password, cookie: { secure: false } })).toThrow(
      'HAMUR_E2285 useSession was already called for the cookie "__Host-hamur-session" in this request with other options',
    )
    expect(() => useSession(e, { password, cookie: { path: "/" } })).not.toThrow()
    const plain = event()
    useSession(plain, { password, cookie: { domain: ".example.com" } })
    expect(() => useSession(plain, { password })).toThrow(
      'HAMUR_E2285 useSession was already called for the cookie "hamur-session" in this request with other options',
    )
    const named = event()
    useSession(named, { password })
    expect(() => useSession(named, { password, name: "sid", cookie: { secure: false } })).not.toThrow()
  })

  test("a 5 KB session writes __Host-hamur-session.0 and .1, each with the __Host- attributes", async () => {
    const e = event()
    await (await useSession(e, { password })).update({ blob: "x".repeat(3800) })
    const written = sent(e)
    expect(written.map((line) => line.split("=")[0])).toEqual([
      "__Host-hamur-session",
      "__Host-hamur-session.0",
      "__Host-hamur-session.1",
    ])
    for (const line of written) expect(line).toEndWith("; Path=/; HttpOnly; Secure; SameSite=Lax")
  })
})

test("reading empty session data needs no id until it is read or written", async () => {
  const e = event()
  const uuid = spyOn(crypto, "randomUUID")
  try {
    const session = await useSession(e, { password })
    expect(session.data).toEqual({})
    expect(storedSessionId(session)).toBeUndefined()
    expect(uuid).not.toHaveBeenCalled()
    const id = session.id
    expect(uuid).toHaveBeenCalledTimes(1)
    await session.update({ user: "ada" })
    expect(storedSessionId(session)).toBe(id)
    expect(session.id).toBe(id)
  } finally {
    uuid.mockRestore()
  }
})
