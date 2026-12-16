import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { readdir, readFile, writeFile } from "node:fs/promises"
import { scryptSync } from "node:crypto"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { findWorkerd, serveWorkerd } from "../../../../tests/utils/workerd.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { createDefaults } from "../config/defaults.ts"
import { createConsoleSink, createLogger } from "../log/index.ts"
import { validateConfig } from "../config/validate.ts"
import { passwordEntry } from "../presets/index.ts"
import { decodePhcB64, encodePhcB64 } from "./crypto/phc.ts"
import { sha256Sync } from "./crypto/sha256.ts"
import { setServerLogger } from "./event.ts"
import * as server from "./index.ts"
import bunBackend from "./password/bun.ts"
import {
  configurePasswordHash,
  hashPassword,
  needsRehash,
  verifyPassword,
  type PasswordBackend,
  type PasswordHashConfig,
} from "./password/index.ts"
import jsBackend, { pbkdf2Sha256 } from "./password/pbkdf2.ts"
import { scrypt } from "./password/scrypt.ts"
import subtleBackend, { pbkdf2Subtle } from "./password/subtle.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const encoder = new TextEncoder()
const bytes = (text: string) => encoder.encode(text)
const hex = (data: Uint8Array) => Array.from(data, (byte) => byte.toString(16).padStart(2, "0")).join("")
const DEFAULT: PasswordHashConfig = { algorithm: "pbkdf2-sha256", iterations: 600_000 }
const PASSWORD = "correct horse battery staple"

/** Made by node's own `crypto.pbkdf2Sync` (OpenSSL) on 2026-11-04 with a random salt. */
const NODE_HASH = "$pbkdf2-sha256$i=600000$k1wzZws9jod7diIiyd78rg$2TsXrLlAOia/7FJ4KAYskVqflkuC7N9TXerSM1Xd7x8"
/** nuxt-auth-utils 0.6.0 (`@adonisjs/hash` scrypt: N 16384, r 8, p 1, 16-byte salt, 64-byte key), written by node's `crypto.scryptSync` in that format. */
const NUXT_HASH =
  "$scrypt$n=16384,r=8,p=1$YQsYn49jYf1xhOZJq2FGuw$U7eGo/Ts+ITstoGlwzG91R6fcTiv5p3pqHgcqZ9juaWWl0Z/H6vZWt/1HtGq3oa3FHbtL/1SNNalPFGlOc317Q"
const NUXT_TURKISH = "Şifre ünlü ğ"
const NUXT_TURKISH_HASH =
  "$scrypt$n=16384,r=8,p=1$luIyhjuc5PyMEo6LBNy0yA$R4hm7ekzq+JK1UjA52MwLhYsNC7EYkvysoHoJDUd8l0ldGrCZPkWPwcEFX3o6Z7oguOTr0aKyNF8NQjk2QmPZA"

afterEach(() => configurePasswordHash(DEFAULT, subtleBackend))

