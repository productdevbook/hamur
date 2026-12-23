import { afterEach, beforeEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { rawRoutes } from "../../../../../tests/utils/route.ts"
import { createAppHandler } from "../../runtime/handler.ts"
import { loadPrerenderServer } from "../../shared/prerender.ts"
import { csrf, CSRF_COOKIE, verifyCsrfToken } from "../csrf.ts"
import { createEvent } from "../event.ts"
import { openBytes, seal as sealSession, unseal as unsealSession, useSession } from "../session.ts"
import { HAMUR_W2008 } from "../../shared/diagnostics/server/HAMUR_W2008.ts"
import { APP_KEY_NOT_SET, configureAppKey, parseAppKey } from "./app-key.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { seal, sealFor, unseal, unsealFor } from "./seal.ts"

const password = "a-seal-password-of-at-least-32-chars"
const other = "another-seal-password-of-32-characters"
const encoder = new TextEncoder()

const keyBytes = (fill: number) => new Uint8Array(32).map((_, i) => (fill * 31 + i * 7) & 0xff)
const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const base64url = (bytes: Uint8Array) => base64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
const NEW = keyBytes(1)
const OLD = keyBytes(2)

const silent = { dev: false, warn: () => {} }
const savedKey = process.env.HAMUR_KEY

beforeEach(() => configureAppKey(undefined, silent))
afterEach(() => {
  setSystemTime()
  configureAppKey(undefined, silent)
  if (savedKey === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = savedKey
})

/** Each base64url character replaced by another, one position at a time. */
function* oneCharacterChanges(sealed: string): Generator<string> {
  for (let i = 0; i < sealed.length; i++) {
    if (sealed[i] === ".") continue
    const replacement = sealed[i] === "A" ? "B" : "A"
    yield sealed.slice(0, i) + replacement + sealed.slice(i + 1)
  }
}

describe("seal and unseal", () => {
  test("a Date, a Map, a Set and a BigInt round-trip", async () => {
    const value = {
      at: new Date("2026-11-04T10:00:00Z"),
      roles: new Map([["admin", new Set(["a", "b"])]]),
      big: 2n ** 70n,
    }
    const sealed = await seal(value, { password })
    expect(sealed).toMatch(/^2\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/)
    const opened = await unseal<typeof value>(sealed, { password })
    expect(opened?.at).toBeInstanceOf(Date)
    expect(opened?.at.getTime()).toBe(value.at.getTime())
    expect(opened?.roles).toBeInstanceOf(Map)
    expect(opened?.roles.get("admin")).toEqual(new Set(["a", "b"]))
    expect(opened?.big).toBe(2n ** 70n)
  })

  test("a seal opened again derives no key, and one that did not open or has another secret derives its own", async () => {
    const sealed = await seal("v", { password })
    const [version, salt, iv, box] = sealed.split(".") as [string, string, string, string]
    const broken = [version, salt, iv, (box[0] === "A" ? "B" : "A") + box.slice(1)].join(".")
    const derive = spyOn(crypto.subtle, "deriveKey")
    try {
      const opened = async (text: string, key: string | string[]) => {
        const before = derive.mock.calls.length
        return [await unseal<string>(text, { password: key }), derive.mock.calls.length - before]
      }
      expect(await opened(broken, password)).toEqual([undefined, 1])
      expect(await opened(broken, password)).toEqual([undefined, 1])
      expect(await opened(sealed, password)).toEqual(["v", 1])
      expect(await opened(sealed, password)).toEqual(["v", 0])
      expect(await opened(broken, password)).toEqual([undefined, 0])
      expect(await opened(sealed, other)).toEqual([undefined, 1])
      expect(await opened(sealed, [other, password])).toEqual(["v", 1])
    } finally {
      derive.mockRestore()
    }
  })

  test("a part whose last character has unused bits set does not open, though it decodes to the same bytes", async () => {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    const next = (text: string) => text.slice(0, -1) + alphabet[alphabet.indexOf(text.at(-1)!) + 1]
    for (const value of ["", "a", "ab", "abc"]) {
      const parts = (await seal(value, { password })).split(".")
      expect(await unseal<string>(parts.join("."), { password })).toBe(value)
      for (const at of [1, 2, 3]) {
        const changed = parts.map((part, index) => (index === at ? next(part) : part)).join(".")
        expect(await unseal(changed, { password })).toBeUndefined()
      }
    }
  })

  test("a shared reference inside the value stays shared", async () => {
    const shared = { n: 1 }
    const opened = await unseal<{ a: object; b: object }>(await seal({ a: shared, b: shared }, { password }), {
      password,
    })
    expect(opened?.a).toBe(opened!.b)
  })

  test("past ttl unseal gives undefined", async () => {
    const start = new Date("2026-11-04T00:00:00Z")
    setSystemTime(start)
    const sealed = await seal("v", { password, ttl: 60 })
    setSystemTime(new Date(start.getTime() + 59_999))
    expect(await unseal(sealed, { password })).toBe("v")
    setSystemTime(new Date(start.getTime() + 60_000))
    expect(await unseal(sealed, { password })).toBeUndefined()
    setSystemTime(new Date(start.getTime() + 365 * 86_400_000))
    expect(await unseal(await seal("forever", { password }), { password })).toBe("forever")
  })

  test("a list seals with its first entry and opens with every entry", async () => {
    const old = await seal("v", { password: [other] })
    expect(await unseal(old, { password: [password, other] })).toBe("v")
    const current = await seal("w", { password: [password, other] })
    expect(await unseal(current, { password: [password] })).toBe("w")
    expect(await unseal(current, { password: [other] })).toBeUndefined()
  })

  test("a wrong password gives undefined", async () => {
    expect(await unseal(await seal("v", { password }), { password: other })).toBeUndefined()
  })

  test("one changed character in any part gives undefined", async () => {
    const sealed = await seal({ user: "ada" }, { password })
    let tried = 0
    for (const changed of oneCharacterChanges(sealed)) {
      tried++
      expect(await unseal(changed, { password })).toBeUndefined()
    }
    expect(tried).toBe(sealed.length - 3)
    const [, salt, iv, body] = sealed.split(".") as [string, string, string, string]
    expect(await unseal(["1", salt, iv, body].join("."), { password })).toBeUndefined()
    expect(await unseal(["2", salt, iv, body, ""].join("."), { password })).toBeUndefined()
    expect(await unseal(["2", salt, iv, body.slice(0, -1)].join("."), { password })).toBeUndefined()
  })

  test("a base64url part with other unused bits gives undefined", async () => {
    const sealed = await seal("v", { password })
    const [, salt, iv, body] = sealed.split(".") as [string, string, string, string]
    const last = salt.at(-1)!
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    const index = alphabet.indexOf(last)
    const sameBytes = alphabet[(index & ~0b1111) | ((index + 1) & 0b1111)]!
    expect(atob((salt.slice(0, -1) + sameBytes).replace(/-/g, "+").replace(/_/g, "/"))).toBe(
      atob(salt.replace(/-/g, "+").replace(/_/g, "/")),
    )
    expect(await unseal(["2", salt.slice(0, -1) + sameBytes, iv, body].join("."), { password })).toBeUndefined()
  })

  test("another purpose gives undefined; the default purpose is hamur-seal", async () => {
    const sealed = await seal("v", { password, purpose: "invite" })
    expect(await unseal(sealed, { password, purpose: "invite" })).toBe("v")
    expect(await unseal(sealed, { password, purpose: "reset" })).toBeUndefined()
    expect(await unseal(sealed, { password })).toBeUndefined()
    expect(await unseal(await seal("d", { password }), { password, purpose: "hamur-seal" })).toBe("d")
  })

  test("a hamur- purpose is reserved for Hamur's modules", async () => {
    await expect(seal("v", { password, purpose: "hamur-oauth" })).rejects.toThrow(
      'HAMUR_E2267 seal purpose "hamur-oauth" is reserved for Hamur',
    )
    await expect(seal("v", { password, purpose: "HAMUR-Session" })).rejects.toThrow(
      'HAMUR_E2267 seal purpose "HAMUR-Session" is reserved for Hamur',
    )
    await expect(unseal("x", { password, purpose: "hamur-oauth" })).rejects.toThrow(
      'HAMUR_E2267 seal purpose "hamur-oauth" is reserved for Hamur',
    )
  })

  test("sealFor and unsealFor take only reserved purposes, the ones seal refuses", async () => {
    for (const purpose of ["app-x", "hamur-seal", "hamur", "HAMUR-oauth", "Hamur-x"]) {
      await expect(sealFor("v", { password, purpose: purpose as never })).rejects.toThrow(
        `HAMUR_E2269 sealFor purpose "${purpose}" is not reserved for Hamur; app values use seal`,
      )
      await expect(unsealFor("x", { password, purpose: purpose as never })).rejects.toThrow(
        `HAMUR_E2269 unsealFor purpose "${purpose}" is not reserved for Hamur; app values use seal`,
      )
    }
    for (const purpose of [undefined, 1, null]) {
      await expect(sealFor("v", { password, purpose: purpose as never })).rejects.toThrow(
        'HAMUR_E2268 sealFor needs a purpose, a string starting with "hamur-"',
      )
      await expect(unsealFor("x", { password, purpose: purpose as never })).rejects.toThrow(
        'HAMUR_E2268 unsealFor needs a purpose, a string starting with "hamur-"',
      )
    }
    await expect(sealFor("v", { password } as never)).rejects.toThrow(
      'HAMUR_E2268 sealFor needs a purpose, a string starting with "hamur-"',
    )
    await expect(sealFor("v", { password, purpose: "hamur- x" as never })).rejects.toThrow(
      "HAMUR_E2266 seal purpose must be 1 to 128 visible ASCII characters",
    )
  })

  test("a value sealFor sealed under hamur-oauth opens with unsealFor and never with unseal", async () => {
    const sealed = await sealFor("state", { password, purpose: "hamur-oauth" })
    expect(await unsealFor(sealed, { password, purpose: "hamur-oauth" })).toBe("state")
    expect(await unsealFor(sealed, { password, purpose: "hamur-webauthn" })).toBeUndefined()
    expect(await unseal(sealed, { password })).toBeUndefined()
    await expect(unseal(sealed, { password, purpose: "hamur-oauth" })).rejects.toThrow(
      'HAMUR_E2267 seal purpose "hamur-oauth" is reserved for Hamur',
    )
  })

  test("a session cookie never opens with unseal, and a sealed value never opens as a session", async () => {
    const cookie = await sealSession({ id: "i", data: { user: "ada" }, createdAt: Date.now() }, password, "hamur-seal")
    expect(await unseal(cookie, { password })).toBeUndefined()
    expect(await unseal(`2${cookie.slice(1)}`, { password })).toBeUndefined()
    const sealed = await seal({ id: "i" }, { password })
    expect(await unsealSession(sealed, password, "hamur-seal")).toBeUndefined()
    expect(await unsealSession(`1${sealed.slice(1)}`, password, "hamur-seal")).toBeUndefined()
  })

  test("bad options throw with their messages", async () => {
    await expect(seal("v", { password: "short" })).rejects.toThrow(
      "HAMUR_E2271 seal needs a password of at least 32 characters",
    )
    await expect(seal("v", { password: [] })).rejects.toThrow(
      "HAMUR_E2271 seal needs a password of at least 32 characters",
    )
    await expect(seal("v", { password: Array(9).fill(password) })).rejects.toThrow(
      "HAMUR_E2273 seal takes at most 8 passwords",
    )
    for (const ttl of [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER, "60" as never]) {
      await expect(seal("v", { password, ttl })).rejects.toThrow(
        "HAMUR_E2270 seal ttl must be a positive integer of seconds",
      )
    }
    for (const purpose of ["", "a b", "é", "x".repeat(129), 1 as never]) {
      await expect(seal("v", { password, purpose })).rejects.toThrow(
        "HAMUR_E2266 seal purpose must be 1 to 128 visible ASCII characters",
      )
    }
    await expect(seal({ user: { save() {} } }, { password })).rejects.toThrow(
      new DiagnosticError("HAMUR_E2481", "Cannot serialize a function at value.user.save"),
    )
  })

  test("two seals of one value differ in salt, iv and ciphertext", async () => {
    const [a, b] = [await seal("v", { password }), await seal("v", { password })]
    const [left, right] = [a.split("."), b.split(".")]
    for (const part of [1, 2, 3]) expect(left[part]).not.toBe(right[part])
  })

  test("seal throws when the sealed form would be over unseal's 1 MiB", async () => {
    await expect(seal("x".repeat(800_000), { password })).rejects.toThrow(
      "HAMUR_E2274 seal value is too large: sealed it would be over 1 MiB, which unseal refuses",
    )
    const largest = "x".repeat(780_000)
    expect(await unseal(await seal(largest, { password }), { password })).toBe(largest)
  })

  test("unseal gives undefined for any input it cannot open, and for a bad password list", async () => {
    const sealed = await seal("v", { password })
    for (const input of [
      "",
      "2...",
      "2.a.b.c",
      sealed.replace(/\./g, "!"),
      `${sealed}.`,
      42 as never,
      null as never,
      `2.${"A".repeat(1024 * 1024)}`,
    ]) {
      expect(await unseal(input, { password })).toBeUndefined()
    }
    expect(await unseal(sealed, { password: "short" })).toBeUndefined()
    expect(await unseal(sealed, { password: Array(9).fill(password) })).toBeUndefined()
  })
})

describe("the app key HAMUR_KEY", () => {
  test("HAMUR_KEY=new,old seals with new and opens values sealed with old", async () => {
    configureAppKey(base64url(OLD), silent)
    const old = await seal("v")
    configureAppKey(`${base64(NEW)},${base64url(OLD)}`, silent)
    expect(await unseal(old)).toBe("v")
    const current = await seal("w")
    configureAppKey(base64url(OLD), silent)
    expect(await unseal(current)).toBeUndefined()
    configureAppKey(base64(NEW), silent)
    expect(await unseal(current)).toBe("w")
  })

  test("a key is the base64url text of its 32 bytes, whichever encoding HAMUR_KEY used", async () => {
    expect(parseAppKey(`${base64(NEW)}, ${base64url(OLD)}`)).toEqual([base64url(NEW), base64url(OLD)])
    configureAppKey(base64(NEW), silent)
    expect(await unseal(await seal("v"), { password: base64url(NEW) })).toBe("v")
  })

  test("the start errors", () => {
    for (const value of [
      "",
      "abc",
      base64(new Uint8Array(31)),
      base64(new Uint8Array(33)),
      `${base64(NEW)},`,
      `${base64(NEW)};x`,
    ]) {
      expect(() => parseAppKey(value)).toThrow("HAMUR_E2242 HAMUR_KEY must be 32 bytes of base64")
    }
    expect(() => parseAppKey(Array(9).fill(base64(NEW)).join(","))).toThrow(
      "HAMUR_E2243 HAMUR_KEY holds at most 8 keys",
    )
    expect(parseAppKey(Array(8).fill(base64(NEW)).join(","))).toHaveLength(8)
  })

  test("the message of a bad HAMUR_KEY names the variable and never holds the value", () => {
    const value = "this-value-is-not-a-key-but-must-stay-out"
    let message = ""
    try {
      parseAppKey(value)
    } catch (error) {
      message = (error as Error).message
    }
    expect(message).toStartWith("HAMUR_E2242 HAMUR_KEY must be 32 bytes of base64")
    expect(message).not.toContain(value)
  })

  test("a server does not start with a bad HAMUR_KEY", () => {
    process.env.HAMUR_KEY = "not-a-key"
    expect(() =>
      createAppHandler({ routes: [], adapter: { render: async () => ({ body: "" }) } as never, rootId: "r" }),
    ).toThrow("HAMUR_E2242 HAMUR_KEY must be 32 bytes of base64")
    process.env.HAMUR_KEY = Array(9).fill(base64(NEW)).join(",")
    expect(() =>
      createAppHandler({ routes: [], adapter: { render: async () => ({ body: "" }) } as never, rootId: "r" }),
    ).toThrow("HAMUR_E2243 HAMUR_KEY holds at most 8 keys")
  })

  test("a built server without HAMUR_KEY throws at the first use, with no key of its own", async () => {
    delete process.env.HAMUR_KEY
    configureAppKey(base64(NEW), silent)
    createAppHandler({ routes: [], adapter: { render: async () => ({ body: "" }) } as never, rootId: "r" })
    await expect(seal("v")).rejects.toThrow(`HAMUR_E2244 ${APP_KEY_NOT_SET}`)
    await expect(unseal("v")).rejects.toThrow(`HAMUR_E2244 ${APP_KEY_NOT_SET}`)
    const event = createEvent(new Request("http://localhost/"))
    expect(() => useSession(event)).toThrow(`HAMUR_E2244 ${APP_KEY_NOT_SET}`)
    await expect(csrf(event)).rejects.toThrow(`HAMUR_E2244 ${APP_KEY_NOT_SET}`)
    expect(APP_KEY_NOT_SET).toBe("HAMUR_KEY is not set; run hamur create-key --env, or set it in the deployment")
    expect(await seal("v", { password })).toStartWith("2.")
  })

  test("the bun server reads HAMUR_KEY at start", async () => {
    process.env.HAMUR_KEY = base64(NEW)
    createAppHandler({ routes: [], adapter: { render: async () => ({ body: "" }) } as never, rootId: "r" })
    expect(await unseal(await seal("v"), { password: base64url(NEW) })).toBe("v")
  })

  test("cloudflare reads HAMUR_KEY from the first request's env", async () => {
    delete process.env.HAMUR_KEY
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) } as never,
      rootId: "r",
      runtime: { name: "cloudflare" },
      lifetime: "request",
      startup: "request",
      serverRoutes: rawRoutes([{ name: "s", path: "/s", handler: async () => ({ default: () => seal("v") }) }]),
    })
    const response = await handler.fetch(new Request("http://localhost/s"), {
      env: { HAMUR_KEY: base64url(OLD) },
      waitUntil: () => {},
    })
    expect(response.status).toBe(200)
    expect(await unseal(await response.text(), { password: base64url(OLD) })).toBe("v")
  })

  test("a production prerender that seals without HAMUR_KEY fails", async () => {
    delete process.env.HAMUR_KEY
    const lines: string[] = []
    const handler = await loadPrerenderServer(async () =>
      createAppHandler({
        routes: [],
        adapter: { render: async () => ({ body: "" }) } as never,
        rootId: "r",
        writeLine: (_level, line) => lines.push(line),
        serverRoutes: rawRoutes([{ name: "s", path: "/s", handler: async () => ({ default: () => seal("v") }) }]),
      }),
    )
    const response = await handler.fetch(new Request("http://localhost/s", { headers: { accept: "application/json" } }))
    expect(response.status).toBe(500)
    expect(lines.join("\n")).toContain(APP_KEY_NOT_SET)
  })

  test("hamur dev without HAMUR_KEY uses one key for the process and warns once", async () => {
    const script = [
      `import { createAppHandler } from ${JSON.stringify(import.meta.resolve("../../runtime/handler.ts"))};`,
      `import { seal, unseal } from ${JSON.stringify(import.meta.resolve("./seal.ts"))};`,
      `const lines = [];`,
      `const dev = () => createAppHandler({ routes: [], adapter: { render: async () => ({ body: "" }) }, rootId: "r", dev: true, writeLine: (level, line) => lines.push(level + " " + line) });`,
      `dev();`,
      `const sealed = await seal("v");`,
      `const first = await unseal(sealed);`,
      `dev();`,
      `console.log(JSON.stringify({ first, second: await unseal(sealed), lines }));`,
    ].join("\n")
    const env: Record<string, string | undefined> = { ...process.env }
    delete env.HAMUR_KEY
    const run = Bun.spawnSync([process.execPath, "--eval", script], { env, stdout: "pipe", stderr: "pipe" })
    expect(run.stderr.toString()).toBe("")
    const out = JSON.parse(run.stdout.toString()) as { first: string; second: string; lines: string[] }
    expect([out.first, out.second]).toEqual(["v", "v"])
    const warnings = out.lines.filter((line) => line.includes(HAMUR_W2008.message))
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toStartWith("warn ")
    expect(HAMUR_W2008.message).toBe(
      "HAMUR_KEY is not set; using a key for this process: sealed values do not survive a restart",
    )
  })
})

