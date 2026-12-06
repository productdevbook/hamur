import { expect, test } from "bun:test"
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { contentKey, createSizeMeter, SIZE_MEMO_VERSION, type SizeMeterOptions } from "./gzip-sizes.ts"

async function scratch<T>(run: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-gzip-"))
  try {
    return await run(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

const BUN = "1.4.5+abc"
const decode = new TextDecoder()

function counted() {
  const gzipped: string[] = []
  return {
    gzipped,
    gzip: (bytes: Uint8Array) => {
      gzipped.push(decode.decode(bytes))
      return bytes.length + 1
    },
  }
}

function meterOf(dir: string, extra: Partial<SizeMeterOptions> = {}) {
  const lines: string[] = []
  const warnings: string[] = []
  const meter = createSizeMeter({
    file: join(dir, "memo/sizes.json"),
    bun: BUN,
    debug: (line) => lines.push(line),
    warn: (line) => warnings.push(line),
    ...extra,
  })
  return { meter, lines, warnings }
}

async function files(dir: string, contents: Record<string, string>): Promise<string[]> {
  const paths: string[] = []
  for (const [name, text] of Object.entries(contents)) {
    const path = join(dir, name)
    await writeFile(path, text)
    paths.push(path)
  }
  return paths
}

test("two paths of the same bytes are gzipped once", () =>
  scratch(async (dir) => {
    const { gzipped, gzip } = counted()
    const { meter } = meterOf(dir, { gzip })
    const paths = await files(dir, { "a.js": "same", "b.js": "same", "c.js": "other" })
    expect(await meter.gzip(paths)).toEqual([5, 5, 6])
    expect(gzipped).toEqual(["same", "other"])
    expect(meter.gzipped).toBe(2)
  }))

test("a file measured earlier in the build is not read again, and a changed byte is gzipped again", () =>
  scratch(async (dir) => {
    const { gzipped, gzip } = counted()
    const { meter } = meterOf(dir, { gzip })
    const [path] = await files(dir, { "a.js": "one" })
    await meter.gzip([path!])
    await meter.gzip([path!])
    expect(gzipped).toEqual(["one"])
    await writeFile(path!, "two!")
    expect(await meter.gzip([path!])).toEqual([5])
    expect(gzipped).toEqual(["one", "two!"])
  }))

test("a stored memo serves the next build, and a changed file is gzipped again", () =>
  scratch(async (dir) => {
    const first = counted()
    const one = meterOf(dir, { gzip: first.gzip })
    const paths = await files(dir, { "a.js": "alpha", "b.js": "beta" })
    await one.meter.gzip(paths)
    await one.meter.save()
    expect(one.lines).toEqual([expect.stringContaining("is missing; every file is measured")])

    const second = counted()
    const two = meterOf(dir, { gzip: second.gzip })
    await writeFile(paths[1]!, "gamma")
    expect(await two.meter.gzip(paths)).toEqual([6, 6])
    expect(second.gzipped).toEqual(["gamma"])
    expect(two.lines).toEqual([])
  }))

test("a memo of another bun or version, or one that is not JSON, measures every file and logs its line", () =>
  scratch(async (dir) => {
    const [path] = await files(dir, { "a.js": "alpha" })
    const memo = join(dir, "memo/sizes.json")
    await mkdir(join(dir, "memo"))
    const cases: [string, string][] = [
      [JSON.stringify({ version: SIZE_MEMO_VERSION, bun: "1.0.0+old", gzip: {} }), "was written by bun 1.0.0+old"],
      [JSON.stringify({ version: 99, bun: BUN, gzip: {} }), "is of another version"],
      ["{ nope", "is not JSON"],
    ]
    for (const [text, reason] of cases) {
      await writeFile(memo, text)
      const { gzipped, gzip } = counted()
      const { meter, lines } = meterOf(dir, { gzip })
      await meter.gzip([path!])
      expect(gzipped).toEqual(["alpha"])
      expect(lines).toEqual([`Size memo: ${memo} ${reason}; every file is measured`])
    }
  }))

test("the written file holds this build's entries first and stops at the limit", () =>
  scratch(async (dir) => {
    const memo = join(dir, "memo/sizes.json")
    await mkdir(join(dir, "memo"))
    const key = (text: string) => contentKey(new TextEncoder().encode(text))
    const stored = { [key("old1")]: 1, [key("old2")]: 2, [key("a")]: 9 }
    await writeFile(memo, JSON.stringify({ version: SIZE_MEMO_VERSION, bun: BUN, gzip: stored }))
    const { gzip } = counted()
    const { meter } = meterOf(dir, { gzip, limit: 3 })
    const paths = await files(dir, { "a.js": "a", "b.js": "bb" })
    await meter.gzip(paths)
    await meter.save()
    const written = (await Bun.file(memo).json()) as { gzip: Record<string, number> }
    expect(Object.entries(written.gzip)).toEqual([
      [key("a"), 9],
      [key("bb"), 3],
      [key("old1"), 1],
    ])
  }))

test("a write that fails warns and keeps the sizes", () =>
  scratch(async (dir) => {
    const { gzip } = counted()
    const blocked = join(dir, "blocked")
    await mkdir(blocked)
    const { meter, warnings } = meterOf(dir, { gzip, file: join(blocked, "memo/sizes.json") })
    const paths = await files(dir, { "a.js": "a" })
    await meter.gzip(paths)
    await chmod(blocked, 0o500)
    await meter.save()
    await chmod(blocked, 0o700)
    if (process.getuid?.() !== 0) expect(warnings).toEqual([expect.stringMatching(/^Size memo: not stored \(.+\)$/)])
  }))

test("pooled sizes equal the main-thread sizes, in order", () =>
  scratch(async (dir) => {
    const contents: Record<string, string> = {}
    for (let i = 0; i < 300; i++) contents[`f${i}.txt`] = `file ${i % 40} `.repeat((i % 40) * 7 + 1)
    const paths = await files(dir, contents)
    const expected = paths.map((_, i) => Bun.gzipSync(new TextEncoder().encode(contents[`f${i}.txt`]!)).length)
    const { meter } = meterOf(dir, { threshold: 0 })
    expect(await meter.gzip(paths)).toEqual(expected)
    await meter.save()
    const again = meterOf(dir, { threshold: 0 })
    expect(await again.meter.gzip(paths)).toEqual(expected)
    expect(again.meter.gzipped).toBe(0)
  }))

test("a missing file rejects", () =>
  scratch(async (dir) => {
    const { meter } = meterOf(dir)
    await expect(meter.gzip([join(dir, "missing")])).rejects.toThrow()
  }))
