import { test } from "bun:test"
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join, relative } from "node:path"

/** The draws a generator makes. Each one is recorded, so a failing input shrinks by replaying fewer and smaller draws. */
export interface Random {
  /** An integer from `min` to `max`, both included; shrinks toward `min`. */
  int(min: number, max: number): number
  bool(): boolean
  /** Shrinks toward the first item. */
  pick<T>(items: readonly T[]): T
  /** At most `maxLength` characters, each one of `alphabet`: its code points, or the strings of a list. */
  string(alphabet: string | readonly string[], maxLength: number): string
  array<T>(maxLength: number, make: (random: Random) => T): T[]
}

export interface FuzzTarget<T> {
  /** Generated inputs after the corpus; `HAMUR_FUZZ_RUNS` overrides it, default 500. */
  runs?: number
  /** `HAMUR_FUZZ_SEED` overrides it; default, a hash of the target's name. */
  seed?: number
  /** A JSON value, so that a failing input can be written to the corpus. */
  generate(random: Random): T
  /** Throws, or rejects, when `input` breaks the property. */
  check(input: T): unknown
}

/** An input that takes longer, or grows the process by more, fails like a throw. */
const TIME_BOUND = 2_000
const MEMORY_BOUND = 512 * 1024 * 1024
const DEFAULT_RUNS = 500
const SHRINK_BUDGET = 60_000
const REPO = join(import.meta.dir, "../..")
const CORPUS = join(REPO, "tests/fuzz/corpus")
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

type Failure = { kind: "throw"; error: unknown } | { kind: "time"; ms: number } | { kind: "memory"; bytes: number }

class Choices implements Random {
  readonly drawn: number[] = []

  constructor(private readonly draw: () => number) {}

  private choose(span: number): number {
    if (!Number.isSafeInteger(span) || span < 1 || span > 2 ** 32) throw new RangeError(`cannot choose among ${span}`)
    const value = this.draw() % span
    this.drawn.push(value)
    return value
  }

  int(min: number, max: number): number {
    return max <= min ? min : min + this.choose(max - min + 1)
  }

  bool(): boolean {
    return this.choose(2) === 1
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError("cannot pick from an empty list")
    return items[this.choose(items.length)]!
  }

  string(alphabet: string | readonly string[], maxLength: number): string {
    const chars = typeof alphabet === "string" ? [...alphabet] : alphabet
    let out = ""
    for (let length = this.int(0, maxLength); length > 0; length--) out += this.pick(chars)
    return out
  }

  array<T>(maxLength: number, make: (random: Random) => T): T[] {
    return Array.from({ length: this.int(0, maxLength) }, () => make(this))
  }
}

/** mulberry32: a 32-bit generator, enough for test input and the same on every platform. */
function generator(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return (t ^ (t >>> 14)) >>> 0
  }
}

const runSeed = (seed: number, run: number) => (seed ^ Math.imul(run + 1, 0x9e3779b9)) >>> 0

function replay(choices: readonly number[]): Choices {
  let at = 0
  return new Choices(() => choices[at++] ?? 0)
}

function fromEnv(name: string): number | undefined {
  const value = process.env[name]
  if (value === undefined || value === "") return undefined
  const number = Number(value)
  if (!Number.isSafeInteger(number) || number < 0) throw new Error(`${name} must be a whole number, got "${value}"`)
  return number
}

async function attempt<T>(check: (input: T) => unknown, input: T): Promise<Failure | undefined> {
  const rss = process.memoryUsage.rss()
  const start = performance.now()
  try {
    await check(input)
  } catch (error) {
    return { kind: "throw", error }
  }
  const ms = performance.now() - start
  if (ms > TIME_BOUND) return { kind: "time", ms }
  const bytes = process.memoryUsage.rss() - rss
  if (bytes > MEMORY_BOUND) return { kind: "memory", bytes }
  return undefined
}

const nameOf = (error: unknown) => (error instanceof Error ? error.name : typeof error)
function same(a: Failure, b: Failure): boolean {
  if (a.kind === "throw" && b.kind === "throw") return nameOf(a.error) === nameOf(b.error)
  return a.kind === b.kind
}

/** Shorter first, then smaller draws: each accepted candidate is smaller, so shrinking ends. */
function smaller(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return a.length < b.length
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! < b[i]!
  return false
}