describe("the app key as the default of useSession and csrf", () => {
  test("useSession without a password seals with the app key under the session format", async () => {
    configureAppKey(`${base64(NEW)},${base64(OLD)}`, silent)
    const first = createEvent(new Request("http://localhost/"))
    await (await useSession(first)).update({ user: "ada" })
    const cookie = first.response.headers.getSetCookie()[0]!.split(";")[0]!.slice("__Host-hamur-session=".length)
    expect(cookie).toStartWith("1.")
    expect(await unsealSession(cookie, base64url(NEW), "__Host-hamur-session")).toMatchObject({ data: { user: "ada" } })
    expect(await unseal(cookie)).toBeUndefined()
    configureAppKey(base64(OLD), silent)
    expect(
      (
        await useSession(
          createEvent(new Request("http://localhost/", { headers: { cookie: `__Host-hamur-session=${cookie}` } })),
        )
      ).data,
    ).toEqual({})
  })

  test("csrf without a secret signs with the HKDF hamur-csrf key and verifies under every app key", async () => {
    configureAppKey(base64(OLD), silent)
    const issued = createEvent(new Request("http://localhost/form"))
    const token = await csrf(issued)
    expect(await verifyCsrfToken(base64url(OLD), token)).toBe(false)
    configureAppKey(`${base64(NEW)},${base64(OLD)}`, silent)
    const post = (secret?: string) =>
      csrf(
        createEvent(
          new Request("http://localhost/form", {
            method: "POST",
            headers: { cookie: `${CSRF_COOKIE}=${token}`, "x-csrf-token": token },
          }),
        ),
        secret === undefined ? {} : { secret },
      )
    expect(await post()).toBe(token)
    await expect(post(base64url(OLD))).rejects.toMatchObject({ status: 403 })
    configureAppKey(base64(NEW), silent)
    await expect(post()).rejects.toMatchObject({ status: 403 })
  })
})

