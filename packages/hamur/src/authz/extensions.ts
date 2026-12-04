import {
  CedarEvaluationError,
  Datetime,
  Decimal,
  describe,
  Duration,
  fitsLong,
  IpAddr,
  kindOf,
  type Value,
  type ValueKind,
  wrongArity,
} from "./values.ts"

const DECIMAL = /^(-?)([0-9]+)\.([0-9]+)$/
const DECIMAL_DIGITS = 4
const DATE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})/
const TIME = /^T([0-9]{2}):([0-9]{2}):([0-9]{2})/
const MS_AND_OFFSET = /^(?:\.([0-9]{3}))?(?:Z|([+-])([0-9]{2})([0-9]{2}))$/
const DURATION = /^-?(?:([0-9]+)d)?(?:([0-9]+)h)?(?:([0-9]+)m)?(?:([0-9]+)s)?(?:([0-9]+)ms)?$/
const DAY_MS = 86_400_000n
const IP_MAX_LENGTH = 43

const invalid = (name: string, text: string, reason: string) =>
  new CedarEvaluationError(`${name}(${JSON.stringify(text)}) is invalid: ${reason}`)

export const typeMismatch = (operation: string, expected: string, value: Value) =>
  new CedarEvaluationError(`type mismatch: ${operation} takes ${expected}, got ${describe(value)}`)

function expectKind<T extends Value>(value: Value, kind: ValueKind, operation: string): T {
  if (kindOf(value) !== kind) throw typeMismatch(operation, kind, value)
  return value as T
}

export function parseDecimal(text: string): Decimal {
  const match = DECIMAL.exec(text)
  if (!match) throw invalid("decimal", text, "a decimal has digits on both sides of a point, such as 12.34")
  const [, sign, whole, fraction] = match as unknown as [string, string, string, string]
  if (fraction.length > DECIMAL_DIGITS) throw invalid("decimal", text, "at most four digits follow the point")
  const magnitude = BigInt(whole) * 10n ** BigInt(DECIMAL_DIGITS) + BigInt(fraction.padEnd(DECIMAL_DIGITS, "0"))
  const scaled = sign ? -magnitude : magnitude
  if (!fitsLong(scaled))
    throw invalid("decimal", text, "a decimal lies between -922337203685477.5808 and 922337203685477.5807")
  return new Decimal(scaled)
}

function readNumber(text: string, at: number, radix: 10 | 16, maxDigits: number, zeroPrefix: boolean) {
  let end = at
  while (end < text.length && /[0-9a-fA-F]/.test(text[end]!) && (radix === 16 || /[0-9]/.test(text[end]!))) end++
  const digits = end - at
  if (digits === 0 || digits > maxDigits) return null
  if (!zeroPrefix && digits > 1 && text[at] === "0") return null
  return { value: Number.parseInt(text.slice(at, end), radix), end }
}

function parseIpv4(text: string): bigint | null {
  let address = 0n
  let at = 0
  for (let part = 0; part < 4; part++) {
    if (part > 0) {
      if (text[at] !== ".") return null
      at++
    }
    const octet = readNumber(text, at, 10, 3, false)
    if (!octet || octet.value > 255) return null
    address = (address << 8n) | BigInt(octet.value)
    at = octet.end
  }
  return at === text.length ? address : null
}

function parseIpv6(text: string): bigint | null {
  let at = 0
  const groups = (limit: number) => {
    const read: number[] = []
    while (read.length < limit) {
      let start = at
      if (read.length > 0) {
        if (text[start] !== ":") break
        start++
      }
      const group = readNumber(text, start, 16, 4, true)
      if (!group) break
      read.push(group.value)
      at = group.end
    }
    return read
  }
  const head = groups(8)
  let tail: number[] = []
  if (head.length < 8) {
    if (!text.startsWith("::", at)) return null
    at += 2
    tail = groups(7 - head.length)
  }
  if (at !== text.length) return null
  const all = [...head, ...Array<number>(8 - head.length - tail.length).fill(0), ...tail]
  return all.reduce((address, group) => (address << 16n) | BigInt(group), 0n)
}

const count = (text: string, char: string) => text.split(char).length - 1

