import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { AppContext } from "../app/app.ts"
import { setCookieJar, useCookie } from "../app/cookie.ts"
import type { LazyRoute } from "../app/routes.ts"
import { createDocumentCookieJar } from "../app/cookie.ts"
import { createServerCookieJar } from "../runtime/cookie.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { deleteCookie, flushSignedCookies, getSignedCookie, setCookie } from "./cookie.ts"
import { APP_KEY_NOT_SET, configureAppKey } from "./crypto/app-key.ts"
import { seal } from "./crypto/seal.ts"
import { createEvent } from "./event.ts"
import { eventHandler } from "./handler.ts"

const encoder = new TextEncoder()
const secret = "a-cookie-secret-of-at-least-32-chars"
const other = "another-cookie-secret-of-32-characters"
const third = "a-third-cookie-secret-of-32-characters"
const silent = { dev: false, warn: () => {} }
const keyBytes = (fill: number) => new Uint8Array(32).map((_, i) => (fill * 31 + i * 7) & 0xff)
const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const base64url = (bytes: Uint8Array) => base64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
const savedKey = process.env.HAMUR_KEY

beforeEach(() => configureAppKey(undefined, silent))
afterEach(() => {
  configureAppKey(undefined, silent)
  setCookieJar(undefined)
  if (savedKey === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = savedKey
})

const request = (cookie?: string) =>
  createEvent(new Request("http://localhost/", cookie ? { headers: { cookie } } : {}))

/** The `name=value` pair a browser would send back for the last `set-cookie` of `event`. */
function pair(event: ReturnType<typeof request>, index = 0): string {
  return event.response.headers.getSetCookie()[index]!.split(";")[0]!
}

async function issue(name: string, value: string, signed: true | string | string[]): Promise<string> {
  const event = request()
  setCookie(event, name, value, { signed })
  await flushSignedCookies(event)
  return pair(event)
}

/** The key derivation written out on Web Crypto: PBKDF2-SHA-256 over the secret, salt `hamur-session`, 100 000 rounds, then HKDF-SHA-256 with an empty salt. */
async function table(text: string, info: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", encoder.encode(text), "PBKDF2", false, ["deriveBits"])
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode("hamur-session"), iterations: 100_000 },
    material,
    256,
  )
  const master = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"])
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: encoder.encode(info) },
    master,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    false,
    ["sign"],
  )
}

async function mac(key: CryptoKey, name: string, value: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`${name}=${value}`))))
}

const read = (cookie: string, name: string, key?: true | string | string[]) =>
  getSignedCookie(request(cookie), name, key)