describe("SHA-256 and PHC B64", () => {
  test("sha256Sync equals crypto.subtle.digest at every padding boundary and on a long input", async () => {
    const lengths = [...Array.from({ length: 130 }, (_, i) => i), 1000, 4097]
    for (const length of lengths) {
      const input = crypto.getRandomValues(new Uint8Array(length))
      expect(hex(sha256Sync(input))).toBe(hex(new Uint8Array(await crypto.subtle.digest("SHA-256", input))))
    }
    expect(hex(sha256Sync(bytes("abc")))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
  })

  test("PHC B64 is the standard alphabet without padding, and only canonical text decodes", () => {
    const data = new Uint8Array([0xfb, 0xff, 0xbf, 0x01])
    expect(encodePhcB64(data)).toBe("+/+/AQ")
    expect(decodePhcB64("+/+/AQ")).toEqual(data)
    expect(decodePhcB64("+/+/AQ==")).toBeUndefined()
    expect(decodePhcB64("-_-_AQ")).toBeUndefined()
    expect(decodePhcB64("+/+/AR")).toBeUndefined()
    expect(decodePhcB64("+/+/A")).toBeUndefined()
  })
})

describe("PBKDF2-HMAC-SHA-256", () => {
  // RFC 7914 §11
  const RFC = [
    [
      "passwd",
      "salt",
      1,
      "55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc49ca9cccf179b645991664b39d77ef317c71b845b1e30bd509112041d3a19783",
    ],
    [
      "Password",
      "NaCl",
      80_000,
      "4ddcd8f60b98be21830cee5ef22701f9641a4418d04c0414aeff08876b34ab56a1d425a1225833549adb841b51c9b3176a272bdebba1d078478f62b397f33c8d",
    ],
  ] as const
  const LONG = bytes("ü".repeat(60))
  const SALT = bytes("hamur-c421-salt!")

  test("the Hamur-written PBKDF2 and deriveBits pass RFC 7914 §11 (two output blocks each)", async () => {
    for (const [password, salt, iterations, expected] of RFC) {
      expect(hex(await pbkdf2Sha256(bytes(password), bytes(salt), iterations, 64))).toBe(expected)
      expect(hex(await pbkdf2Subtle(bytes(password), bytes(salt), iterations, 64))).toBe(expected)
    }
  })

  test("a 120-byte password (hashed HMAC key) at 600 000 iterations: deriveBits gives the recorded bytes and the Hamur PBKDF2 matches them", async () => {
    const expected = "ac8c15380e10fa4d4698505d460aeba060372e72bd5b1c6e3a9773d3582c170d"
    expect(hex(await pbkdf2Subtle(LONG, SALT, 600_000, 32))).toBe(expected)
    expect(hex(await pbkdf2Sha256(LONG, SALT, 600_000, 32))).toBe(expected)
  }, 30_000)

  test("a key length that ends inside the second block matches deriveBits", async () => {
    const expected = "894491a9460b597d9d46f8c6710f9332d3f0592ecc84b37ab962c1afc11de861e3ff7166e793ad44"
    expect(hex(await pbkdf2Subtle(LONG, SALT, 2, 40))).toBe(expected)
    expect(hex(await pbkdf2Sha256(LONG, SALT, 2, 40))).toBe(expected)
    for (const length of [1, 31, 33, 63, 65]) {
      expect(hex(await pbkdf2Sha256(SALT, LONG, 3, length))).toBe(hex(await pbkdf2Subtle(SALT, LONG, 3, length)))
    }
  })

  test("the Hamur PBKDF2 yields to the event loop while it runs", async () => {
    let ticks = 0
    const timer = setInterval(() => ticks++, 0)
    await pbkdf2Sha256(bytes(PASSWORD), SALT, 60_000, 32)
    clearInterval(timer)
    expect(ticks).toBeGreaterThanOrEqual(3)
  })
})

describe("scrypt (RFC 7914 §12)", () => {
  test("the three vectors within the bounds", async () => {
    expect(hex(await scrypt(bytes(""), bytes(""), 16, 1, 1, 64))).toBe(
      "77d6576238657b203b19ca42c18a0497f16b4844e3074ae8dfdffa3fede21442fcd0069ded0948f8326a753a0fc81f17e8d3e0fb2e0d3628cf35e20c38d18906",
    )
    expect(hex(await scrypt(bytes("password"), bytes("NaCl"), 1024, 8, 16, 64))).toBe(
      "fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b3731622eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640",
    )
    expect(hex(await scrypt(bytes("pleaseletmein"), bytes("SodiumChloride"), 16384, 8, 1, 64))).toBe(
      "7023bdcb3afd7348461c06cd81fd38ebfda8fbba904f8e3ea9b543f6545da1f2d5432955613f0fcf62d49705242a9af9e61e85dc0d651e40dfcf017b45575887",
    )
  })
})

describe("hashPassword and verifyPassword", () => {
  test("the default string is $pbkdf2-sha256$i=600000$ with a 16-byte salt and a 32-byte hash; it round-trips and a wrong password is false", async () => {
    const hash = await hashPassword(PASSWORD)
    const match = /^\$pbkdf2-sha256\$i=600000\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(hash)!
    expect(decodePhcB64(match[1]!)!.length).toBe(16)
    expect(decodePhcB64(match[2]!)!.length).toBe(32)
    expect(await hashPassword(PASSWORD)).not.toBe(hash)
    expect(await verifyPassword(hash, PASSWORD)).toBe(true)
    expect(await verifyPassword(hash, `${PASSWORD} `)).toBe(false)
    expect(await verifyPassword(hash, "Correct horse battery staple")).toBe(false)
  })

  test("NFC and NFD spellings of one password verify each other", async () => {
    const nfd = "Amélie"
    const nfc = "Amélie"
    expect(await verifyPassword(await hashPassword(nfd), nfc)).toBe(true)
    expect(await verifyPassword(await hashPassword(nfc), nfd)).toBe(true)
  })

  test("an empty password or more than 4096 UTF-8 bytes throws in hashPassword and is false in verifyPassword", async () => {
    await expect(hashPassword("")).rejects.toMatchObject({
      status: 400,
      message: "hashPassword needs a non-empty password",
    })
    await expect(hashPassword("ü".repeat(2049))).rejects.toMatchObject({
      status: 400,
      message: "hashPassword takes at most 4096 bytes",
    })
    const longest = "a".repeat(4096)
    const hash = await hashPassword(longest)
    expect(await verifyPassword(hash, longest)).toBe(true)
    expect(await verifyPassword(hash, `${longest}a`)).toBe(false)
    expect(await verifyPassword(hash, "")).toBe(false)
  })

  test("the hash node made verifies on the deriveBits path and on the cloudflare path, and each path's hash verifies on the other", async () => {
    expect(await verifyPassword(NODE_HASH, PASSWORD)).toBe(true)
    const fromSubtle = await hashPassword(PASSWORD)
    configurePasswordHash(DEFAULT, jsBackend)
    expect(await verifyPassword(NODE_HASH, PASSWORD)).toBe(true)
    expect(await verifyPassword(NODE_HASH, "wrong")).toBe(false)
    expect(await verifyPassword(fromSubtle, PASSWORD)).toBe(true)
    const fromJs = await hashPassword(PASSWORD)
    expect(fromJs).toStartWith("$pbkdf2-sha256$i=600000$")
    configurePasswordHash(DEFAULT, subtleBackend)
    expect(await verifyPassword(fromJs, PASSWORD)).toBe(true)
  }, 30_000)

  test("a recorded nuxt-auth-utils $scrypt$ hash verifies, as given and not normalized", async () => {
    expect(await verifyPassword(NUXT_HASH, PASSWORD)).toBe(true)
    expect(await verifyPassword(NUXT_HASH, `${PASSWORD}!`)).toBe(false)
    expect(await verifyPassword(NUXT_TURKISH_HASH, NUXT_TURKISH)).toBe(true)
    expect(await verifyPassword(NUXT_TURKISH_HASH, NUXT_TURKISH.normalize("NFD"))).toBe(false)
    configurePasswordHash(DEFAULT, jsBackend)
    expect(await verifyPassword(NUXT_HASH, PASSWORD)).toBe(true)
  })

  test("the first unreadable string warns with its id only", async () => {
    const lines: string[] = []
    setServerLogger(createLogger({ sink: createConsoleSink("json") }))
    const warn = spyOn(console, "warn").mockImplementation((line: string) => void lines.push(line))
    const fresh = await import(`./password/index.ts?fresh=${Date.now()}`)
    expect(await fresh.verifyPassword("$md5$secret-salt$secret-hash", PASSWORD)).toBe(false)
    expect(await fresh.verifyPassword("$sha1$x$y", PASSWORD)).toBe(false)
    warn.mockRestore()
    expect(lines.map((line) => JSON.parse(line).msg)).toEqual([
      `verifyPassword: unreadable hash "$md5$…" (only the id is logged)`,
    ])
  })

  test("argon2id: Bun.password on the bun module round-trips; elsewhere hashes and stored strings throw", async () => {
    configurePasswordHash({ algorithm: "argon2id", iterations: 600_000 }, bunBackend)
    const hash = await hashPassword("Amélie")
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=65536,t=2,p=1\$/)
    expect(await verifyPassword(hash, "Amélie")).toBe(true)
    expect(await verifyPassword(hash, "Amelie")).toBe(false)
    expect(await verifyPassword(NODE_HASH, PASSWORD)).toBe(true)
    expect(needsRehash(hash)).toBe(false)
    expect(needsRehash(NODE_HASH)).toBe(true)
    configurePasswordHash(DEFAULT, subtleBackend)
    await expect(verifyPassword(hash, "Amélie")).rejects.toThrow(
      "HAMUR_E2291 argon2id hashes verify only on the bun preset",
    )
    configurePasswordHash(DEFAULT, jsBackend)
    await expect(verifyPassword(hash, "Amélie")).rejects.toThrow(
      "HAMUR_E2291 argon2id hashes verify only on the bun preset",
    )
    configurePasswordHash(DEFAULT, bunBackend)
    expect(await verifyPassword(hash, "Amélie")).toBe(true)
    expect(needsRehash(hash)).toBe(true)
  })

  test("on static, where there is no server, both throw", async () => {
    configurePasswordHash(DEFAULT, undefined)
    const message = "HAMUR_E2290 hashPassword and verifyPassword need a server; the static preset has none"
    await expect(hashPassword(PASSWORD)).rejects.toThrow(message)
    await expect(verifyPassword(NODE_HASH, PASSWORD)).rejects.toThrow(message)
  })
})

