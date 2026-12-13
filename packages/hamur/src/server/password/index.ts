import { createError } from "../../app/error.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2448 } from "../../shared/diagnostics/server/HAMUR_E2448.ts"
import { HAMUR_E2449 } from "../../shared/diagnostics/server/HAMUR_E2449.ts"
import { decodePhcB64, encodePhcB64 } from "../crypto/phc.ts"
import { timingSafeEqual } from "../crypto/timing-safe-equal.ts"
import { useLogger } from "../event.ts"
import { scrypt } from "./scrypt.ts"
import subtle from "./subtle.ts"

export type PasswordHashAlgorithm = "pbkdf2-sha256" | "argon2id"

export interface PasswordHashConfig {
  algorithm: PasswordHashAlgorithm
  iterations: number
}

/** What a preset computes hashes with; the build imports one module per preset into the server entry. */
export interface PasswordBackend {
  pbkdf2(
    password: Uint8Array<ArrayBuffer>,
    salt: Uint8Array<ArrayBuffer>,
    iterations: number,
    length: number,
  ): Promise<Uint8Array>
  argon2id?: { hash(password: string): Promise<string>; verify(password: string, hash: string): Promise<boolean> }
  /** The most memory, `128·n·r·p` bytes, a `$scrypt$` string may ask for. */
  scryptMemory: number
}

const MAX_BYTES = 4096
const SALT_BYTES = 16
const KEY_BYTES = 32

const PBKDF2 = /^\$pbkdf2-sha256\$i=([1-9]\d{0,7})\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/
const SCRYPT = /^\$scrypt\$n=([1-9]\d{0,6}),r=([1-9]\d{0,2}),p=([1-9]\d{0,2})\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/
const ARGON2ID =
  /^\$argon2id\$v=19\$m=([1-9]\d{0,8}),t=([1-9]\d{0,8}),p=([1-9]\d{0,8})\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$/
const ARGON2_MAX_MEMORY = 262_144
const ARGON2_MAX_TIME = 16
const ARGON2_MAX_LANES = 16
const ID = /^\$([a-z0-9-]{1,32})(?:\$|$)/

const encoder = new TextEncoder()

let config: PasswordHashConfig = { algorithm: "pbkdf2-sha256", iterations: 600_000 }
let backend: PasswordBackend | undefined = subtle
let warned = false

/** Called by the server entry with `server.passwordHash` and the preset's module; `undefined` on a preset without a server. */
export function configurePasswordHash(next: PasswordHashConfig, given: PasswordBackend | undefined): void {
  config = { algorithm: next.algorithm, iterations: next.iterations }
  backend = given
}

function computes(): PasswordBackend {
  if (!backend) throw new DiagnosticError(HAMUR_E2448, {})
  return backend
}

function passwordBytes(password: unknown, normalize: boolean): Uint8Array<ArrayBuffer> | undefined {
  if (typeof password !== "string") return undefined
  const bytes = encoder.encode(normalize ? password.normalize("NFC") : password)
  return bytes.length === 0 || bytes.length > MAX_BYTES ? undefined : bytes
}

interface Pbkdf2Hash {
  iterations: number
  salt: Uint8Array<ArrayBuffer>
  hash: Uint8Array<ArrayBuffer>
}

function readPbkdf2(text: string): Pbkdf2Hash | undefined {
  const match = PBKDF2.exec(text)
  if (!match) return undefined
  const iterations = Number(match[1])
  const salt = decodePhcB64(match[2]!)
  const hash = decodePhcB64(match[3]!)
  if (
    iterations < 1_000 ||
    iterations > 10_000_000 ||
    !salt ||
    salt.length < 8 ||
    salt.length > 64 ||
    !hash ||
    hash.length < 16 ||
    hash.length > 64
  )
    return undefined
  return { iterations, salt, hash }
}

interface ScryptHash {
  n: number
  r: number
  p: number
  salt: Uint8Array<ArrayBuffer>
  hash: Uint8Array<ArrayBuffer>
}