describe("recorded under a fixed key", () => {
  const SEALED =
    "2.4ggOcWfHLWhPxLfepIkD8Q.-1RWQXAV5KIIy9On.JFvtlpqXLkXrvbuyOPWzmOX3el_dxMlSYeKgaJ5nSgys1Oh5jjMDFme2NvF-NhsmWvWAOKtQMFvim4epha-ytj3_LEmf2_4tJZ-RjK8s0ZWB"
  const WITH_TTL = "2.8I11dkuF4Yja5EdIUx2LUQ.tXYUMBc9bKQIKb_4.wI9spTo3J8a6nOM7L99SGGH5f-s7wq-w8E1rMQ9RXq-YXuc7HnKx9A"
  const CSRF_TOKEN = "AAABm3baqABVr6c8Y1lV2UzjN3260stiAAAAAAUmXADWyi5WgHa3_cqMp8hdg5HIFN0pQE8ekZQMOb4YKaMUWA"
  const ISSUED = new Date("2026-01-01T00:00:00Z").getTime()
  const bytesOf = (text: string) =>
    Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0))

  /** The table's derivation written out on Web Crypto: PBKDF2-SHA-256 over the key's base64url text, salt `hamur-session`, 100 000 rounds, then HKDF-SHA-256. */
  async function tableKey(
    salt: Uint8Array<ArrayBuffer>,
    info: string,
    algorithm: AesKeyGenParams | HmacImportParams,
    usages: KeyUsage[],
  ): Promise<CryptoKey> {
    const material = await crypto.subtle.importKey("raw", encoder.encode(base64url(NEW)), "PBKDF2", false, [
      "deriveBits",
    ])
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode("hamur-session"), iterations: 100_000 },
      material,
      256,
    )
    const master = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"])
    return crypto.subtle.deriveKey(
      { name: "HKDF", hash: "SHA-256", salt, info: encoder.encode(info) },
      master,
      algorithm,
      false,
      usages,
    )
  }

  test("a 2. seal opens, and decrypts by the table to [expiresAt,<serialized value>]", async () => {
    configureAppKey(base64(NEW), silent)
    const opened = await unseal<{ at: Date; roles: Map<string, bigint> }>(SEALED)
    expect(opened?.at.getTime()).toBe(new Date("2026-11-04T10:00:00Z").getTime())
    expect(opened?.roles).toEqual(new Map([["admin", 1n]]))
    const [, salt, iv, body] = SEALED.split(".") as [string, string, string, string]
    const key = await tableKey(bytesOf(salt), "hamur-seal", { name: "AES-GCM", length: 256 }, ["decrypt"])
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytesOf(iv), additionalData: encoder.encode("hamur-seal") },
      key,
      bytesOf(body),
    )
    expect(new TextDecoder().decode(plain)).toBe('[0,{"at":["$D",1793786400000],"roles":["$M","admin",["$B","1"]]}]')
  })

  test("a 2. seal with a purpose and ttl opens until its expiresAt", async () => {
    configureAppKey(base64(NEW), silent)
    setSystemTime(new Date(ISSUED + 3_599_999))
    expect(await unseal(WITH_TTL, { purpose: "invite" })).toBe("invite")
    expect(await unseal(WITH_TTL)).toBeUndefined()
    setSystemTime(new Date(ISSUED + 3_600_000))
    expect(await unseal(WITH_TTL, { purpose: "invite" })).toBeUndefined()
  })

  test("an app-key csrf token verifies, and its MAC is HMAC-SHA-256 under HKDF(salt empty, info hamur-csrf)", async () => {
    configureAppKey(base64(NEW), silent)
    setSystemTime(new Date(ISSUED + 1000))
    const post = createEvent(
      new Request("https://localhost/form", {
        method: "POST",
        headers: { cookie: `__Host-hamur-csrf=${CSRF_TOKEN}`, "x-csrf-token": CSRF_TOKEN },
      }),
    )
    expect(await csrf(post)).toBe(CSRF_TOKEN)
    const bytes = bytesOf(CSRF_TOKEN)
    const key = await tableKey(new Uint8Array(0), "hamur-csrf", { name: "HMAC", hash: "SHA-256", length: 256 }, [
      "verify",
    ])
    expect(await crypto.subtle.verify("HMAC", key, bytes.subarray(32), bytes.subarray(0, 32))).toBe(true)
  })
})