describe("bounds of a stored string", () => {
  const PW = "hunter2-hunter2"
  const pw = bytes(PW)
  const b64 = encodePhcB64
  const pbkdf2String = async (iterations: number, saltLength: number, hashLength: number, at = String(iterations)) => {
    const salt = crypto.getRandomValues(new Uint8Array(saltLength))
    return `$pbkdf2-sha256$i=${at}$${b64(salt)}$${b64(await pbkdf2Subtle(pw, salt, iterations, hashLength))}`
  }
  const scryptString = (n: number, r: number, p: number, saltLength = 16, hashLength = 64) => {
    const salt = crypto.getRandomValues(new Uint8Array(saltLength))
    const key = scryptSync(PW, salt, hashLength, { N: n, r, p, maxmem: 512 * 1024 * 1024 })
    return `$scrypt$n=${n},r=${r},p=${p}$${b64(salt)}$${b64(key)}`
  }
  const argon2Backend: PasswordBackend = {
    ...subtleBackend,
    argon2id: { hash: async () => "", verify: async () => true },
  }

  /** A fresh module (its own once-per-process flag) under `backend`: the answer and every warning it logged. */
  async function verifyFresh(
    hash: string,
    backend: PasswordBackend = subtleBackend,
  ): Promise<{ ok: boolean; warnings: string[] }> {
    const lines: string[] = []
    setServerLogger(createLogger({ sink: createConsoleSink("json") }))
    const warn = spyOn(console, "warn").mockImplementation((line: string) => void lines.push(line))
    try {
      const fresh = await import(`./password/index.ts?fresh=${crypto.randomUUID()}`)
      fresh.configurePasswordHash(DEFAULT, backend)
      return { ok: await fresh.verifyPassword(hash, PW), warnings: lines.map((line) => JSON.parse(line).msg) }
    } finally {
      warn.mockRestore()
    }
  }

  async function refused(hash: string, backend?: PasswordBackend) {
    const id = /^\$([a-z0-9-]+)\$/.exec(hash)![1]
    expect(await verifyFresh(hash, backend)).toEqual({
      ok: false,
      warnings: [`verifyPassword: unreadable hash "$${id}$…" (only the id is logged)`],
    })
  }

  async function accepted(hash: string, backend?: PasswordBackend) {
    expect(await verifyFresh(hash, backend)).toEqual({ ok: true, warnings: [] })
  }

  test("pbkdf2-sha256: i from 1000 to 10 000 000, salt 8 to 64 bytes, hash 16 to 64 bytes; each string outside has the right key", async () => {
    await accepted(await pbkdf2String(1_000, 8, 16))
    await accepted(await pbkdf2String(1_000, 64, 64))
    await refused(await pbkdf2String(999, 16, 32))
    await refused(await pbkdf2String(10_000_001, 16, 32))
    await refused(await pbkdf2String(1_000, 7, 32))
    await refused(await pbkdf2String(1_000, 65, 32))
    await refused(await pbkdf2String(1_000, 16, 15))
    await refused(await pbkdf2String(1_000, 16, 65))
    await refused(await pbkdf2String(1_000, 16, 32, "01000"))
  }, 60_000)

  test("scrypt: n a power of two up to 2^17, r up to 32, p up to 16, salt 8 to 1024 bytes, hash 16 to 128 bytes; each string outside has the right key", async () => {
    await accepted(scryptString(2, 32, 16, 8, 16))
    await accepted(scryptString(4, 1, 1, 1024, 128))
    await accepted(scryptString(2 ** 17, 2, 1))
    await refused(scryptString(2 ** 18, 2, 1))
    await refused(scryptString(2, 33, 1))
    await refused(scryptString(2, 1, 17))
    await refused(scryptString(4, 1, 1, 7))
    await refused(scryptString(4, 1, 1, 1025))
    await refused(scryptString(4, 1, 1, 16, 15))
    await refused(scryptString(4, 1, 1, 16, 129))
    const salt = crypto.getRandomValues(new Uint8Array(16))
    await refused(`$scrypt$n=6,r=1,p=1$${b64(salt)}$${b64(await scrypt(pw, salt, 6, 1, 1, 64))}`)
  }, 60_000)

  test("scrypt memory: 128·n·r·p up to 128 MiB on deriveBits presets, up to 64 MiB on the cloudflare module", async () => {
    const over64 = scryptString(2 ** 16, 9, 1)
    const at64 = scryptString(2 ** 16, 8, 1)
    await accepted(at64, jsBackend)
    await refused(over64, jsBackend)
    await accepted(over64, subtleBackend)
    await refused(scryptString(2 ** 17, 9, 1), subtleBackend)
    await refused(scryptString(2 ** 17, 9, 1), bunBackend)
  }, 60_000)

  test("argon2id: m up to 262144 KiB, t up to 16, p up to 16; Bun is not asked past them", async () => {
    const tail = "$c2FsdHNhbHRzYWx0c2FsdA$aGFzaGhhc2hoYXNoaGFzaGhhc2hoYXNoaGFzaGhhc2g"
    await accepted(`$argon2id$v=19$m=262144,t=16,p=16${tail}`, argon2Backend)
    await refused(`$argon2id$v=19$m=262145,t=2,p=1${tail}`, argon2Backend)
    await refused(`$argon2id$v=19$m=65536,t=17,p=1${tail}`, argon2Backend)
    await refused(`$argon2id$v=19$m=65536,t=2,p=17${tail}`, argon2Backend)
    configurePasswordHash({ algorithm: "argon2id", iterations: 600_000 }, argon2Backend)
    expect(needsRehash(`$argon2id$v=19$m=262144,t=16,p=16${tail}`)).toBe(false)
    expect(needsRehash(`$argon2id$v=19$m=262145,t=2,p=1${tail}`)).toBe(true)
  })

  test("a string of another id or malformed warns once with its id only", async () => {
    await refused("$md5$secret-salt$secret-hash")
    expect(await verifyFresh("plain text")).toEqual({
      ok: false,
      warnings: [`verifyPassword: unreadable hash "$$…" (only the id is logged)`],
    })
  })
})

