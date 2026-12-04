const V4_BLOCKED: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
]

const V6_BLOCKED: [string, number][] = [
  ["::", 96],
  ["64:ff9b:1::", 48],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
  ["2001:db8::", 32],
  ["3fff::", 20],
]

/** Prefixes whose address carries an IPv4 one, with the bit offset of those 32 bits. */
const V6_EMBEDDING: [string, number, number][] = [
  ["::ffff:0:0", 96, 96],
  ["64:ff9b::", 96, 96],
  ["2002::", 16, 16],
]

function v4(address: string): number | undefined {
  const parts = address.split(".")
  if (parts.length !== 4 || !parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)) return undefined
  return parts.reduce((value, part) => value * 256 + Number(part), 0)
}

function v6(address: string): bigint | undefined {
  let text = address.replace(/%.*$/, "").toLowerCase()
  let tail: number[] = []
  if (text.includes(".")) {
    const at = text.lastIndexOf(":")
    const value = v4(text.slice(at + 1))
    if (value === undefined) return undefined
    tail = [Math.floor(value / 65536), value % 65536]
    text = text.slice(0, at + 1)
    if (!text.endsWith("::")) text = text.slice(0, -1)
  }
  const halves = text.split("::")
  if (halves.length > 2) return undefined
  const group = (part: string) => (part === "" ? [] : part.split(":"))
  const left = group(halves[0]!)
  const right = halves.length === 2 ? group(halves[1]!) : []
  if (![...left, ...right].every((part) => /^[0-9a-f]{1,4}$/.test(part))) return undefined
  const missing = 8 - tail.length - left.length - right.length
  if (halves.length === 1 ? missing !== 0 : missing < 1) return undefined
  const groups = [...left, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...right]
    .map((part) => parseInt(part, 16))
    .concat(tail)
  return groups.reduce((value, part) => (value << 16n) | BigInt(part), 0n)
}

const v4In = (value: number, [base, bits]: [string, number]): boolean =>
  Math.floor(value / 2 ** (32 - bits)) === Math.floor(v4(base)! / 2 ** (32 - bits))
const v6In = (value: bigint, base: string, bits: number): boolean =>
  value >> BigInt(128 - bits) === v6(base)! >> BigInt(128 - bits)
const v4Blocked = (value: number): boolean => V4_BLOCKED.some((range) => v4In(value, range))

// 64:ff9b:1::/48 is a local-use NAT64 prefix whose IPv4 position the site chooses, so the whole prefix is refused.
/** True for an address a server-side fetch must not reach (loopback, private, link-local, site-local, shared, documentation, multicast, reserved) and for anything that is not an address; `[…]` IPv6 and a `%zone` are read. */
export function privateAddress(ip: string): boolean {
  const bare = ip.startsWith("[") && ip.endsWith("]") ? ip.slice(1, -1) : ip
  const four = v4(bare)
  if (four !== undefined) return v4Blocked(four)
  const six = v6(bare)
  if (six === undefined) return true
  for (const [base, bits, offset] of V6_EMBEDDING) {
    if (v6In(six, base, bits)) return v4Blocked(Number((six >> BigInt(96 - offset)) & 0xffffffffn))
  }
  return V6_BLOCKED.some(([base, bits]) => v6In(six, base, bits))
}