describe("setCookie signed and getSignedCookie", () => {
  test("a signed value reads back, and the cookie holds <value>.<43-character MAC>", async () => {
    const cookie = await issue("sid", "ada", secret)
    expect(cookie).toMatch(/^sid=ada\.[A-Za-z0-9_-]{43}$/)
    expect(await read(cookie, "sid", secret)).toBe("ada")
    expect(await read("", "sid", secret)).toBeUndefined()
  })

  test("the MAC is HMAC-SHA-256 of <name>=<value> under the hamur-cookie HKDF key of the secret", async () => {
    const cookie = await issue("sid", "ada", secret)
    expect(cookie).toBe(`sid=ada.${await mac(await table(secret, "hamur-cookie"), "sid", "ada")}`)
  })

  test("a value with dots, spaces and non-ASCII text round-trips through the URI encoding", async () => {
    const value = "a.b c ç/ü=1;2.3"
    const event = request()
    setCookie(event, "sid", value, { signed: secret, httpOnly: true })
    await flushSignedCookies(event)
    expect(event.response.headers.getSetCookie()[0]).toContain("; Path=/; HttpOnly")
    expect(await read(pair(event), "sid", secret)).toBe(value)
    expect(
      await read(`sid=${encodeURIComponent("")}.${(await issue("sid", "", secret)).split(".")[1]}`, "sid", secret),
    ).toBe("")
  })

  test("one changed byte reads undefined, in the value and in the MAC", async () => {
    const cookie = await issue("sid", "ada", secret)
    const [, value] = cookie.split("=") as [string, string]
    const variants = new Set<string>()
    for (let i = 0; i < value.length; i++) {
      if (value[i] === ".") continue
      variants.add(value.slice(0, i) + (value[i] === "A" ? "B" : "A") + value.slice(i + 1))
    }
    variants.add(value.replace("ada", "adb"))
    expect(variants.size).toBeGreaterThan(40)
    for (const changed of variants) expect(await read(`sid=${changed}`, "sid", secret)).toBeUndefined()
  })

  test("a MAC that decodes to the right bytes in a non-canonical form, or in a wrong length, reads undefined", async () => {
    const cookie = await issue("sid", "ada", secret)
    const text = cookie.slice(cookie.lastIndexOf(".") + 1)
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    const last = alphabet.indexOf(text.at(-1)!)
    const sibling = alphabet[(last & ~3) | ((last + 1) & 3)]!
    expect(sibling).not.toBe(text.at(-1)!)
    for (const changed of [text.slice(0, -1) + sibling, text.slice(0, -1), `${text}A`, `${text}=`, ""])
      expect(await read(`sid=ada.${changed}`, "sid", secret)).toBeUndefined()
  })

  test("a value signed for cookie a does not verify as b, and the name is part of the MAC", async () => {
    const cookie = await issue("a", "ada", secret)
    expect(await read(cookie, "a", secret)).toBe("ada")
    expect(await read(cookie.replace(/^a=/, "b="), "b", secret)).toBeUndefined()
    expect(cookie).not.toBe(`a=ada.${await mac(await table(secret, "hamur-cookie"), "", "ada")}`)
    expect(
      await read(`b=ada.${await mac(await table(secret, "hamur-cookie"), "", "ada")}`, "b", secret),
    ).toBeUndefined()
  })

  test("a cookie with no MAC, a plain value and a missing cookie read undefined", async () => {
    for (const cookie of ["sid=ada", "sid=", "sid=.", "sid=ada.short", `sid=${"x".repeat(43)}`, "other=1"])
      expect(await read(cookie, "sid", secret)).toBeUndefined()
  })

  test("rotation: an old secret verifies, the first secret signs", async () => {
    const old = await issue("sid", "ada", secret)
    expect(await read(old, "sid", [other, secret])).toBe("ada")
    expect(await read(old, "sid", [other])).toBeUndefined()
    const fresh = await issue("sid", "ada", [other, secret])
    expect(fresh).not.toBe(old)
    expect(await read(fresh, "sid", other)).toBe("ada")
    expect(await read(fresh, "sid", secret)).toBeUndefined()
    expect(await read(fresh, "sid", [third, other])).toBe("ada")
  })

  test("a key made for a seal, a session, a csrf token or the raw secret does not verify a signed cookie", async () => {
    const value = "ada"
    const right = `sid=${value}.${await mac(await table(secret, "hamur-cookie"), "sid", value)}`
    expect(await read(right, "sid", secret)).toBe(value)
    for (const info of ["hamur-seal", "hamur-session", "hamur-csrf", "hamur-cookie "]) {
      expect(
        await read(`sid=${value}.${await mac(await table(secret, info), "sid", value)}`, "sid", secret),
      ).toBeUndefined()
    }
    const raw = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
      "sign",
    ])
    expect(await read(`sid=${value}.${await mac(raw, "sid", value)}`, "sid", secret)).toBeUndefined()
    const sealed = await seal({ sid: value }, { password: secret })
    expect(await read(`sid=${sealed}`, "sid", secret)).toBeUndefined()
  })

  test("the app key signs with signed: true and with no secret, verifies under every entry, and a given secret does not match it", async () => {
    configureAppKey(base64(keyBytes(1)), silent)
    const cookie = await issue("sid", "ada", true)
    expect(await read(cookie, "sid")).toBe("ada")
    expect(await read(cookie, "sid", true)).toBe("ada")
    expect(await read(cookie, "sid", secret)).toBeUndefined()
    expect(await read(await issue("sid", "ada", secret), "sid")).toBeUndefined()
    configureAppKey(`${base64(keyBytes(2))},${base64(keyBytes(1))}`, silent)
    expect(await read(cookie, "sid")).toBe("ada")
    configureAppKey(base64(keyBytes(2)), silent)
    expect(await read(cookie, "sid")).toBeUndefined()
    expect(await issue("sid", "ada", true)).toBe(
      `sid=ada.${await mac(await table(base64url(keyBytes(2)), "hamur-cookie"), "sid", "ada")}`,
    )
  })

  test("without an app key, a missing or unsigned cookie reads undefined and a signed-looking one throws; signing throws", async () => {
    const cookie = await issue("sid", "ada", secret)
    expect(await read("", "sid", true)).toBeUndefined()
    expect(await read("sid=ada", "sid")).toBeUndefined()
    await expect(read(cookie, "sid", true)).rejects.toThrow(APP_KEY_NOT_SET)
    expect(() => setCookie(request(), "sid", "v", { signed: true })).toThrow(APP_KEY_NOT_SET)
  })

  test("secrets: at least 32 characters, at most 8, strings only", async () => {
    const short = new TypeError("signed cookie needs a secret of at least 32 characters")
    for (const signed of ["short", [], [secret, "short"], [1 as never], 7 as never, false as never, ""]) {
      expect(() => setCookie(request(), "sid", "v", { signed })).toThrow(short)
      await expect(read("", "sid", signed as never)).rejects.toThrow(short)
    }
    const nine = Array.from({ length: 9 }, (_, i) => `${i}${secret}`)
    expect(() => setCookie(request(), "sid", "v", { signed: nine })).toThrow(
      new TypeError("signed cookie takes at most 8 secrets"),
    )
    expect(await read(await issue("sid", "ada", nine.slice(0, 8)), "sid", nine.slice(0, 8))).toBe("ada")
  })

  test("a signed setCookie is synchronous and returns void; the line is signed when the answer is made", async () => {
    const event = request()
    expect(setCookie(event, "plain", "1")).toBeUndefined()
    expect(setCookie(event, "sid", "v", { signed: secret })).toBeUndefined()
    expect(event.response.headers.getSetCookie()).toEqual(["plain=1; Path=/"])
    const lines = await flushSignedCookies(event)
    expect(lines).toEqual([["set-cookie", expect.stringMatching(/^sid=v\.[A-Za-z0-9_-]{43}; Path=\/$/)]])
    expect(event.response.headers.getSetCookie()).toEqual(["plain=1; Path=/", lines[0]![1]])
    expect(await read(pair(event, 1), "sid", secret)).toBe("v")
    expect(await flushSignedCookies(event)).toEqual([])
  })
})