describe("needsRehash", () => {
  const salt = encodePhcB64(new Uint8Array(16))
  const key = encodePhcB64(new Uint8Array(32))
  const at = (iterations: number) => `$pbkdf2-sha256$i=${iterations}$${salt}$${key}`

  test("true for fewer iterations than configured, never for more, on every module", () => {
    for (const backend of [subtleBackend, jsBackend, bunBackend]) {
      configurePasswordHash(DEFAULT, backend)
      expect(needsRehash(at(600_000))).toBe(false)
      expect(needsRehash(at(599_999))).toBe(true)
      expect(needsRehash(at(100_000))).toBe(true)
      expect(needsRehash(at(1_000_000))).toBe(false)
      configurePasswordHash({ algorithm: "pbkdf2-sha256", iterations: 1_000_000 }, backend)
      expect(needsRehash(at(600_000))).toBe(true)
      expect(needsRehash(at(1_000_000))).toBe(false)
      expect(needsRehash(at(10_000_000))).toBe(false)
    }
  })

  test("true for $scrypt$, for argon2id under pbkdf2-sha256, and for an unreadable string", () => {
    expect(needsRehash(NUXT_HASH)).toBe(true)
    expect(needsRehash("$argon2id$v=19$m=65536,t=2,p=1$c2FsdHNhbHRzYWx0$aGFzaGhhc2hoYXNoaGFzaA")).toBe(true)
    expect(needsRehash(at(999))).toBe(true)
    expect(needsRehash("")).toBe(true)
    expect(needsRehash(NODE_HASH)).toBe(false)
  })
})

