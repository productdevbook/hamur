import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5526 } from "../diagnostics/HAMUR_E5526.ts"
import { HAMUR_E5551 } from "../diagnostics/HAMUR_E5551.ts"
import { HAMUR_E5552 } from "../diagnostics/HAMUR_E5552.ts"
import { HAMUR_E5562 } from "../diagnostics/HAMUR_E5562.ts"
import { HAMUR_E5563 } from "../diagnostics/HAMUR_E5563.ts"
import { HAMUR_E5564 } from "../diagnostics/HAMUR_E5564.ts"
import { HAMUR_E5565 } from "../diagnostics/HAMUR_E5565.ts"
import { HAMUR_E5566 } from "../diagnostics/HAMUR_E5566.ts"
import { HAMUR_E5567 } from "../diagnostics/HAMUR_E5567.ts"
const FIRST_NAMES = [
  "Ada",
  "Alan",
  "Amara",
  "Anders",
  "Beatriz",
  "Bruno",
  "Carla",
  "Chidi",
  "Dara",
  "Diego",
  "Elif",
  "Emil",
  "Farah",
  "Felix",
  "Greta",
  "Hana",
  "Hugo",
  "Ines",
  "Ivan",
  "Jana",
  "Jonas",
  "Kai",
  "Leila",
  "Liam",
  "Maya",
  "Mateo",
  "Nadia",
  "Noah",
  "Olga",
  "Omar",
  "Priya",
  "Quinn",
  "Rosa",
  "Ravi",
  "Sara",
  "Sven",
  "Tara",
  "Theo",
  "Uma",
  "Viktor",
  "Wren",
  "Xavier",
  "Yara",
  "Yusuf",
  "Zoe",
  "Zane",
  "Mira",
  "Luca",
  "Nina",
  "Oscar",
]

const LAST_NAMES = [
  "Almeida",
  "Andersen",
  "Bauer",
  "Bianchi",
  "Castillo",
  "Chen",
  "Dubois",
  "Eriksen",
  "Fischer",
  "Garcia",
  "Haddad",
  "Ivanov",
  "Jensen",
  "Kaya",
  "Kowalski",
  "Larsen",
  "Lopez",
  "Moreau",
  "Nakamura",
  "Novak",
  "Okafor",
  "Petrov",
  "Quist",
  "Rossi",
  "Santos",
  "Silva",
  "Tanaka",
  "Ulrich",
  "Varga",
  "Weber",
  "Yilmaz",
  "Zhang",
  "Brandt",
  "Costa",
  "Demir",
  "Evans",
  "Foster",
  "Grant",
  "Hughes",
  "Iqbal",
  "Jones",
  "Keller",
  "Lindgren",
  "Mendes",
  "Nolan",
  "Ortega",
  "Patel",
  "Reyes",
  "Singh",
  "Walker",
]

const WORDS = [
  "able",
  "acorn",
  "amber",
  "anchor",
  "apple",
  "arrow",
  "autumn",
  "badge",
  "basket",
  "beacon",
  "bridge",
  "bright",
  "brook",
  "candle",
  "canvas",
  "cedar",
  "cherry",
  "cliff",
  "cloud",
  "clover",
  "copper",
  "coral",
  "crystal",
  "dawn",
  "delta",
  "desert",
  "dove",
  "dream",
  "eagle",
  "ember",
  "falcon",
  "feather",
  "field",
  "flint",
  "forest",
  "fox",
  "garden",
  "glacier",
  "granite",
  "harbor",
  "hazel",
  "hill",
  "horizon",
  "island",
  "ivory",
  "jade",
  "jasmine",
  "juniper",
  "kettle",
  "lake",
  "lantern",
  "lemon",
  "lily",
  "maple",
  "meadow",
  "mist",
  "moon",
  "morning",
  "moss",
  "mountain",
  "needle",
  "north",
  "oak",
  "ocean",
  "olive",
  "orchard",
  "paper",
  "pearl",
  "pebble",
  "pine",
  "planet",
  "pond",
  "prairie",
  "quartz",
  "rain",
  "raven",
  "reef",
  "ridge",
  "river",
  "robin",
  "saffron",
  "sage",
  "sand",
  "silver",
  "sky",
  "slate",
  "snow",
  "spark",
  "spring",
  "stone",
  "storm",
  "summer",
  "sun",
  "thistle",
  "thunder",
  "tide",
  "timber",
  "tulip",
  "valley",
  "velvet",
  "violet",
  "water",
  "willow",
  "wind",
  "winter",
  "wolf",
  "yarrow",
  "zephyr",
  "quiet",
  "swift",
]

type Instant = Date | string | number