describe("the order of writes to one cookie", () => {
  const sid = (event: ReturnType<typeof request>) =>
    event.response.headers.getSetCookie().filter((line) => line.startsWith("sid="))
  const DELETED = "sid=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/"

  test("a delete after a signed write wins", async () => {
    const event = request()
    setCookie(event, "sid", "v", { signed: secret })
    deleteCookie(event, "sid")
    await flushSignedCookies(event)
    expect(sid(event)).toEqual([DELETED])
  })

  test("a plain write after a signed write wins, and a signed write after a plain one signs", async () => {
    const event = request()
    setCookie(event, "sid", "v", { signed: secret })
    setCookie(event, "sid", "plain")
    await flushSignedCookies(event)
    expect(sid(event)).toEqual(["sid=plain; Path=/"])
    setCookie(event, "sid", "later", { signed: secret })
    await flushSignedCookies(event)
    expect(sid(event)).toHaveLength(1)
    expect(await read(`sid=${sid(event)[0]!.slice(4).split(";")[0]}`, "sid", secret)).toBe("later")
  })

  test("the last of two signed writes signs; another path or domain is another cookie", async () => {
    const event = request()
    setCookie(event, "sid", "one", { signed: secret })
    setCookie(event, "sid", "two", { signed: secret })
    setCookie(event, "sid", "other", { signed: secret, path: "/app" })
    await flushSignedCookies(event)
    const lines = sid(event)
    expect(lines).toHaveLength(2)
    expect(await read(lines[0]!.split(";")[0]!, "sid", secret)).toBe("two")
    expect(await read(lines[1]!.split(";")[0]!, "sid", secret)).toBe("other")
  })

  test("through the jar: signed set then delete deletes, and the jar reads what the response sets", async () => {
    configureAppKey(base64(keyBytes(1)), silent)
    const event = request()
    const jar = createServerCookieJar(event)
    jar.set("sid", "v", { signed: true })
    jar.set("sid", undefined)
    await jar.flush!()
    expect(jar.get("sid", { signed: true })).toBeUndefined()
    expect(sid(event)).toEqual([DELETED])
  })

  test("a failed signature adds no line and rejects the flush", async () => {
    const event = request()
    setCookie(event, "a", "1", { signed: secret })
    setCookie(event, "b", "2", { signed: secret })
    const sign = crypto.subtle.sign
    let calls = 0
    crypto.subtle.sign = (async (...args: Parameters<typeof sign>) => {
      if (++calls === 2) throw new Error("no crypto")
      return sign.apply(crypto.subtle, args)
    }) as typeof sign
    try {
      await expect(flushSignedCookies(event)).rejects.toThrow("no crypto")
    } finally {
      crypto.subtle.sign = sign
    }
    expect(event.response.headers.has("set-cookie")).toBe(false)
  })
})