describe("config and exports", () => {
  test("server.passwordHash defaults and its three load errors", () => {
    expect(createDefaults(false).server?.passwordHash).toEqual({ algorithm: "pbkdf2-sha256" })
    expect(validateConfig({ server: { passwordHash: { iterations: 600_000 } } })).toEqual([])
    expect(validateConfig({ server: { passwordHash: { iterations: 10_000_000 } } })).toEqual([])
    expect(validateConfig({ server: { passwordHash: { algorithm: "argon2id" } } })).toEqual([])
    expect(validateConfig({ server: { passwordHash: { iterations: 100_000 } } })).toEqual([
      "server.passwordHash.iterations must be an integer from 600000 to 10000000 (got 100000)",
    ])
    expect(validateConfig({ server: { passwordHash: { iterations: 10_000_001 } } })).toEqual([
      "server.passwordHash.iterations must be an integer from 600000 to 10000000 (got 10000001)",
    ])
    expect(validateConfig({ server: { passwordHash: { iterations: 600_000.5 } } })).toEqual([
      "server.passwordHash.iterations must be an integer from 600000 to 10000000 (got 600000.5)",
    ])
    expect(validateConfig({ server: { passwordHash: { algorithm: "bcrypt" } } } as never)).toEqual([
      `server.passwordHash.algorithm must be "pbkdf2-sha256" or "argon2id" (got "bcrypt")`,
    ])
    expect(validateConfig({ server: { passwordHash: { algorithm: "argon2id", iterations: 600_000 } } })).toEqual([
      "server.passwordHash.iterations is read for pbkdf2-sha256 only",
    ])
  })

  test("hamur/server exports the three helpers and none of the crypto internals", () => {
    expect(typeof server.hashPassword).toBe("function")
    expect(typeof server.verifyPassword).toBe("function")
    expect(typeof server.needsRehash).toBe("function")
    for (const name of [
      "timingSafeEqual",
      "sha256Sync",
      "pbkdf2Sha256",
      "pbkdf2Subtle",
      "scrypt",
      "configurePasswordHash",
      "encodePhcB64",
    ])
      expect(Object.keys(server)).not.toContain(name)
  })

  test("the build picks the module per preset and fails argon2id elsewhere, naming the key", () => {
    const entry = (preset: string, algorithm: "pbkdf2-sha256" | "argon2id" = "pbkdf2-sha256") =>
      passwordEntry({
        preset,
        server: { ...createDefaults(false).server, passwordHash: { algorithm, iterations: 600_000 } },
      } as never)
        .join("\n")
        .replaceAll("\\\\", "/")
    expect(entry("bun")).toContain("/password/bun.ts")
    expect(entry("bun", "argon2id")).toContain(
      `configurePasswordHash({"algorithm":"argon2id","iterations":600000}, passwordBackend);`,
    )
    for (const preset of ["node", "vercel", "netlify"]) expect(entry(preset)).toContain("/password/subtle.ts")
    expect(entry("cloudflare")).toContain("/password/pbkdf2.ts")
    expect(entry("static")).toContain(
      `configurePasswordHash({"algorithm":"pbkdf2-sha256","iterations":600000}, undefined);`,
    )
    for (const preset of ["node", "static", "vercel", "netlify", "cloudflare"]) {
      expect(() => entry(preset, "argon2id")).toThrow(
        `server.passwordHash.algorithm "argon2id" runs on the bun preset only (Bun.password); this build is for "${preset}"`,
      )
    }
  })
})