/** The seeded generator a factory's `make` gets. */
export interface Fake {
  name(): string
  firstName(): string
  lastName(): string
  /** `<word><n>@example.com`, unique per `n`; without `n`, `<word>@example.com`. */
  email(n?: number): string
  word(): string
  words(k: number): string
  sentence(): string
  paragraph(): string
  /** An integer from `min` to `max`, both included. */
  int(min: number, max: number): number
  /** A number from `min` up to, not including, `max`. */
  float(min: number, max: number): number
  /** `true` with probability `p` (default 0.5). */
  bool(p?: number): boolean
  pick<T>(list: readonly T[]): T
  /** A date from `from` to `to`, both included. */
  date(range: { from: Instant; to: Instant }): Date
  uuid(): string
  slug(): string
  url(): string
}

const rotl = (value: number, shift: number) => ((value << shift) | (value >>> (32 - shift))) >>> 0

/** xoshiro128** over a state that splitmix32 fills from `seed`. */
function xoshiro(seed: number): () => number {
  let mix = seed >>> 0
  const split = () => {
    mix = (mix + 0x9e3779b9) >>> 0
    let z = mix
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b)
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35)
    return (z ^ (z >>> 16)) >>> 0
  }
  const state = new Uint32Array([split(), split(), split(), split()])
  return () => {
    const result = Math.imul(rotl(Math.imul(state[1]!, 5), 7), 9) >>> 0
    const shifted = state[1]! << 9
    state[2]! ^= state[0]!
    state[3]! ^= state[1]!
    state[1]! ^= state[2]!
    state[0]! ^= state[3]!
    state[2]! ^= shifted
    state[3] = rotl(state[3]!, 11)
    return result
  }
}

function instant(name: string, value: Instant): number {
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime()
  if (Number.isNaN(time))
    throw new DiagnosticError(HAMUR_E5551, { subject: "fake.date", value: name, expected: "a date" })
  return time
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** The same `seed` gives the same values in the same order. */
export function createFake(seed: number): Fake {
  const next = xoshiro(seed)
  const unit = () => next() / 0x100000000
  const int = (min: number, max: number) => {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) throw new DiagnosticError(HAMUR_E5562, {})
    if (min > max) throw new DiagnosticError(HAMUR_E5563, {})
    return min + Math.floor(unit() * (max - min + 1))
  }
  const pick = <T>(list: readonly T[]): T => {
    if (list.length === 0)
      throw new DiagnosticError(HAMUR_E5552, { subject: "fake.pick", requirement: "a non-empty list" })
    return list[int(0, list.length - 1)]!
  }
  const word = () => pick(WORDS)
  const words = (k: number) => {
    if (!Number.isSafeInteger(k) || k < 1)
      throw new DiagnosticError(HAMUR_E5526, { subject: "fake.words k", expected: "an integer from 1" })
    return Array.from({ length: k }, word).join(" ")
  }
  const sentence = () => `${capitalize(words(int(5, 10)))}.`
  const slug = () => words(3).replaceAll(" ", "-")
  const hex = (digits: number) => Array.from({ length: digits }, () => int(0, 15).toString(16)).join("")
  return {
    name: () => `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    firstName: () => pick(FIRST_NAMES),
    lastName: () => pick(LAST_NAMES),
    email: (n) => `${word()}${n ?? ""}@example.com`,
    word,
    words,
    sentence,
    paragraph: () => Array.from({ length: int(3, 6) }, sentence).join(" "),
    int,
    float(min, max) {
      if (!Number.isFinite(min) || !Number.isFinite(max)) throw new DiagnosticError(HAMUR_E5564, {})
      if (min > max) throw new DiagnosticError(HAMUR_E5565, {})
      return min + unit() * (max - min)
    },
    bool: (p = 0.5) => unit() < p,
    pick,
    date(range) {
      const from = instant("from", range.from)
      const to = instant("to", range.to)
      if (from > to) throw new DiagnosticError(HAMUR_E5566, {})
      return new Date(from + Math.floor(unit() * (to - from + 1)))
    },
    uuid: () => `${hex(8)}-${hex(4)}-4${hex(3)}-${pick(["8", "9", "a", "b"])}${hex(3)}-${hex(12)}`,
    slug,
    url: () => `https://example.com/${slug()}`,
  }
}

const SEED_ENV = "HAMUR_FAKE_SEED"

/** `HAMUR_FAKE_SEED` or 1. */
export function fakeSeed(): number {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
  const text = env?.[SEED_ENV]
  if (text === undefined || text === "") return 1
  const seed = Number(text)
  if (!Number.isSafeInteger(seed))
    throw new DiagnosticError(HAMUR_E5567, { subject: SEED_ENV, expected: "an integer", shown: JSON.stringify(text) })
  return seed
}

/** One 32-bit seed per factory, so a table's rows do not depend on which other factories ran first. */
export function seedOf(seed: number, key: string): number {
  let hash = (seed ^ 0x811c9dc5) >>> 0
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193) >>> 0
  return hash
}
