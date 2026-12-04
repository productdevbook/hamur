import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { defineMiddleware } from "../../app/server-function.ts"
import { createEvent, type HamurEvent } from "../event.ts"
import { basicAuth, requireBasicAuth } from "./basic-auth.ts"
import { requireBearerToken } from "./bearer.ts"
import * as equality from "./timing-safe-equal.ts"
import { setEnvValues } from "../../runtime/env.ts"
import { env } from "../../shared/env-ref.ts"

const basic = (credentials: string | Uint8Array) => `Basic ${Buffer.from(credentials).toString("base64")}`
const requestWith = (authorization?: string) =>
  new Request("http://localhost/", authorization === undefined ? {} : { headers: { authorization } })
const eventWith = (authorization?: string, runtimeConfig?: Record<string, unknown>): HamurEvent =>
  createEvent(requestWith(authorization), runtimeConfig ? { runtimeConfig } : undefined)
const refusal = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error("expected a refusal")
    },
    (error: { status?: number; message: string }) => error,
  )

const CHALLENGE = 'Basic realm="Hamur", charset="UTF-8"'
const options = { username: "admin", password: "s3cret" }

afterEach(() => void spyOn(equality, "timingSafeEqual").mockRestore())

describe("requireBasicAuth (RFC 7617)", () => {
  test("the right credentials set event.context.basicAuth and return it", async () => {
    const event = eventWith(basic("admin:s3cret"))
    expect(await requireBasicAuth(event, options)).toEqual({ username: "admin" })
    expect(event.context.basicAuth).toEqual({ username: "admin" })
    expect(event.response.headers.get("www-authenticate")).toBeNull()
  })

  test("a missing header answers 401 Unauthorized with the challenge, the realm default Hamur", async () => {
    const event = eventWith()
    const error = await refusal(requireBasicAuth(event, options))
    expect([error.status, error.message]).toEqual([401, "Unauthorized"])
    expect(event.response.headers.get("www-authenticate")).toBe(CHALLENGE)
    expect(event.context.basicAuth).toBeUndefined()
  })

  test("a wrong username, a wrong password and both answer the same 401 with the realm given", async () => {
    for (const credentials of ["root:s3cret", "admin:wrong", "root:wrong", "admin:", ":s3cret", ":"]) {
      const event = eventWith(basic(credentials))
      const error = await refusal(requireBasicAuth(event, { ...options, realm: "Admin area" }))
      expect([error.status, error.message]).toEqual([401, "Unauthorized"])
      expect(event.response.headers.get("www-authenticate")).toBe('Basic realm="Admin area", charset="UTF-8"')
    }
  })

  test("the scheme is case-insensitive and any number of spaces may follow it", async () => {
    const token = Buffer.from("admin:s3cret").toString("base64")
    for (const header of [`basic ${token}`, `BASIC ${token}`, `bAsIc   ${token}`])
      expect(await requireBasicAuth(eventWith(header), options)).toEqual({ username: "admin" })
  })

  test("the password may hold colons; the username ends at the first one", async () => {
    expect(
      await requireBasicAuth(eventWith(basic("admin:pa:ss:word")), { username: "admin", password: "pa:ss:word" }),
    ).toEqual({ username: "admin" })
    await refusal(requireBasicAuth(eventWith(basic("admin:pa:ss")), { username: "admin", password: "pa:ss:word" }))
    await refusal(requireBasicAuth(eventWith(basic("ad:min:s3cret")), options))
  })

  test("credentials are UTF-8, and NFC and NFD of one text are the same credentials", async () => {
    const utf8 = { username: "çalı", password: "pässwörd 🔑" }
    expect(await requireBasicAuth(eventWith(basic("çalı:pässwörd 🔑")), utf8)).toEqual({ username: "çalı" })
    const decomposed = "çalı:pässwörd 🔑".normalize("NFD")
    expect(decomposed).not.toBe("çalı:pässwörd 🔑")
    expect(await requireBasicAuth(eventWith(basic(decomposed)), utf8)).toEqual({ username: decomposed.split(":")[0]! })
    await refusal(requireBasicAuth(eventWith(basic("cali:pässwörd 🔑")), utf8))
    const latin1 = `Basic ${Buffer.from("çalı:pässwörd", "latin1").toString("base64")}`
    await refusal(requireBasicAuth(eventWith(latin1), { username: "çalı", password: "pässwörd" }))
  })

  test("a header that is not RFC 7617 is a 401, never a 500", async () => {
    const malformed = [
      "Basic",
      "Basic ",
      "Basic !!!!",
      "Basic YWRtaW46czNjcmV0=x",
      "Basic YWRtaW46czNjcmV0=====",
      "Basic YWRtaW46czNjcmV",
      "Basic YWJj=",
      "Basic YR==",
      "Basic YWRtaW46 czNjcmV0",
      "Basic YWRtaW4_czNjcmV0",
      "Basic YWRtaW46czNjcmV0, Basic YWRtaW46czNjcmV0",
      basic("no colon at all"),
      basic(new Uint8Array([0x61, 0x3a, 0xff, 0xfe])),
      basic(new Uint8Array([0xc3, 0x28, 0x3a, 0x61])),
      basic("admin:s3\u0000cret"),
      basic("admin\n:s3cret"),
      basic("admin:s3cret\u007f"),
      "Bearer YWRtaW46czNjcmV0",
      "Digest username=admin",
      "Basicc YWRtaW46czNjcmV0",
      "YWRtaW46czNjcmV0",
    ]
    for (const header of malformed) {
      const event = eventWith(header)
      const error = await refusal(requireBasicAuth(event, options))
      expect([header, error.status]).toEqual([header, 401])
      expect(event.response.headers.get("www-authenticate")).toBe(CHALLENGE)
    }
  })

  test("base64 must be canonical: padding exact and no stray trailing bits", async () => {
    const short = { username: "admin", password: "s3cre" }
    expect(await requireBasicAuth(eventWith("Basic YWRtaW46czNjcmU="), short)).toEqual({ username: "admin" })
    for (const header of [
      "Basic YWRtaW46czNjcmV=",
      "Basic YWRtaW46czNjcmW=",
      "Basic YWRtaW46czNjcmU",
      "Basic YWRtaW46czNjcmU==",
    ]) {
      expect([header, (await refusal(requireBasicAuth(eventWith(header), short))).status]).toEqual([header, 401])
    }
  })

  test("a byte order mark at the start of a password is part of it", async () => {
    expect(await requireBasicAuth(eventWith(basic("admin:﻿pw")), { username: "admin", password: "﻿pw" })).toEqual({
      username: "admin",
    })
    await refusal(requireBasicAuth(eventWith(basic("admin:pw")), { username: "admin", password: "﻿pw" }))
  })

  test("both fields are always compared as digests through timingSafeEqual", async () => {
    const spy = spyOn(equality, "timingSafeEqual")
    await refusal(requireBasicAuth(eventWith(basic("root:wrong")), options))
    expect(spy).toHaveBeenCalledTimes(2)
    spy.mockClear()
    await requireBasicAuth(eventWith(basic("admin:s3cret")), options)
    expect(spy).toHaveBeenCalledTimes(2)
    for (const [left, right] of spy.mock.calls) {
      expect([left.length, right.length]).toEqual([32, 32])
    }
    spy.mockClear()
    await refusal(requireBasicAuth(eventWith(basic("a-much-longer-username-than-configured:x")), options))
    expect(spy.mock.calls.map(([left, right]) => [left.length, right.length])).toEqual([
      [32, 32],
      [32, 32],
    ])
  })

  test("a fake that accepts everything shows the comparison decides", async () => {
    spyOn(equality, "timingSafeEqual").mockReturnValue(true)
    expect(await requireBasicAuth(eventWith(basic("anyone:anything")), options)).toEqual({ username: "anyone" })
  })

  test("verify gets the decoded username, password and the event; true lets the request in, anything else is a 401", async () => {
    const seen: unknown[] = []
    const event = eventWith(basic("ada:pa:ss"))
    const verify = (user: string, pass: string, given: HamurEvent) => (seen.push([user, pass, given === event]), true)
    expect(await requireBasicAuth(event, { verify })).toEqual({ username: "ada" })
    expect(seen).toEqual([["ada", "pa:ss", true]])
    for (const answer of [false, undefined, "yes", 1]) {
      const refused = eventWith(basic("ada:pa:ss"))
      expect((await refusal(requireBasicAuth(refused, { verify: async () => answer as never }))).status).toBe(401)
      expect(refused.response.headers.get("www-authenticate")).toBe(CHALLENGE)
    }
    await expect(
      requireBasicAuth(eventWith(basic("ada:x")), {
        verify: () => {
          throw new Error("db down")
        },
      }),
    ).rejects.toThrow("db down")
  })

  test("verify is not called for a header it could not read", async () => {
    let calls = 0
    await refusal(requireBasicAuth(eventWith("Basic !!!"), { verify: () => (calls++, true) }))
    await refusal(requireBasicAuth(eventWith(), { verify: () => (calls++, true) }))
    expect(calls).toBe(0)
  })

  test('a password env("NAME") is read from the app/env.ts values of the server start; an unset one is an error, not a pass', async () => {
    const withKey = { password: env("ADMIN_PASSWORD"), username: "admin" }
    setEnvValues({ ADMIN_PASSWORD: "from-env" })
    expect(await requireBasicAuth(eventWith(basic("admin:from-env")), withKey)).toEqual({ username: "admin" })
    await refusal(requireBasicAuth(eventWith(basic("admin:other")), withKey))
    for (const values of [{}, { ADMIN_PASSWORD: "" }]) {
      setEnvValues(values)
      await expect(requireBasicAuth(eventWith(basic("admin:")), withKey)).rejects.toThrow(
        'requireBasicAuth password reads env "ADMIN_PASSWORD", which is not set',
      )
      await expect(requireBasicAuth(eventWith(), withKey)).rejects.toThrow("which is not set")
    }
    setEnvValues({ ADMIN_PASSWORD: ["a"] })
    await expect(requireBasicAuth(eventWith(basic("admin:x")), withKey)).rejects.toThrow(
      'reads env "ADMIN_PASSWORD", which is an array, not a string',
    )
  })

  test("options that cannot protect anything throw a TypeError", async () => {
    const bad = (value: unknown) => requireBasicAuth(eventWith(), value as never)
    await expect(bad({})).rejects.toThrow(
      new TypeError("requireBasicAuth needs { username, password } or { verify }; neither may be empty"),
    )
    await expect(bad({ username: "a", password: "" })).rejects.toThrow("neither may be empty")
    await expect(bad({ username: "", password: "x" })).rejects.toThrow("neither may be empty")
    await expect(bad({ username: "a:b", password: "x" })).rejects.toThrow(
      new TypeError('requireBasicAuth username must not contain ":"'),
    )
    await expect(bad({ username: "a", password: "x", verify: () => true })).rejects.toThrow(
      new TypeError("requireBasicAuth takes { username, password } or { verify }, not both"),
    )
    await expect(bad({ verify: "yes" })).rejects.toThrow(new TypeError("requireBasicAuth verify must be a function"))
    await expect(bad({ username: "a", password: "x", realm: 'a"b' })).rejects.toThrow(
      new TypeError('requireBasicAuth realm must not contain ", \\, a control character or a character above U+00FF'),
    )
    for (const realm of ["a\\", "a\r\nSet-Cookie: x=1", "a\u0000", "a\u007f", "Админ", "🔒"])
      await expect(bad({ username: "a", password: "x", realm })).rejects.toThrow("realm must not contain")
    await expect(bad({ username: "a", password: "x", realm: 5 })).rejects.toThrow(
      "requireBasicAuth realm must be a string",
    )
    expect(
      await requireBasicAuth(eventWith(basic("a:x")), { username: "a", password: "x", realm: "Café ümlaut" }),
    ).toEqual({ username: "a" })
  })

  test("a realm with Latin-1 text is sent as a header value", async () => {
    const event = eventWith()
    await refusal(requireBasicAuth(event, { ...options, realm: "Café ümlaut" }))
    expect(event.response.headers.get("www-authenticate")).toBe('Basic realm="Café ümlaut", charset="UTF-8"')
  })
})