const ROUTES: Record<string, string> = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "/api/hash": `import { hashPassword } from "hamur/server";
export default async (event) => ({ hash: await hashPassword(event.url.searchParams.get("password")) });`,
  "/api/verify": `import { needsRehash, verifyPassword } from "hamur/server";
export default async (event) => {
  const hash = event.url.searchParams.get("hash");
  return { ok: await verifyPassword(hash, event.url.searchParams.get("password")), rehash: needsRehash(hash) };
};`,
}

/** Calls the built entry's `fetch` in the given runtime: each step is a path with a query, the answers come back as JSON. */
const DRIVER = `const mod = await import(process.env.ENTRY);
const out = [];
for (const path of JSON.parse(process.env.STEPS)) {
  const response = process.env.ORIGIN ? await fetch(process.env.ORIGIN + path) : await mod.default.fetch(new Request("http://localhost" + path));
  out.push(await response.json());
}
console.log(JSON.stringify(out));
process.exit(0);`

const query = (path: string, params: Record<string, string>) => `${path}?${new URLSearchParams(params)}`

describe("built presets", () => {
  const apps: FakeApp[] = []
  const roots: Record<string, string> = {}
  afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

  async function built(preset: string, config = ""): Promise<string> {
    const app = await createApp(
      ROUTES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}${config} }));`,
    )
    apps.push(app)
    const warn = console.warn
    console.warn = () => {}
    try {
      await build(await createContext({ rootDir: app.root }))
    } finally {
      console.warn = warn
    }
    await writeFile(join(app.root, "driver.mjs"), DRIVER)
    return app.root
  }

  async function drive(
    root: string,
    runtime: "bun" | "node",
    steps: string[],
    origin?: string,
  ): Promise<Array<Record<string, unknown>>> {
    const env = {
      ...process.env,
      ENTRY: pathToFileURL(join(root, ".output/server/index.mjs")).href,
      STEPS: JSON.stringify(steps),
      ...(origin ? { ORIGIN: origin } : {}),
    }
    const child = track(
      Bun.spawn([runtime, join(root, "driver.mjs")], { cwd: root, env, stdout: "pipe", stderr: "pipe" }),
    )
    const [code, stdout, stderr] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ])
    if (code !== 0) throw new Error(`${runtime} driver exited ${code}:\n${stderr}`)
    return JSON.parse(stdout.trim().split("\n").at(-1)!)
  }

  async function serverCode(root: string): Promise<string> {
    const dir = join(root, ".output/server")
    const files = (await readdir(dir, { recursive: true })).filter((file) => file.endsWith(".mjs"))
    return (await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))).join("\n")
  }

  beforeAll(async () => {
    for (const preset of ["bun", "node", "cloudflare"]) roots[preset] = await built(preset)
  }, 180_000)

  test("each preset bundles its own module: Bun.password only on bun, the Hamur PBKDF2 only on cloudflare", async () => {
    const [bun, node, cloudflare] = await Promise.all(
      ["bun", "node", "cloudflare"].map((preset) => serverCode(roots[preset]!)),
    )
    expect(bun).toContain("Bun.password")
    expect(node).not.toContain("Bun.password")
    expect(cloudflare).not.toContain("Bun.password")
    for (const code of [bun, node]) expect(code).not.toContain("sha256Compress")
    expect(cloudflare).toContain("sha256Compress")
  })

  test("a hash made by the node build verifies on the bun build and on the cloudflare build, and back", async () => {
    const [{ hash: fromNode }] = (await drive(roots.node!, "node", [
      query("/api/hash", { password: PASSWORD }),
    ])) as Array<{ hash: string }>
    const [{ hash: fromBun }] = (await drive(roots.bun!, "bun", [
      query("/api/hash", { password: PASSWORD }),
    ])) as Array<{ hash: string }>
    const [{ hash: fromWorker }] = (await drive(roots.cloudflare!, "bun", [
      query("/api/hash", { password: PASSWORD }),
    ])) as Array<{ hash: string }>
    for (const hash of [fromNode, fromBun, fromWorker]) expect(hash).toMatch(/^\$pbkdf2-sha256\$i=600000\$/)
    const checks = (hashes: string[]) =>
      hashes.flatMap((hash) => [
        query("/api/verify", { hash, password: PASSWORD }),
        query("/api/verify", { hash, password: "wrong" }),
      ])
    const expected = [true, false, true, false, true, false]
    expect(
      (await drive(roots.bun!, "bun", checks([fromNode, fromWorker, NUXT_HASH]))).map((answer) => answer.ok),
    ).toEqual(expected)
    expect(
      (await drive(roots.node!, "node", checks([fromBun, fromWorker, NUXT_HASH]))).map((answer) => answer.ok),
    ).toEqual(expected)
    expect(
      (await drive(roots.cloudflare!, "bun", checks([fromNode, fromBun, NUXT_HASH]))).map((answer) => answer.ok),
    ).toEqual(expected)
  }, 120_000)

  test("server.passwordHash.iterations reaches the entry: a 600 000 hash needs a rehash under 1 000 000", async () => {
    const root = await built("node", `, server: { passwordHash: { iterations: 1000000 } }`)
    const [{ hash }, verified] = await drive(root, "node", [
      query("/api/hash", { password: PASSWORD }),
      query("/api/verify", { hash: NODE_HASH, password: PASSWORD }),
    ])
    expect(hash).toStartWith("$pbkdf2-sha256$i=1000000$")
    expect(verified).toMatchObject({ ok: true, rehash: true })
  }, 120_000)

  test("argon2id on the node preset fails the build with the key and the preset", async () => {
    const app = await createApp(
      ROUTES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node", server: { passwordHash: { algorithm: "argon2id" } } }));`,
    )
    apps.push(app)
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      `server.passwordHash.algorithm "argon2id" runs on the bun preset only (Bun.password); this build is for "node"`,
    )
  }, 120_000)

  test("argon2id on the bun preset round-trips through Bun.password", async () => {
    const root = await built("bun", `, server: { passwordHash: { algorithm: "argon2id" } }`)
    const [{ hash }] = (await drive(root, "bun", [query("/api/hash", { password: PASSWORD })])) as Array<{
      hash: string
    }>
    expect(hash).toStartWith("$argon2id$v=19$")
    const answers = await drive(root, "bun", [
      query("/api/verify", { hash, password: PASSWORD }),
      query("/api/verify", { hash: NODE_HASH, password: PASSWORD }),
    ])
    expect(answers).toMatchObject([
      { ok: true, rehash: false },
      { ok: true, rehash: true },
    ])
  }, 120_000)

  test.skipIf(!findWorkerd())(
    "workerd verifies a 600 000-iteration hash made by node",
    async () => {
      const served = await serveWorkerd(roots.cloudflare!)
      try {
        const steps = [
          query("/api/verify", { hash: NODE_HASH, password: "wrong" }),
          query("/api/verify", { hash: NODE_HASH, password: PASSWORD }),
        ]
        const answers = await drive(roots.cloudflare!, "bun", steps, served.origin)
        expect(answers[0]).toMatchObject({ ok: false, rehash: false })
        for (const answer of answers.slice(1)) expect(answer).toMatchObject({ ok: true, rehash: false })
      } finally {
        await served.stop()
      }
    },
    180_000,
  )
})
