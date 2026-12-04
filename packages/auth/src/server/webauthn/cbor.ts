/** A CBOR simple value other than `false`, `true`, `null` and `undefined`. */
export interface CBORSimple {
  simple: number
}

export const MAX_CBOR_BYTES = 65_536
const MAX_DEPTH = 16
const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })

function half(bits: number): number {
  const sign = bits & 0x8000 ? -1 : 1
  const exponent = (bits >> 10) & 0x1f
  const fraction = bits & 0x3ff
  if (exponent === 0) return sign * fraction * 2 ** -24
  if (exponent === 31) return fraction ? NaN : sign * Infinity
  return sign * (1 + fraction / 1024) * 2 ** (exponent - 15)
}

/**
 * One CBOR data item (RFC 8949) of `bytes` from `offset`, and where it ends. Major types 0 – 5 and 7, definite
 * lengths only, containers nested at most 16 deep, at most 64 KB of input. Integers beyond the safe range are `bigint`, byte
 * strings `Uint8Array`, maps `Map` (a repeated key is refused). Anything else throws.
 */
export function decodeCBORItem(bytes: Uint8Array, offset = 0): { value: unknown; end: number } {
  if (bytes.length > MAX_CBOR_BYTES) throw new RangeError(`CBOR input is over ${MAX_CBOR_BYTES} bytes`)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let at = offset

  const need = (count: number) => {
    if (at + count > bytes.length) throw new RangeError("CBOR input ends inside an item")
  }

  const argument = (info: number): number | bigint => {
    if (info < 24) return info
    if (info === 24) {
      need(1)
      return bytes[at++]!
    }
    if (info === 25) {
      need(2)
      const value = view.getUint16(at)
      at += 2
      return value
    }
    if (info === 26) {
      need(4)
      const value = view.getUint32(at)
      at += 4
      return value
    }
    if (info === 27) {
      need(8)
      const value = view.getBigUint64(at)
      at += 8
      return value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : value
    }
    throw new TypeError(
      info === 31 ? "CBOR indefinite lengths are refused" : `CBOR additional information ${info} is reserved`,
    )
  }

  const length = (info: number): number => {
    const value = argument(info)
    if (typeof value === "bigint" || value > bytes.length - at) throw new RangeError("CBOR length runs past the input")
    return value
  }

  const item = (depth: number): unknown => {
    need(1)
    const head = bytes[at++]!
    const major = head >> 5
    const info = head & 0x1f
    switch (major) {
      case 0:
        return argument(info)
      case 1: {
        const value = argument(info)
        return typeof value === "number" && value < Number.MAX_SAFE_INTEGER ? -1 - value : -1n - BigInt(value)
      }
      case 2: {
        const size = length(info)
        return bytes.slice(at, (at += size))
      }
      case 3: {
        const size = length(info)
        return text.decode(bytes.subarray(at, (at += size)))
      }
      case 4: {
        if (depth >= MAX_DEPTH) throw new RangeError(`CBOR nests deeper than ${MAX_DEPTH}`)
        const size = length(info)
        const list: unknown[] = []
        for (let i = 0; i < size; i++) list.push(item(depth + 1))
        return list
      }
      case 5: {
        if (depth >= MAX_DEPTH) throw new RangeError(`CBOR nests deeper than ${MAX_DEPTH}`)
        const size = length(info)
        const map = new Map<unknown, unknown>()
        for (let i = 0; i < size; i++) {
          const key = item(depth + 1)
          if (map.has(key)) throw new TypeError("CBOR map repeats a key")
          map.set(key, item(depth + 1))
        }
        return map
      }
      case 6:
        throw new TypeError("CBOR tags are refused")
      default: {
        if (info === 20) return false
        if (info === 21) return true
        if (info === 22) return null
        if (info === 23) return undefined
        if (info < 20) return { simple: info } satisfies CBORSimple
        if (info === 24) {
          need(1)
          const value = bytes[at++]!
          if (value < 32) throw new TypeError("CBOR simple value in two bytes must be 32 or more")
          return { simple: value } satisfies CBORSimple
        }
        if (info === 25) {
          need(2)
          const value = half(view.getUint16(at))
          at += 2
          return value
        }
        if (info === 26) {
          need(4)
          const value = view.getFloat32(at)
          at += 4
          return value
        }
        if (info === 27) {
          need(8)
          const value = view.getFloat64(at)
          at += 8
          return value
        }
        throw new TypeError(
          info === 31 ? "CBOR break outside an indefinite item" : `CBOR additional information ${info} is reserved`,
        )
      }
    }
  }

  const value = item(0)
  return { value, end: at }
}

/** The one CBOR data item that `bytes` holds; bytes after it are refused. */
export function decodeCBOR(bytes: Uint8Array): unknown {
  const { value, end } = decodeCBORItem(bytes)
  if (end !== bytes.length) throw new TypeError("CBOR input has bytes after its item")
  return value
}