function readArgon2id(text: string): boolean {
  const match = ARGON2ID.exec(text)
  if (!match) return false
  return (
    Number(match[1]) <= ARGON2_MAX_MEMORY && Number(match[2]) <= ARGON2_MAX_TIME && Number(match[3]) <= ARGON2_MAX_LANES
  )
}

function readScrypt(text: string, maxMemory: number): ScryptHash | undefined {
  const match = SCRYPT.exec(text)
  if (!match) return undefined
  const [n, r, p] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const salt = decodePhcB64(match[4]!)
  const hash = decodePhcB64(match[5]!)
  if (n < 2 || n > 2 ** 17 || (n & (n - 1)) !== 0 || r > 32 || p > 16 || 128 * n * r * p > maxMemory) return undefined
  if (!salt || salt.length < 8 || salt.length > 1024 || !hash || hash.length < 16 || hash.length > 128) return undefined
  return { n, r, p, salt, hash }
}

function unreadable(text: unknown): false {
  if (!warned) {
    warned = true
    const id = typeof text === "string" ? (ID.exec(text)?.[1] ?? "") : ""
    useLogger().child({ name: "hamur" }).warn(`verifyPassword: unreadable hash "$${id}$…" (only the id is logged)`)
  }
  return false
}

/** The PHC string of `password` (NFC, UTF-8) under `server.passwordHash`: PBKDF2-SHA-256 by default, argon2id on bun when configured. */
export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== "string" || password === "")
    throw createError({ status: 400, message: "hashPassword needs a non-empty password" })
  const normalized = password.normalize("NFC")
  const bytes = encoder.encode(normalized)
  if (bytes.length > MAX_BYTES) throw createError({ status: 400, message: "hashPassword takes at most 4096 bytes" })
  const impl = computes()
  if (config.algorithm === "argon2id") {
    if (!impl.argon2id) throw new DiagnosticError(HAMUR_E2449, {})
    return impl.argon2id.hash(normalized)
  }
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await impl.pbkdf2(bytes, salt, config.iterations, KEY_BYTES)
  return `$pbkdf2-sha256$i=${config.iterations}$${encodePhcB64(salt)}$${encodePhcB64(hash)}`
}

/** Whether `password` matches a `$pbkdf2-sha256$`, `$argon2id$` (bun only) or nuxt-auth-utils `$scrypt$` string; an unreadable string is `false`. */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  const impl = computes()
  if (typeof hash !== "string") return unreadable(hash)
  if (hash.startsWith("$argon2id$")) {
    if (!impl.argon2id) throw new DiagnosticError(HAMUR_E2449, {})
    if (!readArgon2id(hash)) return unreadable(hash)
    if (!passwordBytes(password, true)) return false
    try {
      return await impl.argon2id.verify(password.normalize("NFC"), hash)
    } catch {
      return unreadable(hash)
    }
  }
  const pbkdf2 = readPbkdf2(hash)
  if (pbkdf2) {
    const bytes = passwordBytes(password, true)
    if (!bytes) return false
    return timingSafeEqual(
      new Uint8Array(await impl.pbkdf2(bytes, pbkdf2.salt, pbkdf2.iterations, pbkdf2.hash.length)),
      pbkdf2.hash,
    )
  }
  const scrypted = readScrypt(hash, impl.scryptMemory)
  if (scrypted) {
    const bytes = passwordBytes(password, false)
    if (!bytes) return false
    const { n, r, p, salt } = scrypted
    return timingSafeEqual(await scrypt(bytes, salt, n, r, p, scrypted.hash.length), scrypted.hash)
  }
  return unreadable(hash)
}

/** `true` when `hash` should be written again with `hashPassword`: another algorithm, `$scrypt$`, fewer iterations than configured, or unreadable; never for more. */
export function needsRehash(hash: string): boolean {
  if (typeof hash !== "string") return true
  if (config.algorithm === "argon2id") return !readArgon2id(hash)
  const pbkdf2 = readPbkdf2(hash)
  return pbkdf2 === undefined || pbkdf2.iterations < config.iterations
}