async function shrink<T>(
  target: FuzzTarget<T>,
  first: { choices: number[]; input: T; failure: Failure },
): Promise<{ input: T; failure: Failure; steps: number }> {
  const deadline = performance.now() + SHRINK_BUDGET
  let best = first
  let steps = 0
  const accept = async (candidate: number[]): Promise<boolean> => {
    if (performance.now() > deadline) return false
    const random = replay(candidate)
    let input: T
    try {
      input = target.generate(random)
    } catch {
      return false
    }
    if (!smaller(random.drawn, best.choices)) return false
    const failure = await attempt(target.check, input)
    if (!failure || !same(failure, first.failure)) return false
    best = { choices: random.drawn, input, failure }
    steps++
    return true
  }
  for (let progress = true; progress && performance.now() < deadline;) {
    progress = false
    for (let at = 0; at < best.choices.length; at++) {
      const value = best.choices[at]!
      for (const lower of new Set([0, value >> 1, value - 1])) {
        if (lower < 0 || lower >= value) continue
        if (await accept(best.choices.with(at, lower))) {
          progress = true
          break
        }
      }
    }
    for (let size = 2 ** Math.floor(Math.log2(Math.max(1, best.choices.length / 2))); size >= 1; size >>= 1) {
      for (let at = best.choices.length - size; at >= 0; at -= size) {
        if (await accept([...best.choices.slice(0, at), ...best.choices.slice(at + size)])) progress = true
      }
    }
  }
  return { input: best.input, failure: best.failure, steps }
}

function describe(failure: Failure): string {
  if (failure.kind === "time") return `took ${Math.round(failure.ms)} ms, over the bound of ${TIME_BOUND} ms`
  if (failure.kind === "memory")
    return `grew the process by ${Math.round(failure.bytes / 2 ** 20)} MiB, over the bound of ${MEMORY_BOUND / 2 ** 20} MiB`
  const { error } = failure
  return error instanceof Error ? (error.stack ?? `${error.name}: ${error.message}`) : `threw ${String(error)}`
}

function preview(input: unknown): string {
  const json = JSON.stringify(input)
  return json.length > 400 ? `${json.slice(0, 400)}… (${json.length} characters)` : json
}

/**
 * A fuzz target on `bun:test`: every file of `tests/fuzz/corpus/<name>/` is checked first, then `runs` generated inputs
 * of `seed`. A failing input is shrunk and written to the corpus, and the error names the seed that found it.
 */
export function fuzz<T>(name: string, target: FuzzTarget<T>): void {
  if (!NAME.test(name)) throw new Error(`fuzz target name "${name}" must be kebab case`)
  const runs = fromEnv("HAMUR_FUZZ_RUNS") ?? target.runs ?? DEFAULT_RUNS
  const seed = fromEnv("HAMUR_FUZZ_SEED") ?? target.seed ?? Bun.hash.crc32(name)
  const folder = join(CORPUS, name)
  const shown = (file: string) => relative(REPO, file).replaceAll("\\", "/")

  const save = (input: T): string => {
    const json = JSON.stringify(input)
    const path = join(folder, `${Bun.hash(json).toString(16)}.json`)
    mkdirSync(folder, { recursive: true })
    writeFileSync(path, `${json}\n`)
    return path
  }
  // A run that never returns, or kills the process, leaves this file naming it.
  const inFlight = join(folder, ".in-flight.json")

  test(
    name,
    async () => {
      if (existsSync(inFlight)) {
        const left = JSON.parse(readFileSync(inFlight, "utf8")) as { seed: number; run: number }
        rmSync(inFlight)
        const path = save(target.generate(new Choices(generator(runSeed(left.seed, left.run)))))
        throw new Error(
          `fuzz "${name}": run ${left.run + 1} of seed ${left.seed} never finished in the last test run, so it hung or crashed; its input is written to ${shown(path)}, which runs first from now on`,
        )
      }
      const files = existsSync(folder)
        ? readdirSync(folder)
            .filter((file) => file.endsWith(".json") && !file.startsWith("."))
            .sort()
        : []
      for (const file of files) {
        const path = join(folder, file)
        const failure = await attempt(target.check, JSON.parse(readFileSync(path, "utf8")) as T)
        if (failure) throw new Error(`fuzz "${name}": the corpus file ${shown(path)} fails: ${describe(failure)}`)
      }

      mkdirSync(folder, { recursive: true })
      try {
        for (let run = 0; run < runs; run++) {
          writeFileSync(inFlight, JSON.stringify({ seed, run }))
          const random = new Choices(generator(runSeed(seed, run)))
          const input = target.generate(random)
          const failure = await attempt(target.check, input)
          if (!failure) continue
          const shrunk = await shrink(target, { choices: random.drawn, input, failure })
          const path = save(shrunk.input)
          throw new Error(
            [
              `fuzz "${name}" failed on run ${run + 1} of ${runs}, seed ${seed}; rerun it with HAMUR_FUZZ_SEED=${seed}.`,
              `The input, shrunk in ${shrunk.steps} steps, is written to ${shown(path)}:`,
              preview(shrunk.input),
              describe(shrunk.failure),
            ].join("\n"),
          )
        }
      } finally {
        rmSync(inFlight, { force: true })
      }
    },
    { timeout: runs * 20 + SHRINK_BUDGET + 30_000 },
  )
}