describe("__Host- and __Secure- prefixes", () => {
  const host = (name: string) => new TypeError(`cookie "${name}" needs secure, path "/" and no domain`)
  const needsSecure = (name: string) => new TypeError(`cookie "${name}" needs secure`)

  test("a __Host- cookie needs secure, path / (or none) and no domain, whatever the case of the prefix", () => {
    for (const name of ["__Host-sid", "__host-sid", "__HOST-sid", "__hOsT-sid"]) {
      const event = request()
      setCookie(event, name, "1", { secure: true })
      setCookie(event, name, "1", { secure: true, path: "/" })
      expect(event.response.headers.getSetCookie()).toEqual([`${name}=1; Path=/; Secure`])
      expect(() => setCookie(event, name, "1", { secure: true, domain: "example.com" })).toThrow(host(name))
      expect(() => setCookie(event, name, "1", { secure: true, path: "/app" })).toThrow(host(name))
      expect(() => setCookie(event, name, "1", { path: "/" })).toThrow(host(name))
      expect(() => setCookie(event, name, "1")).toThrow(host(name))
      expect(() => setCookie(event, name, "1", { secure: false })).toThrow(host(name))
      expect(() => deleteCookie(event, name)).toThrow(host(name))
    }
  })

  test("a __Secure- cookie needs secure and may have a domain and a path", () => {
    for (const name of ["__Secure-x", "__secure-x", "__SECURE-x"]) {
      const event = request()
      setCookie(event, name, "1", { secure: true, domain: "example.com", path: "/app" })
      expect(event.response.headers.getSetCookie()).toEqual([`${name}=1; Domain=example.com; Path=/app; Secure`])
      expect(() => setCookie(event, name, "1")).toThrow(needsSecure(name))
      expect(() => setCookie(event, name, "1", { secure: false, domain: "example.com" })).toThrow(needsSecure(name))
    }
  })

  test("a name that only contains or resembles a prefix is an ordinary cookie", () => {
    const event = request()
    for (const name of ["x__Host-sid", "_Host-sid", "__Host_sid", "__Hostsid", "__Secure", "Secure-x", "__Hosts-x"])
      setCookie(event, name, "1")
    expect(event.response.headers.getSetCookie()).toHaveLength(7)
  })

  test("a prefixed cookie signs: the rules hold at the call, and the MAC covers the name as written", async () => {
    const event = request()
    setCookie(event, "__Host-sid", "ada", { signed: secret, secure: true })
    for (const name of ["__Host-sid", "__host-sid"]) {
      expect(() => setCookie(event, name, "ada", { signed: secret, secure: true, domain: "example.com" })).toThrow(
        host(name),
      )
      expect(() => setCookie(event, name, "ada", { signed: secret })).toThrow(host(name))
    }
    expect(() => setCookie(event, "__secure-x", "ada", { signed: secret })).toThrow(needsSecure("__secure-x"))
    await flushSignedCookies(event)
    expect(event.response.headers.getSetCookie()).toHaveLength(1)
    expect(event.response.headers.getSetCookie()[0]).toMatch(/^__Host-sid=ada\.[A-Za-z0-9_-]{43}; Path=\/; Secure$/)
    const cookie = pair(event)
    expect(await read(cookie, "__Host-sid", secret)).toBe("ada")
    expect(await read(cookie.replace("__Host-", "__host-"), "__host-sid", secret)).toBeUndefined()
  })

  test("a signed write with a throwing name queues nothing", async () => {
    const event = request()
    expect(() => setCookie(event, "bad name", "v", { signed: secret })).toThrow('Invalid cookie name "bad name"')
    expect(await flushSignedCookies(event)).toEqual([])
    expect(event.response.headers.has("set-cookie")).toBe(false)
  })
})

