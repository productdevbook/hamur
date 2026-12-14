import { afterEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { configureAppKey } from "./crypto/app-key.ts"
import {
  CSRF_COOKIE,
  CSRF_HOST_COOKIE,
  CSRF_MAX_AGE,
  csrf,
  generateCsrfToken,
  sessionCsrfSecret,
  verifyCsrfToken,
} from "./csrf.ts"
import { timingSafeEqual } from "./crypto/timing-safe-equal.ts"
import { useSession, type Session } from "./session.ts"
import type { CsrfOptions } from "./csrf.ts"
import { readBody } from "./body.ts"
import { createEvent } from "./event.ts"

const SECRET = "a-csrf-secret-of-at-least-32-chars!"
const T0 = new Date("2026-01-01T00:00:00Z").getTime()

afterEach(() => setSystemTime())

/** Bun.CSRF reads the real clock, so tokens for csrf(event) are issued in the past instead of moving the clock. */
async function issuedAgo(ms: number): Promise<string> {
  setSystemTime(new Date(Date.now() - ms))
  const token = await generateCsrfToken(SECRET)
  setSystemTime()
  return token
}

function event(method: string, init: { cookie?: string; header?: string; form?: string; url?: string } = {}) {
  const headers = new Headers()
  if (init.cookie !== undefined) headers.set("cookie", `${CSRF_COOKIE}=${init.cookie}`)
  if (init.header !== undefined) headers.set("x-csrf-token", init.header)
  if (init.form !== undefined) headers.set("content-type", "application/x-www-form-urlencoded")
  return createEvent(new Request(init.url ?? "http://localhost/form", { method, headers, body: init.form }))
}

const cookieOf = (e: ReturnType<typeof event>) =>
  e.response.headers.getSetCookie().find((c) => c.startsWith(`${CSRF_COOKIE}=`) || c.startsWith(`${CSRF_HOST_COOKIE}=`))

describe("token format", () => {
  test("Bun.CSRF and the HMAC fallback produce interchangeable tokens", async () => {
    const fromBun = Bun.CSRF.generate(SECRET, { expiresIn: CSRF_MAX_AGE })
    expect(await verifyCsrfToken(SECRET, fromBun)).toBe(true)
    const fromFallback = await generateCsrfToken(SECRET)
    expect(fromFallback).toMatch(/^[A-Za-z0-9_-]{86}$/)
    expect(Bun.CSRF.verify(fromFallback, { secret: SECRET, maxAge: CSRF_MAX_AGE })).toBe(true)
    expect(Bun.CSRF.verify(fromFallback, { secret: `${SECRET}x` })).toBe(false)
    expect(await verifyCsrfToken(`${SECRET}x`, fromBun)).toBe(false)
  })

  test("both sides agree on expiry", async () => {
    const fromBun = Bun.CSRF.generate(SECRET, { expiresIn: 30 })
    const fromFallback = await generateCsrfToken(SECRET, 30)
    expect(Bun.CSRF.verify(fromFallback, { secret: SECRET })).toBe(true)
    expect(await verifyCsrfToken(SECRET, fromBun)).toBe(true)
    await Bun.sleep(50)
    expect(Bun.CSRF.verify(fromFallback, { secret: SECRET })).toBe(false)
    expect(await verifyCsrfToken(SECRET, fromBun)).toBe(false)
  })

  test("the fallback checks maxAge apart from the token's own expiresIn", async () => {
    setSystemTime(T0)
    const token = await generateCsrfToken(SECRET, 0)
    setSystemTime(T0 + 10 * CSRF_MAX_AGE)
    expect(await verifyCsrfToken(SECRET, token, 20 * CSRF_MAX_AGE)).toBe(true)
    expect(await verifyCsrfToken(SECRET, token)).toBe(false)
  })

  test("the fallback rejects tampered, truncated and padded tokens", async () => {
    const token = await generateCsrfToken(SECRET)
    const flipped = `${token.slice(0, 10)}${token[10] === "A" ? "B" : "A"}${token.slice(11)}`
    expect(await verifyCsrfToken(SECRET, flipped)).toBe(false)
    expect(await verifyCsrfToken(SECRET, token.slice(0, -1))).toBe(false)
    expect(await verifyCsrfToken(SECRET, `${token}=`)).toBe(false)
    expect(await verifyCsrfToken(SECRET, "")).toBe(false)
  })

  test("timingSafeEqual", () => {
    expect(timingSafeEqual("abc", "abc")).toBe(true)
    expect(timingSafeEqual("abc", "abd")).toBe(false)
    expect(timingSafeEqual("abc", "ab")).toBe(false)
    expect(timingSafeEqual("", "a")).toBe(false)
    expect(timingSafeEqual("", "")).toBe(true)
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true)
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false)
    expect(timingSafeEqual(new Uint8Array([1, 2, 0]), new Uint8Array([1, 2]))).toBe(false)
  })

  test("a token the removed Bun.CSRF branch issued (recorded 2026-11-04) still verifies in csrf(event)", async () => {
    const recorded = "AAABoaZC6HkuhMOQfd0jtr5wxwcKJL9yAAAAAAUmXAAzuJ1ccL_uIWrkYy5hQk3k9o2HgQudovoNAlmbngnxTA"
    setSystemTime(new Date(1_793_790_765_177 + 3_600_000))
    expect(await verifyCsrfToken(SECRET, recorded)).toBe(true)
    expect(await csrf(event("POST", { cookie: recorded, header: recorded }), { secret: SECRET })).toBe(recorded)
    expect(await verifyCsrfToken(`${SECRET}x`, recorded)).toBe(false)
  })
})