export function parseIp(text: string): IpAddr {
  if (text.length > IP_MAX_LENGTH) throw invalid("ip", text, `an address is at most ${IP_MAX_LENGTH} characters`)
  if (count(text, ":") >= 2 && count(text, ".") >= 2)
    throw invalid("ip", text, "an IPv4 address inside an IPv6 address is not taken")
  const slash = text.indexOf("/")
  const addressText = slash === -1 ? text : text.slice(0, slash)
  const v4 = parseIpv4(addressText)
  const address = v4 ?? parseIpv6(addressText)
  if (address === null) throw invalid("ip", text, "not an IPv4 or IPv6 address")
  const version = v4 === null ? 6 : 4
  const max = version === 4 ? 32 : 128
  if (slash === -1) return new IpAddr(version, address, max)
  const prefix = text.slice(slash + 1)
  if (
    prefix.length > (version === 4 ? 2 : 3) ||
    !/^[0-9]+$/.test(prefix) ||
    (prefix.length > 1 && prefix.startsWith("0")) ||
    Number(prefix) > max
  )
    throw invalid("ip", text, `the prefix is a number from 0 to ${max} without leading zeros`)
  return new IpAddr(version, address, Number(prefix))
}

const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0

function daysFromCivil(year: number, month: number, day: number) {
  const y = month <= 2 ? year - 1 : year
  const era = Math.floor(y / 400)
  const yearOfEra = y - era * 400
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear
  return era * 146_097 + dayOfEra - 719_468
}

export function parseDatetime(text: string): Datetime {
  const date = DATE.exec(text)
  if (!date) throw invalid("datetime", text, "a datetime starts with YYYY-MM-DD")
  const [year, month, day] = date.slice(1).map(Number) as [number, number, number]
  const monthDays = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (month < 1 || month > 12 || day < 1 || day > monthDays[month - 1]!)
    throw invalid("datetime", text, `${date[0]} is not a date`)
  let ms = BigInt(daysFromCivil(year, month, day)) * DAY_MS
  const rest = text.slice(date[0].length)
  if (!rest) return new Datetime(ms)
  const time = TIME.exec(rest)
  if (!time) throw invalid("datetime", text, "the date is followed by THH:MM:SS")
  const tail = MS_AND_OFFSET.exec(rest.slice(time[0].length))
  if (!tail) throw invalid("datetime", text, "the time ends with Z, .SSSZ, (+|-)hhmm or .SSS(+|-)hhmm")
  const [hours, minutes, seconds] = time.slice(1).map(Number) as [number, number, number]
  if (hours > 23 || minutes > 59 || seconds > 59)
    throw invalid("datetime", text, `${time[0].slice(1)} is not a time of day`)
  ms += BigInt(((hours * 60 + minutes) * 60 + seconds) * 1000 + Number(tail[1] ?? 0))
  if (tail[2]) {
    const offsetHours = Number(tail[3])
    const offsetMinutes = Number(tail[4])
    if (offsetHours > 23 || offsetMinutes > 59)
      throw invalid("datetime", text, "an offset's hours are below 24 and its minutes below 60")
    const offset = BigInt((offsetHours * 60 + offsetMinutes) * 60_000)
    ms += tail[2] === "+" ? -offset : offset
  }
  return new Datetime(ms)
}

const DURATION_UNITS = [DAY_MS, 3_600_000n, 60_000n, 1000n, 1n]

export function parseDuration(text: string): Duration {
  const match = text === "" || text === "-" ? null : DURATION.exec(text)
  if (!match)
    throw invalid("duration", text, "a duration is quantity-unit pairs in the order d, h, m, s, ms, such as 1h30m")
  let ms = 0n
  for (let i = 0; i < DURATION_UNITS.length; i++) ms += BigInt(match[i + 1] ?? 0) * DURATION_UNITS[i]!
  if (text.startsWith("-")) ms = -ms
  if (!fitsLong(ms)) throw invalid("duration", text, "a duration in milliseconds fits in 64 bits")
  return new Duration(ms)
}

const CONSTRUCTORS: Record<string, (text: string) => Value> = {
  decimal: parseDecimal,
  ip: parseIp,
  datetime: parseDatetime,
  duration: parseDuration,
}

export function callFunction(name: string, args: readonly Value[]): Value {
  const construct = CONSTRUCTORS[name]
  if (!construct) throw new CedarEvaluationError(`unknown extension function ${name}`)
  if (args.length !== 1) throw new CedarEvaluationError(wrongArity(name, 1, args.length))
  return construct(expectKind<string>(args[0]!, "String", name))
}

const ipRange = (ip: IpAddr) => {
  const bits = BigInt(ip.version === 4 ? 32 : 128)
  const host = (1n << (bits - BigInt(ip.prefix))) - 1n
  const network = ip.address & ~host
  return [network, network | host] as const
}

function inRange(ip: IpAddr, range: IpAddr) {
  if (ip.version !== range.version) return false
  const [start, end] = ipRange(ip)
  const [rangeStart, rangeEnd] = ipRange(range)
  return rangeStart <= start && end <= rangeEnd
}

