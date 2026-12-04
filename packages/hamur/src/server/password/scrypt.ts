import { pbkdf2Subtle } from "./subtle.ts"

const rotl = (value: number, shift: number) => (value << shift) | (value >>> (32 - shift))

/** Salsa20/8 core (RFC 7914 §3) over `b[at..at+16]`, in place. */
function salsa8(b: Uint32Array, at: number): void {
  let x0 = b[at]!,
    x1 = b[at + 1]!,
    x2 = b[at + 2]!,
    x3 = b[at + 3]!
  let x4 = b[at + 4]!,
    x5 = b[at + 5]!,
    x6 = b[at + 6]!,
    x7 = b[at + 7]!
  let x8 = b[at + 8]!,
    x9 = b[at + 9]!,
    x10 = b[at + 10]!,
    x11 = b[at + 11]!
  let x12 = b[at + 12]!,
    x13 = b[at + 13]!,
    x14 = b[at + 14]!,
    x15 = b[at + 15]!
  for (let i = 0; i < 8; i += 2) {
    x4 ^= rotl((x0 + x12) | 0, 7)
    x8 ^= rotl((x4 + x0) | 0, 9)
    x12 ^= rotl((x8 + x4) | 0, 13)
    x0 ^= rotl((x12 + x8) | 0, 18)
    x9 ^= rotl((x5 + x1) | 0, 7)
    x13 ^= rotl((x9 + x5) | 0, 9)
    x1 ^= rotl((x13 + x9) | 0, 13)
    x5 ^= rotl((x1 + x13) | 0, 18)
    x14 ^= rotl((x10 + x6) | 0, 7)
    x2 ^= rotl((x14 + x10) | 0, 9)
    x6 ^= rotl((x2 + x14) | 0, 13)
    x10 ^= rotl((x6 + x2) | 0, 18)
    x3 ^= rotl((x15 + x11) | 0, 7)
    x7 ^= rotl((x3 + x15) | 0, 9)
    x11 ^= rotl((x7 + x3) | 0, 13)
    x15 ^= rotl((x11 + x7) | 0, 18)
    x1 ^= rotl((x0 + x3) | 0, 7)
    x2 ^= rotl((x1 + x0) | 0, 9)
    x3 ^= rotl((x2 + x1) | 0, 13)
    x0 ^= rotl((x3 + x2) | 0, 18)
    x6 ^= rotl((x5 + x4) | 0, 7)
    x7 ^= rotl((x6 + x5) | 0, 9)
    x4 ^= rotl((x7 + x6) | 0, 13)
    x5 ^= rotl((x4 + x7) | 0, 18)
    x11 ^= rotl((x10 + x9) | 0, 7)
    x8 ^= rotl((x11 + x10) | 0, 9)
    x9 ^= rotl((x8 + x11) | 0, 13)
    x10 ^= rotl((x9 + x8) | 0, 18)
    x12 ^= rotl((x15 + x14) | 0, 7)
    x13 ^= rotl((x12 + x15) | 0, 9)
    x14 ^= rotl((x13 + x12) | 0, 13)
    x15 ^= rotl((x14 + x13) | 0, 18)
  }
  b[at] = b[at]! + x0
  b[at + 1] = b[at + 1]! + x1
  b[at + 2] = b[at + 2]! + x2
  b[at + 3] = b[at + 3]! + x3
  b[at + 4] = b[at + 4]! + x4
  b[at + 5] = b[at + 5]! + x5
  b[at + 6] = b[at + 6]! + x6
  b[at + 7] = b[at + 7]! + x7
  b[at + 8] = b[at + 8]! + x8
  b[at + 9] = b[at + 9]! + x9
  b[at + 10] = b[at + 10]! + x10
  b[at + 11] = b[at + 11]! + x11
  b[at + 12] = b[at + 12]! + x12
  b[at + 13] = b[at + 13]! + x13
  b[at + 14] = b[at + 14]! + x14
  b[at + 15] = b[at + 15]! + x15
}

/** scryptBlockMix (RFC 7914 §4): `input` (2r blocks of 16 words) into `output`, even blocks first, then odd. */
function blockMix(input: Uint32Array, output: Uint32Array, r: number, x: Uint32Array): void {
  x.set(input.subarray((2 * r - 1) * 16, 2 * r * 16))
  for (let i = 0; i < 2 * r; i++) {
    for (let k = 0; k < 16; k++) x[k] = x[k]! ^ input[i * 16 + k]!
    salsa8(x, 0)
    output.set(x, ((i >> 1) + (i & 1) * r) * 16)
  }
}

/** scryptROMix (RFC 7914 §5) on one lane `b` of 32r words, in place. */
function roMix(b: Uint32Array, n: number, r: number, v: Uint32Array): void {
  const size = 32 * r
  let x = new Uint32Array(b)
  let y = new Uint32Array(size)
  const scratch = new Uint32Array(16)
  for (let i = 0; i < n; i++) {
    v.set(x, i * size)
    blockMix(x, y, r, scratch)
    ;[x, y] = [y, x]
  }
  const last = (2 * r - 1) * 16
  for (let i = 0; i < n; i++) {
    const j = (x[last]! & (n - 1)) * size
    for (let k = 0; k < size; k++) x[k] = x[k]! ^ v[j + k]!
    blockMix(x, y, r, scratch)
    ;[x, y] = [y, x]
  }
  b.set(x)
}

/** scrypt (RFC 7914 §6): PBKDF2-HMAC-SHA-256 with one iteration around `p` lanes of ROMix. `n` must be a power of two. */
export async function scrypt(
  password: Uint8Array<ArrayBuffer>,
  salt: Uint8Array<ArrayBuffer>,
  n: number,
  r: number,
  p: number,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = await pbkdf2Subtle(password, salt, 1, p * 128 * r)
  const view = new DataView(bytes.buffer)
  const words = new Uint32Array(bytes.length / 4)
  for (let i = 0; i < words.length; i++) words[i] = view.getUint32(i * 4, true)
  const lane = 32 * r
  const v = new Uint32Array(lane * n)
  for (let i = 0; i < p; i++) roMix(words.subarray(i * lane, (i + 1) * lane), n, r, v)
  for (let i = 0; i < words.length; i++) view.setUint32(i * 4, words[i]!, true)
  return pbkdf2Subtle(password, bytes, 1, length)
}