describe("csrf(event)", () => {
  test("a safe request gets a token cookie and the token; Bun.CSRF is not called", async () => {
    const generate = spyOn(Bun.CSRF, "generate")
    const verify = spyOn(Bun.CSRF, "verify")
    const e = event("GET", { url: "https://example.com/form" })
    const token = await csrf(e, { secret: SECRET })
    expect(await csrf(event("POST", { cookie: token, header: token }), { secret: SECRET })).toBe(token)
    expect(generate).not.toHaveBeenCalled()
    expect(verify).not.toHaveBeenCalled()
    generate.mockRestore()
    verify.mockRestore()
    const cookie = cookieOf(e)!
    expect(cookie).toStartWith(`${CSRF_HOST_COOKIE}=${token};`)
    expect(cookie).not.toContain("Domain")
    expect(cookie).toContain("Path=/")
    expect(cookie).toContain("SameSite=Lax")
    expect(cookie).toContain("Secure")
    expect(cookie).toContain("Max-Age=86400")
    expect(cookieOf(event("GET"))).toBeUndefined()
  })

  test("QUERY is safe: without a token it passes and gets the token like GET", async () => {
    const e = event("QUERY")
    const token = await csrf(e, { secret: SECRET })
    expect(await verifyCsrfToken(SECRET, token)).toBe(true)
    expect(cookieOf(e)).toStartWith(`${CSRF_COOKIE}=${token};`)
    const kept = event("QUERY", { cookie: token })
    expect(await csrf(kept, { secret: SECRET })).toBe(token)
    expect(cookieOf(kept)).toBeUndefined()
  })

  test("a valid cookie is kept for its whole life, so a form opened hours ago still submits", async () => {
    const aged = await issuedAgo(13 * 3_600_000)
    const tab = event("GET", { cookie: aged })
    expect(await csrf(tab, { secret: SECRET })).toBe(aged)
    expect(cookieOf(tab)).toBeUndefined()
    expect(await csrf(event("POST", { cookie: aged, header: aged }), { secret: SECRET })).toBe(aged)
    const expired = await issuedAgo(CSRF_MAX_AGE + 60_000)
    const renewed = event("GET", { cookie: expired })
    expect(await csrf(renewed, { secret: SECRET })).not.toBe(expired)
    expect(cookieOf(renewed)).toBeDefined()
  })

  test("Secure follows the forwarded proto with trustProxy, and the secure option", async () => {
    const forwarded = (trustProxy: boolean) =>
      createEvent(new Request("http://internal/form", { headers: { "x-forwarded-proto": "https" } }), { trustProxy })
    const trusted = forwarded(true)
    await csrf(trusted, { secret: SECRET })
    expect(cookieOf(trusted)).toContain("Secure")
    const untrusted = forwarded(false)
    await csrf(untrusted, { secret: SECRET })
    expect(cookieOf(untrusted)).not.toContain("Secure")
    const forced = event("GET")
    await csrf(forced, { secret: SECRET, secure: true })
    expect(cookieOf(forced)).toContain("Secure")
    const off = event("GET", { url: "https://example.com/" })
    await csrf(off, { secret: SECRET, secure: false })
    expect(cookieOf(off)).not.toContain("Secure")
  })

  test("a token issued more than a minute in the future is refused on both paths", async () => {
    const ahead = await issuedAgo(-5 * 60_000)
    expect(await verifyCsrfToken(SECRET, ahead)).toBe(false)
    expect(await verifyCsrfToken(SECRET, await issuedAgo(-30_000))).toBe(true)
    const tab = event("GET", { cookie: ahead })
    expect(await csrf(tab, { secret: SECRET })).not.toBe(ahead)
    await expect(csrf(event("POST", { cookie: ahead, header: ahead }), { secret: SECRET })).rejects.toMatchObject({
      status: 403,
    })
  })

  test("a form above the body limit is 413, maxBodySize raises it, and a later larger read still works", async () => {
    const token = await generateCsrfToken(SECRET)
    const big = () => {
      const form = new FormData()
      form.set("_csrf", token)
      form.set("file", new File([new Uint8Array(2 * 1048576)], "a.bin"))
      const request = new Request("http://localhost/upload", {
        method: "POST",
        body: form,
        headers: { cookie: `${CSRF_COOKIE}=${token}` },
      })
      return createEvent(
        new Request(request, {
          headers: { ...Object.fromEntries(request.headers), "content-length": String(2 * 1048576 + 400) },
        }),
      )
    }
    const refused = big()
    await expect(csrf(refused, { secret: SECRET })).rejects.toMatchObject({ status: 413 })
    expect((await readBody<Record<string, unknown>>(refused, { maxBodySize: 10 * 1048576 }))!._csrf).toBe(token)
    const allowed = big()
    expect(await csrf(allowed, { secret: SECRET, maxBodySize: 10 * 1048576 })).toBe(token)
  })

  test("an unsafe request passes with the cookie token in the header or the _csrf form field", async () => {
    const token = await generateCsrfToken(SECRET)
    expect(await csrf(event("POST", { cookie: token, header: token }), { secret: SECRET })).toBe(token)
    expect(await csrf(event("DELETE", { cookie: token, header: token }), { secret: SECRET })).toBe(token)
    expect(await csrf(event("POST", { cookie: token, form: `a=1&_csrf=${token}` }), { secret: SECRET })).toBe(token)
  })

  test("an unsafe request is 403 without a cookie, without a token, with a mismatch or a forged pair", async () => {
    const token = await generateCsrfToken(SECRET)
    const other = await generateCsrfToken(SECRET)
    const forged = await generateCsrfToken(`${SECRET}-other`)
    const cases = [
      event("POST", { header: token }),
      event("POST", { cookie: token }),
      event("POST", { cookie: token, header: other }),
      event("POST", { cookie: token, header: "" }),
      event("PUT", { cookie: forged, header: forged }),
      event("PATCH", { cookie: "x", header: "x" }),
      event("POST", { cookie: token, form: "_csrf=nope" }),
    ]
    for (const e of cases) await expect(csrf(e, { secret: SECRET })).rejects.toMatchObject({ status: 403 })
  })

  test("an expired token pair is 403", async () => {
    const token = await issuedAgo(CSRF_MAX_AGE + 60_000)
    await expect(csrf(event("POST", { cookie: token, header: token }), { secret: SECRET })).rejects.toMatchObject({
      status: 403,
    })
  })

  test("a secret under 32 characters throws", async () => {
    await expect(csrf(event("GET"), { secret: "short" })).rejects.toThrow(/^HAMUR_E2316 /)
    configureAppKey(undefined, { dev: false, warn: () => {} })
    await expect(csrf(event("GET"), undefined)).rejects.toThrow(
      "HAMUR_E2244 HAMUR_KEY is not set; run hamur create-key --env, or set it in the deployment",
    )
  })

  test("on https only the __Host- cookie counts; a plain hamur-csrf cookie a subdomain could plant is ignored", async () => {
    const token = await generateCsrfToken(SECRET)
    const https = (method: string, cookie: string, header?: string) =>
      createEvent(
        new Request("https://app.example.com/f", {
          method,
          headers: { cookie, ...(header ? { "x-csrf-token": header } : {}) },
        }),
      )
    await expect(csrf(https("POST", `${CSRF_COOKIE}=${token}`, token), { secret: SECRET })).rejects.toMatchObject({
      status: 403,
    })
    expect(await csrf(https("POST", `${CSRF_HOST_COOKIE}=${token}`, token), { secret: SECRET })).toBe(token)
    const planted = https("GET", `${CSRF_COOKIE}=${token}`)
    expect(await csrf(planted, { secret: SECRET })).not.toBe(token)
    expect(cookieOf(planted)).toStartWith(`${CSRF_HOST_COOKIE}=`)
    const http = event("POST", { cookie: token, header: token })
    expect(await csrf(http, { secret: SECRET })).toBe(token)
  })
})