const overflow = (method: string, type: string) =>
  new CedarEvaluationError(`${method} overflows: the ${type} in milliseconds does not fit in 64 bits`)

const checked = (ms: bigint, method: string, type: string) => {
  if (!fitsLong(ms)) throw overflow(method, type)
  return ms
}

type Method = (target: Value, args: readonly Value[], name: string) => Value

const decimalOrder =
  (test: (left: bigint, right: bigint) => boolean): Method =>
  (target, [other], name) =>
    test(expectKind<Decimal>(target, "decimal", name).scaled, expectKind<Decimal>(other!, "decimal", name).scaled)

const ipTest =
  (test: (ip: IpAddr) => boolean): Method =>
  (target, _args, name) =>
    test(expectKind<IpAddr>(target, "ipaddr", name))

const durationIn =
  (unit: bigint): Method =>
  (target, _args, name) =>
    expectKind<Duration>(target, "duration", name).ms / unit

export const EXTENSION_METHODS: ReadonlyMap<string, Method> = new Map<string, Method>([
  ["lessThan", decimalOrder((left, right) => left < right)],
  ["lessThanOrEqual", decimalOrder((left, right) => left <= right)],
  ["greaterThan", decimalOrder((left, right) => left > right)],
  ["greaterThanOrEqual", decimalOrder((left, right) => left >= right)],
  ["isIpv4", ipTest((ip) => ip.version === 4)],
  ["isIpv6", ipTest((ip) => ip.version === 6)],
  [
    "isLoopback",
    ipTest((ip) =>
      ip.version === 4 ? ip.address >> 24n === 127n && ip.prefix >= 8 : ip.address === 1n && ip.prefix >= 128,
    ),
  ],
  [
    "isMulticast",
    ipTest((ip) =>
      ip.version === 4 ? ip.address >> 28n === 0xen && ip.prefix >= 4 : ip.address >> 120n === 0xffn && ip.prefix >= 8,
    ),
  ],
  [
    "isInRange",
    (target, args, name) => {
      const ip = expectKind<IpAddr>(target, "ipaddr", name)
      const ranges = args.map((range) => expectKind<IpAddr>(range, "ipaddr", name))
      return ranges.some((range) => inRange(ip, range))
    },
  ],
  [
    "offset",
    (target, [other], name) => {
      const datetime = expectKind<Datetime>(target, "datetime", name)
      const duration = expectKind<Duration>(other!, "duration", name)
      return new Datetime(checked(datetime.ms + duration.ms, name, "datetime"))
    },
  ],
  [
    "durationSince",
    (target, [other], name) => {
      const datetime = expectKind<Datetime>(target, "datetime", name)
      const since = expectKind<Datetime>(other!, "datetime", name)
      return new Duration(checked(datetime.ms - since.ms, name, "duration"))
    },
  ],
  [
    "toDate",
    (target, _args, name) => {
      const { ms } = expectKind<Datetime>(target, "datetime", name)
      return new Datetime(checked(ms - (((ms % DAY_MS) + DAY_MS) % DAY_MS), name, "datetime"))
    },
  ],
  [
    "toTime",
    (target, _args, name) => {
      const { ms } = expectKind<Datetime>(target, "datetime", name)
      return new Duration(((ms % DAY_MS) + DAY_MS) % DAY_MS)
    },
  ],
  ["toMilliseconds", durationIn(1n)],
  ["toSeconds", durationIn(1000n)],
  ["toMinutes", durationIn(60_000n)],
  ["toHours", durationIn(3_600_000n)],
  ["toDays", durationIn(DAY_MS)],
])

export function compareOrdered(left: Value, right: Value, operator: string): -1 | 0 | 1 {
  const leftKind = kindOf(left)
  const rightKind = kindOf(right)
  let a: bigint
  let b: bigint
  if (leftKind === "Long" && rightKind === "Long") {
    a = left as bigint
    b = right as bigint
  } else if (leftKind === rightKind && (leftKind === "datetime" || leftKind === "duration")) {
    a = (left as Datetime | Duration).ms
    b = (right as Datetime | Duration).ms
  } else {
    const ordered = (kind: ValueKind) => kind === "Long" || kind === "datetime" || kind === "duration"
    const expected = ordered(leftKind) ? leftKind : ordered(rightKind) ? rightKind : "Long, datetime or duration"
    throw typeMismatch(operator, expected, ordered(leftKind) ? right : left)
  }
  return a < b ? -1 : a > b ? 1 : 0
}