describe("values sealed by the legacy format", () => {
  const legacy = "legacy-password-of-at-least-32-characters"

  test("a session cookie sealed by the earlier code still opens", async () => {
    const cookie =
      "1.Tn26RfrdxrNHtYM0umAqpg.N2TONV-tSrIUDUfs.K4hP_6A4o8DV5Uli3jh6Ni3J-tUSOkEPsRe-GYxjm2fzu9whc-6z4MIE30SdOq0XuDrhRkNcBB7pACv-tC7ibKFxylgATxz9ShTrh4LM5Se2QQ"
    expect(await unsealSession(cookie, legacy, "hamur-session")).toEqual({
      id: "legacy-id",
      data: { user: "ada" },
      createdAt: 1767225600000,
    })
    const session = await useSession(
      createEvent(new Request("http://localhost/", { headers: { cookie: `hamur-session=${cookie}` } })),
      { password: legacy, name: "hamur-session" },
    )
    expect(session.id).toBe("legacy-id")
  })

  test("a value the encrypt storage driver sealed by the earlier code still opens", async () => {
    const sealed = Uint8Array.from(
      atob("Av6s/25cL7HdraONMVyMEBauEakpUcmnz000Opj3jnToXIA/WPljO3h3r0rhRnGY1iAi"),
      (char) => char.charCodeAt(0),
    )
    const plain = await openBytes(sealed, [legacy], encoder.encode("hamur-storage"), encoder.encode("m\0k"))
    expect(new TextDecoder().decode(plain)).toBe("legacy")
  })
})