describe("csrf(event) bound to a session", () => {
  const PASSWORD = "a-session-password-of-32-characters!"
  async function sessionCookie(): Promise<string> {
    const e = createEvent(new Request("http://localhost/login"))
    await (await useSession(e, { password: PASSWORD })).update({ user: 1 })
    return e.response.headers.getSetCookie()[0]!.split(";")[0]!
  }
  const request = (method: string, cookies: string[], header?: string) =>
    createEvent(
      new Request("http://localhost/f", {
        method,
        headers: { cookie: cookies.join("; "), ...(header ? { "x-csrf-token": header } : {}) },
      }),
    )

  test("a token issued for session A is rejected for session B and without a session", async () => {
    const [a, b] = [await sessionCookie(), await sessionCookie()]
    const get = request("GET", [a])
    const token = await csrf(get, { secret: SECRET, session: await useSession(get, { password: PASSWORD }) })
    const pair = `${CSRF_COOKIE}=${token}`
    const asA = request("POST", [a, pair], token)
    expect(await csrf(asA, { secret: SECRET, session: await useSession(asA, { password: PASSWORD }) })).toBe(token)
    const asB = request("POST", [b, pair], token)
    await expect(
      csrf(asB, { secret: SECRET, session: await useSession(asB, { password: PASSWORD }) }),
    ).rejects.toMatchObject({ status: 403 })
    await expect(csrf(request("POST", [pair], token), { secret: SECRET })).rejects.toMatchObject({ status: 403 })
  })

  test("an unbound token (attacker's own, no session) is rejected once the victim has a session", async () => {
    const attacker = await csrf(event("GET"), { secret: SECRET })
    const victim = await sessionCookie()
    const forged = request("POST", [victim, `${CSRF_COOKIE}=${attacker}`], attacker)
    await expect(
      csrf(forged, { secret: SECRET, session: await useSession(forged, { password: PASSWORD }) }),
    ).rejects.toMatchObject({ status: 403 })
  })

  test("a new session is stored by csrf, so the first form submits whatever the handler does next", async () => {
    const first = request("GET", [])
    const session = await useSession(first, { password: PASSWORD })
    const token = await csrf(first, { secret: SECRET, session })
    await session.update({ visited: true })
    const sent = first.response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]!)
    expect(sent.some((cookie) => cookie.startsWith("__Host-hamur-session="))).toBe(true)
    const next = request("POST", sent, token)
    expect(await csrf(next, { secret: SECRET, session: await useSession(next, { password: PASSWORD }) })).toBe(token)
  })

  test("clear() drops the binding", async () => {
    const logout = request("GET", [await sessionCookie()])
    const session = await useSession(logout, { password: PASSWORD })
    const bound = await csrf(logout, { secret: SECRET, session })
    await session.clear()
    const after = request("GET", [`${CSRF_COOKIE}=${bound}`])
    expect(await csrf(after, { secret: SECRET, session: await useSession(after, { password: PASSWORD }) })).not.toBe(
      bound,
    )
  })

  test("regenerate() rejects every token bound to the old id and a safe request then gets a new one", async () => {
    const before = await sessionCookie()
    const get = request("GET", [before])
    const old = await csrf(get, { secret: SECRET, session: await useSession(get, { password: PASSWORD }) })
    const pair = `${CSRF_COOKIE}=${old}`
    const login = request("POST", [before, pair], old)
    const session = await useSession(login, { password: PASSWORD })
    expect(await csrf(login, { secret: SECRET, session })).toBe(old)
    await session.regenerate()
    const after = login.response.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith("__Host-hamur-session="))!
      .split(";")[0]!
    const replay = request("POST", [after, pair], old)
    await expect(
      csrf(replay, { secret: SECRET, session: await useSession(replay, { password: PASSWORD }) }),
    ).rejects.toMatchObject({ status: 403 })
    const page = request("GET", [after, pair])
    const fresh = await csrf(page, { secret: SECRET, session: await useSession(page, { password: PASSWORD }) })
    expect(fresh).not.toBe(old)
    const submit = request("POST", [after, `${CSRF_COOKIE}=${fresh}`], fresh)
    expect(await csrf(submit, { secret: SECRET, session: await useSession(submit, { password: PASSWORD }) })).toBe(
      fresh,
    )
    const oldSession = request("POST", [before, `${CSRF_COOKIE}=${fresh}`], fresh)
    await expect(
      csrf(oldSession, { secret: SECRET, session: await useSession(oldSession, { password: PASSWORD }) }),
    ).rejects.toMatchObject({ status: 403 })
  })

  test("csrf after regenerate in the same request returns a token bound to the new id that submits", async () => {
    const before = await sessionCookie()
    const get = request("GET", [before])
    const old = await csrf(get, { secret: SECRET, session: await useSession(get, { password: PASSWORD }) })
    const login = request("POST", [before, `${CSRF_COOKIE}=${old}`], old)
    const session = await useSession(login, { password: PASSWORD })
    expect(await csrf(login, { secret: SECRET, session })).toBe(old)
    await session.regenerate()
    const fresh = await csrf(login, { secret: SECRET, session })
    expect(fresh).not.toBe(old)
    expect(await csrf(login, { secret: SECRET, session })).toBe(fresh)
    const sent = login.response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]!)
    expect(sent).toContain(`${CSRF_COOKIE}=${fresh}`)
    const next = request("POST", sent, fresh)
    expect(await csrf(next, { secret: SECRET, session: await useSession(next, { password: PASSWORD }) })).toBe(fresh)
  })

  test("an unsafe request that did not pass the check is still checked after regenerate", async () => {
    const forged = request("POST", [await sessionCookie()])
    const session = await useSession(forged, { password: PASSWORD })
    await session.regenerate()
    await expect(csrf(forged, { secret: SECRET, session })).rejects.toMatchObject({ status: 403 })
    await expect(csrf(forged, { secret: SECRET, session })).rejects.toMatchObject({ status: 403 })
  })

  test("a session option that is not an awaited useSession result throws", async () => {
    const e = request("POST", [await sessionCookie()])
    await expect(csrf(e, { secret: SECRET, session: useSession(e, { password: PASSWORD }) as never })).rejects.toThrow(
      /^HAMUR_E2317 /,
    )
    await expect(csrf(e, { secret: SECRET, session: { id: "x", data: {} } as never })).rejects.toThrow(/^HAMUR_E2317 /)
  })

  test("CsrfOptions.session takes a Session of any data and nothing else", async () => {
    const typed: Session<{ user: string }> = await useSession<{ user: string }>(request("GET", []), {
      password: PASSWORD,
    })
    const options: CsrfOptions = { secret: SECRET, session: typed }
    // @ts-expect-error a number is not a session
    const wrong: CsrfOptions = { secret: SECRET, session: 3 }
    expect(await csrf(request("GET", []), options)).toMatch(/^[A-Za-z0-9_-]{86}$/)
    await expect(csrf(request("GET", []), wrong)).rejects.toThrow(/^HAMUR_E2317 /)
  })

  test("bound tokens interchange between Bun.CSRF and the fallback", async () => {
    const derived = await sessionCsrfSecret(SECRET, "session-a")
    expect(derived).toMatch(/^[0-9a-f]{64}$/)
    expect(await verifyCsrfToken(derived, Bun.CSRF.generate(derived, { expiresIn: CSRF_MAX_AGE }))).toBe(true)
    expect(Bun.CSRF.verify(await generateCsrfToken(derived), { secret: derived })).toBe(true)
    expect(await verifyCsrfToken(await sessionCsrfSecret(SECRET, "session-b"), await generateCsrfToken(derived))).toBe(
      false,
    )
  })
})