describe("through the app handler", () => {
  const key = base64(keyBytes(3))
  const lines: Array<[string, string]> = []
  const html = { accept: "text/html" }
  const loaderPage = (name: string, load: (event: Parameters<typeof setCookie>[0]) => unknown): LazyRoute =>
    ({
      name,
      path: `/${name}`,
      children: [],
      component: async () => ({ default: name }),
      loader: async () => ({ load: async ({ event }: { event: Parameters<typeof setCookie>[0] }) => load(event) }),
    }) as unknown as LazyRoute
  const plainPage = (name: string): LazyRoute =>
    ({ name, path: `/${name}`, children: [], component: async () => ({ default: name }) }) as LazyRoute
  /** What each render read: the verified value and the raw cookie text of every name in `?read=a,b`. */
  const rendered: Array<Record<string, { value: string | undefined; raw: string | undefined }>> = []
  const handler = (dev = false) => {
    process.env.HAMUR_KEY = key
    return createAppHandler({
      routes: [
        loaderPage("p", (event) => void setCookie(event, "sid", "ada", { signed: true })),
        plainPage("h"),
        plainPage("r"),
        plainPage("w"),
        plainPage("late"),
      ],
      adapter: {
        render: async (ctx) => {
          const app = ctx.app as AppContext
          const url = new URL(ctx.url)
          const seen: (typeof rendered)[number] = {}
          if (url.pathname === "/h")
            useCookie("hid", { app, signed: true, httpOnly: true, decode: String, encode: String }).set("secret")
          for (const name of (url.searchParams.get("read") ?? "sid").split(",")) {
            seen[name] = {
              value: useCookie(name, { app, signed: true, decode: String }).get(),
              raw: useCookie(name, { app, decode: String }).get(),
            }
          }
          rendered.push(seen)
          if (url.pathname === "/w")
            useCookie("mark", { app, signed: true, secure: true, decode: String, encode: String }).set("m1")
          if (url.pathname === "/late")
            setTimeout(() => void useCookie("sid", { app, signed: true, decode: String }).get(), 10)
          return { body: "" }
        },
      },
      rootId: "r",
      dev,
      writeLine: (level, line) => void lines.push([level, line]),
      serverRoutes: rawRoutes([
        {
          name: "set",
          path: "/api/set",
          handler: async () => ({
            default: eventHandler(
              async (event) => (setCookie(event, "__Host-api", "ok", { signed: true, secure: true }), { ok: true }),
            ),
          }),
        },
        {
          name: "get",
          path: "/api/get",
          handler: async () => ({
            default: eventHandler(async (event) => ({ value: (await getSignedCookie(event, "__Host-api")) ?? null })),
          }),
        },
        {
          name: "undo",
          path: "/api/undo",
          handler: async () => ({
            default: eventHandler(
              async (event) => (
                setCookie(event, "sid", "ada", { signed: true }),
                deleteCookie(event, "sid"),
                { ok: true }
              ),
            ),
          }),
        },
      ]),
    })
  }
  const get = (app: ReturnType<typeof handler>, path: string, cookie = "") =>
    app.fetch(new Request(`http://localhost${path}`, { headers: { ...html, ...(cookie ? { cookie } : {}) } }))
  const lineOf = (answer: Response, name: string) =>
    answer.headers.getSetCookie().find((entry) => entry.startsWith(`${name}=`))
  const pairOf = (answer: Response, name: string) => lineOf(answer, name)!.split(";")[0]!
  const verifies = async (cookie: string, name: string, expected: string) =>
    expect(await read(cookie, name, [base64url(keyBytes(3))])).toBe(expected)

  test("a loader sets a signed cookie without await, the line is signed, and the next request reads it back", async () => {
    const app = handler()
    const first = await get(app, "/p")
    expect(first.status).toBe(200)
    expect(lineOf(first, "sid")).toMatch(/^sid=ada\.[A-Za-z0-9_-]{43}; Path=\/$/)
    const cookie = pairOf(first, "sid")
    await verifies(cookie, "sid", "ada")
    rendered.length = 0
    await get(app, "/r", cookie)
    expect(rendered).toEqual([{ sid: { value: "ada", raw: cookie.slice("sid=".length) } }])
  })

  test("an unawaited signed setCookie in a handler route still sets a signed cookie, and a delete after it deletes", async () => {
    const app = handler()
    const set = await app.fetch(new Request("http://localhost/api/set"))
    expect(set.status).toBe(200)
    expect(lineOf(set, "__Host-api")).toMatch(/^__Host-api=ok\.[A-Za-z0-9_-]{43}; Path=\/; Secure$/)
    const cookie = pairOf(set, "__Host-api")
    await verifies(cookie, "__Host-api", "ok")
    expect(await (await app.fetch(new Request("http://localhost/api/get", { headers: { cookie } }))).json()).toEqual({
      value: "ok",
    })
    expect(
      await (
        await app.fetch(new Request("http://localhost/api/get", { headers: { cookie: cookie.replace("ok.", "no.") } }))
      ).json(),
    ).toEqual({ value: null })
    const undone = await app.fetch(new Request("http://localhost/api/undo"))
    expect(undone.headers.getSetCookie().filter((entry) => entry.startsWith("sid="))).toEqual([
      "sid=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/",
    ])
  })

  test("a signing failure answers the error, never an unhandled rejection, and sends no cookie", async () => {
    const app = handler()
    const sign = crypto.subtle.sign
    crypto.subtle.sign = (async () => {
      throw new Error("no crypto")
    }) as typeof sign
    const unhandled: unknown[] = []
    const record = (reason: unknown) => void unhandled.push(reason)
    process.on("unhandledRejection", record)
    try {
      const set = await app.fetch(new Request("http://localhost/api/set"))
      expect(set.status).toBe(500)
      expect(lineOf(set, "__Host-api")).toBeUndefined()
      const page = await get(app, "/p")
      expect(page.status).toBe(500)
      expect(lineOf(page, "sid")).toBeUndefined()
      await Bun.sleep(5)
    } finally {
      crypto.subtle.sign = sign
      process.off("unhandledRejection", record)
    }
    expect(unhandled).toEqual([])
  })

  test("useCookie signed reads only a verified value on the server, and its write reaches the response signed", async () => {
    const app = handler()
    const cookie = pairOf(await get(app, "/p"), "sid")
    for (const forged of [
      "sid=ada",
      `${cookie}x`,
      cookie.replace("ada", "eve"),
      "sid=eve.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    ]) {
      rendered.length = 0
      await get(app, "/r", forged)
      expect(rendered[0]!.sid!.value).toBeUndefined()
    }
    const answer = await get(app, "/w", cookie)
    const mark = lineOf(answer, "mark")!
    expect(mark).toMatch(/^mark=m1\.[A-Za-z0-9_-]{43}; Path=\/; Secure$/)
    await verifies(mark.split(";")[0]!, "mark", "m1")
  })

  test("rotation through the render: a cookie signed under an older HAMUR_KEY entry reads, and a dropped entry does not", async () => {
    const app = handler()
    const old = pairOf(await get(app, "/p"), "sid")
    process.env.HAMUR_KEY = `${base64(keyBytes(4))},${key}`
    const rotated = createAppHandler({
      routes: [plainPage("r")],
      adapter: {
        render: async (ctx) => (
          rendered.push({
            sid: {
              value: useCookie("sid", { app: ctx.app as AppContext, signed: true, decode: String }).get(),
              raw: undefined,
            },
          }),
          { body: "" }
        ),
      },
      rootId: "r",
      writeLine: () => {},
    })
    rendered.length = 0
    await get(rotated, "/r", old)
    process.env.HAMUR_KEY = base64(keyBytes(4))
    const dropped = createAppHandler({
      routes: [plainPage("r")],
      adapter: {
        render: async (ctx) => (
          rendered.push({
            sid: {
              value: useCookie("sid", { app: ctx.app as AppContext, signed: true, decode: String }).get(),
              raw: undefined,
            },
          }),
          { body: "" }
        ),
      },
      rootId: "r",
      writeLine: () => {},
    })
    await get(dropped, "/r", old)
    expect(rendered.map((entry) => entry.sid!.value)).toEqual(["ada", undefined])
  })

  test("the payload carries only the signed cookies the render read, with their verified values", async () => {
    const app = handler()
    const sid = pairOf(await get(app, "/p"), "sid")
    const cookies = `${sid}; other=1; plain=2; ${await issue("tok", "t", [base64url(keyBytes(3))])}`
    const read1 = await (await get(app, "/r?read=sid", cookies)).text()
    expect(read1).toMatch(/"signedCookies":\{"sid":"ada"\}/)
    expect(read1).not.toContain('"tok"')
    expect(read1).not.toContain("plain")
    const none = await get(app, "/r?read=nothing", cookies)
    expect(await none.text()).not.toContain("signedCookies")
  })

  test("a signed cookie this request set httpOnly is read on the server but is not in the payload", async () => {
    const app = handler()
    rendered.length = 0
    const answer = await get(app, "/h?read=hid")
    expect(lineOf(answer, "hid")).toMatch(/^hid=secret\.[A-Za-z0-9_-]{43}; Path=\/; HttpOnly$/)
    expect(rendered[0]!.hid!.value).toBe("secret")
    const text = await answer.text()
    expect(text).not.toContain("signedCookies")
    expect(text).not.toContain("secret")
  })

  test("the error page flushes a signed write and sends the signed cookies it read", async () => {
    process.env.HAMUR_KEY = key
    const reads: Array<string | undefined> = []
    const app = createAppHandler({
      routes: [
        {
          name: "boom",
          path: "/boom",
          children: [],
          component: async () => ({ default: "b" }),
          loader: async () => ({
            load: async () => {
              throw new Error("boom")
            },
          }),
        } as unknown as LazyRoute,
      ],
      adapter: {
        render: async (ctx) => {
          const cookies = ctx.app as AppContext
          reads.push(useCookie("sid", { app: cookies, signed: true, decode: String }).get())
          useCookie("err", { app: cookies, signed: true, decode: String, encode: String }).set("seen")
          return { body: "<p>error</p>" }
        },
      },
      rootId: "r",
      writeLine: () => {},
      errorPage: "E",
    })
    const cookie = await issue("sid", "ada", [base64url(keyBytes(3))])
    const answer = await get(app, "/boom", cookie)
    expect(answer.status).toBe(500)
    expect(reads).toEqual(["ada"])
    expect(lineOf(answer, "err")).toMatch(/^err=seen\.[A-Za-z0-9_-]{43}; Path=\/$/)
    await verifies(pairOf(answer, "err"), "err", "seen")
    expect(await answer.text()).toMatch(/"signedCookies":\{"sid":"ada"\}/)
  })

  test("a signed read after the payload was made is not in it, and a dev handler warns once per name", async () => {
    lines.length = 0
    const app = handler(true)
    const sid = pairOf(await get(app, "/p"), "sid")
    lines.length = 0
    const answer = await get(app, "/late?read=nothing", sid)
    expect(await answer.text()).not.toContain("signedCookies")
    await Bun.sleep(40)
    expect(lines.filter(([level]) => level === "warn")).toHaveLength(1)
    expect(lines.find(([level]) => level === "warn")![1]).toContain(
      'useCookie("sid", { signed: true }) was read after the response started streaming on /late',
    )
  })

  test("a dev handler prints no warning for a signed cookie, a signed-looking third-party cookie or a __Host- write", async () => {
    lines.length = 0
    const app = handler(true)
    await app.fetch(new Request("http://localhost/api/set"))
    const cookie = pairOf(await get(app, "/p"), "sid")
    await get(app, "/r", `${cookie}; jwt=a.b.${"x".repeat(43)}`)
    await get(app, "/r")
    expect(lines.filter(([level]) => level !== "info" && level !== "debug")).toEqual([])
  })

  test("a signed write in the render without an app key throws there and answers 500 with no cookie", async () => {
    delete process.env.HAMUR_KEY
    const app = createAppHandler({
      routes: [plainPage("r")],
      adapter: {
        render: async (ctx) => (
          useCookie("mark", { app: ctx.app as AppContext, signed: true, secure: true }).set("m"),
          { body: "" }
        ),
      },
      rootId: "r",
      writeLine: () => {},
      errorPage: "E",
    })
    const answer = await get(app, "/r")
    expect(answer.status).toBe(500)
    expect(lineOf(answer, "mark")).toBeUndefined()
  })

  test("a dev handler with no HAMUR_KEY does not warn or verify for a request that only carries cookies", async () => {
    delete process.env.HAMUR_KEY
    lines.length = 0
    const app = createAppHandler({
      routes: [plainPage("r")],
      adapter: {
        render: async (ctx) => (
          useCookie("sid", { app: ctx.app as AppContext, signed: true, decode: String }).get(),
          { body: "" }
        ),
      },
      rootId: "r",
      dev: true,
      writeLine: (level, line) => void lines.push([level, line]),
    })
    const answer = await get(app, "/r", `sid=ada.${"x".repeat(43)}`)
    expect(answer.status).toBe(200)
    expect(lines.filter(([level]) => level !== "info" && level !== "debug")).toEqual([])
  })
})

describe("useCookie signed on the client", () => {
  const doc = (cookie: string) => {
    const writes: string[] = []
    return {
      writes,
      document: {
        get cookie() {
          return cookie
        },
        set cookie(value: string) {
          writes.push(value)
        },
      },
    }
  }

  test("reads the value the server verified and never the document.cookie text", () => {
    const { document } = doc("sid=ada.forged; plain=1")
    setCookieJar(createDocumentCookieJar(document, undefined, { sid: "ada" }))
    expect(useCookie("sid", { signed: true, decode: String }).get()).toBe("ada")
    expect(useCookie("sid", { decode: String }).get()).toBe("ada.forged")
    expect(useCookie("plain", { signed: true, decode: String }).get()).toBeUndefined()
    setCookieJar(createDocumentCookieJar(document))
    expect(useCookie("sid", { signed: true, decode: String }).get()).toBeUndefined()
  })

  test("a write throws signed cookies are written on the server only, and touches nothing", () => {
    const { document, writes } = doc("")
    setCookieJar(createDocumentCookieJar(document, undefined, { sid: "ada" }))
    const ref = useCookie("sid", { signed: true })
    expect(() => ref.set("x")).toThrow(new TypeError("signed cookies are written on the server only"))
    expect(() => ref.set(undefined)).toThrow(new TypeError("signed cookies are written on the server only"))
    expect(writes).toEqual([])
  })

  test("a change of document.cookie tells a signed subscriber the verified value, not the cookie text", () => {
    const state = { cookie: "sid=ada.forged" }
    const jar = createDocumentCookieJar(state, undefined, { sid: "ada" })
    setCookieJar(jar)
    const seen: Array<string | undefined> = []
    useCookie("sid", { signed: true, decode: String }).subscribe((value) => seen.push(value))
    state.cookie = "sid=ada.changed"
    jar.refresh!("sid")
    expect(seen).toEqual(["ada"])
  })
})
