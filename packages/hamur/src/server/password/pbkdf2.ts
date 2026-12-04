import { SHA256_IV, sha256Compress, sha256Finish, sha256Sync, wordsToBytes } from "../crypto/sha256.ts"
import type { PasswordBackend } from "./index.ts"

const YIELD_EVERY = 10_000

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function padState(key: Uint8Array, pad: number): Uint32Array {
  const w = new Uint32Array(64)
  for (let i = 0; i < 16; i++) {
    const at = i * 4
    w[i] =
      (((key[at] ?? 0) ^ pad) << 24) |
      (((key[at + 1] ?? 0) ^ pad) << 16) |
      (((key[at + 2] ?? 0) ^ pad) << 8) |
      ((key[at + 3] ?? 0) ^ pad)
  }
  const state = new Uint32Array(SHA256_IV)
  sha256Compress(state, w)
  return state
}

/**
 * PBKDF2-HMAC-SHA-256 (RFC 8018 §5.2) on a SHA-256 written in JavaScript, for runtimes whose `deriveBits` refuses the
 * configured count (workerd stops at 100 000). The HMAC pad states are computed once; each iteration is two compressions.
 */
export async function pbkdf2Sha256(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = password.length > 64 ? sha256Sync(password) : password
  const inner = padState(key, 0x36)
  const outer = padState(key, 0x5c)
  const out = new Uint8Array(length)
  const state = new Uint32Array(8)
  const block = new Uint32Array(8)
  const wInner = new Uint32Array(64)
  const wOuter = new Uint32Array(64)
  wInner[8] = wOuter[8] = 0x80000000
  wInner[15] = wOuter[15] = (64 + 32) * 8
  let done = 0
  for (let index = 1; (index - 1) * 32 < length; index++) {
    const first = new Uint8Array(salt.length + 4)
    first.set(salt)
    new DataView(first.buffer).setUint32(salt.length, index)
    state.set(inner)
    sha256Finish(state, first, 64)
    wOuter.set(state.subarray(0, 8))
    state.set(outer)
    sha256Compress(state, wOuter)
    block.set(state)
    for (let round = 1; round < iterations; round++) {
      wInner.set(state.subarray(0, 8))
      state.set(inner)
      sha256Compress(state, wInner)
      wOuter.set(state.subarray(0, 8))
      state.set(outer)
      sha256Compress(state, wOuter)
      for (let i = 0; i < 8; i++) block[i] = block[i]! ^ state[i]!
      if (++done % YIELD_EVERY === 0) await nextTask()
    }
    const bytes = wordsToBytes(block)
    out.set(bytes.subarray(0, Math.min(32, length - (index - 1) * 32)), (index - 1) * 32)
  }
  return out
}

const backend: PasswordBackend = { pbkdf2: pbkdf2Sha256, scryptMemory: 64 * 1024 * 1024 }

export default backend