describe("basicAuth", () => {
  const step = (given: HamurEvent, opts: Parameters<typeof basicAuth>[0] = options) =>
    basicAuth(opts)({ event: given, input: undefined, context: given.context, next: async () => "next" })

  test("is a request step that lets a good request continue and throws a 401 for the rest", async () => {
    const good = eventWith(basic("admin:s3cret"))
    expect(await step(good)).toBeUndefined()
    expect(good.context.basicAuth).toEqual({ username: "admin" })
    const bad = eventWith(basic("admin:no"))
    expect((await refusal(Promise.resolve(step(bad)))).status).toBe(401)
    expect(bad.response.headers.get("www-authenticate")).toBe(CHALLENGE)
  })

  test("defineMiddleware takes it as the server part", async () => {
    const middleware = defineMiddleware({ server: basicAuth({ verify: (user) => user === "ada" }) })
    const given = eventWith(basic("ada:x"))
    await middleware.server!({ event: given, input: undefined, context: given.context, next: async () => undefined })
    expect(given.context.basicAuth).toEqual({ username: "ada" })
  })

  test("a realm or option error is thrown where the step is made", () => {
    expect(() => basicAuth({ ...options, realm: 'x"' })).toThrow("basicAuth realm must not contain")
    expect(() => basicAuth({} as never)).toThrow(
      new TypeError("basicAuth needs { username, password } or { verify }; neither may be empty"),
    )
  })
})

describe("requireBearerToken (RFC 6750)", () => {
  test("the right token is returned; the scheme is case-insensitive", async () => {
    for (const scheme of ["Bearer", "bearer", "BEARER"])
      expect(
        await requireBearerToken(eventWith(`${scheme} abc.DEF-1_2~3+4/5==`), { token: "abc.DEF-1_2~3+4/5==" }),
      ).toBe("abc.DEF-1_2~3+4/5==")
  })

  test("a missing header, or another scheme, answers 401 with a bare Bearer challenge", async () => {
    for (const header of [undefined, "Basic YWRtaW46czNjcmV0", "Digest x", "Bearerx abc", "token abc"]) {
      const event = eventWith(header)
      const error = await refusal(requireBearerToken(event, { token: "abc" }))
      expect([header, error.status, error.message]).toEqual([header, 401, "Unauthorized"])
      expect(event.response.headers.get("www-authenticate")).toBe("Bearer")
    }
  })

  test("a wrong token answers 401 with error=invalid_token", async () => {
    for (const token of ["abd", "ab", "abcd", "ABC"]) {
      const event = eventWith(`Bearer ${token}`)
      const error = await refusal(requireBearerToken(event, { token: "abc" }))
      expect([error.status, error.message]).toEqual([401, "Unauthorized"])
      expect(event.response.headers.get("www-authenticate")).toBe('Bearer error="invalid_token"')
    }
  })

  test("a bearer header outside the grammar answers 400 with error=invalid_request", async () => {
    for (const header of [
      "Bearer",
      "Bearer ",
      "Bearer a b",
      'Bearer a"b',
      "Bearer a,b",
      "Bearer =abc",
      "Bearer\tabc",
      "Bearer abc, Bearer def",
      "Bearer ünï",
      "Bearer a;b",
    ]) {
      const event = eventWith(header)
      const error = await refusal(requireBearerToken(event, { token: "abc" }))
      expect([header, error.status, error.message]).toEqual([header, 400, "Bad Request"])
      expect(event.response.headers.get("www-authenticate")).toBe('Bearer error="invalid_request"')
    }
  })

  test("a list accepts any entry and compares every entry, also after a match", async () => {
    const spy = spyOn(equality, "timingSafeEqual")
    expect(await requireBearerToken(eventWith("Bearer two"), { token: ["one", "two", "three"] })).toBe("two")
    expect(spy).toHaveBeenCalledTimes(3)
    spy.mockClear()
    await refusal(requireBearerToken(eventWith("Bearer four"), { token: ["one", "two", "three"] }))
    expect(spy).toHaveBeenCalledTimes(3)
    for (const [left, right] of spy.mock.calls) expect([left.length, right.length]).toEqual([32, 32])
  })

  test('a token env("NAME") or a list of them is read from the app/env.ts values of the server start', async () => {
    setEnvValues({ API_TOKEN: "from-env", OLD_TOKEN: "old-one" })
    expect(await requireBearerToken(eventWith("Bearer from-env"), { token: env("API_TOKEN") })).toBe("from-env")
    expect(await requireBearerToken(eventWith("Bearer old-one"), { token: [env("API_TOKEN"), env("OLD_TOKEN")] })).toBe(
      "old-one",
    )
    await expect(requireBearerToken(eventWith("Bearer x"), { token: env("MISSING") })).rejects.toThrow(
      'requireBearerToken token[0] reads env "MISSING", which is not set',
    )
  })

  test("verify gets the token and the event; only true lets the request in", async () => {
    const event = eventWith("Bearer tok")
    const seen: unknown[] = []
    expect(
      await requireBearerToken(event, { verify: (token, given) => (seen.push([token, given === event]), true) }),
    ).toBe("tok")
    expect(seen).toEqual([["tok", true]])
    const refused = eventWith("Bearer tok")
    expect((await refusal(requireBearerToken(refused, { verify: async () => false }))).status).toBe(401)
    expect(refused.response.headers.get("www-authenticate")).toBe('Bearer error="invalid_token"')
    let calls = 0
    await refusal(requireBearerToken(eventWith("Bearer a b"), { verify: () => (calls++, true) }))
    expect(calls).toBe(0)
  })

  test("options that cannot protect anything throw a TypeError", async () => {
    const bad = (value: unknown) => requireBearerToken(eventWith("Bearer x"), value as never)
    await expect(bad({})).rejects.toThrow(
      new TypeError("requireBearerToken needs { token } or { verify }; a token list must not be empty"),
    )
    await expect(bad({ token: [] })).rejects.toThrow("a token list must not be empty")
    await expect(bad({ token: "" })).rejects.toThrow(new TypeError("requireBearerToken token must not be empty"))
    await expect(bad({ token: ["a", ""] })).rejects.toThrow("token must not be empty")
    await expect(bad({ token: "a", verify: () => true })).rejects.toThrow(
      new TypeError("requireBearerToken takes { token } or { verify }, not both"),
    )
    await expect(bad({ verify: 1 })).rejects.toThrow(new TypeError("requireBearerToken verify must be a function"))
  })
})
