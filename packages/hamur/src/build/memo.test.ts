import { afterEach, expect, test } from "bun:test"
import { renameSync, writeFileSync } from "node:fs"
import { mkdir, mkdtemp, readdir, rm, stat, truncate, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { COMPRESS_STEP, compressPublic } from "../presets/compress.ts"
import { keyAndGzip, SIZE_MEMO_VERSION } from "./gzip-sizes.ts"
import { MINIFY_STEP, minifyFile, withoutTrailer } from "./chunks.ts"
import { createContentMemo, encodeEntry, memoKey, type ContentMemoOptions, type MemoStep } from "./memo.ts"
import { replaceFile } from "../server/storage/replace-file.ts"
import { createTrace } from "./trace.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function scratch(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-memo-"))
  dirs.push(dir)
  return dir
}

const sha256 = (bytes: string | Uint8Array) => new Bun.CryptoHasher("sha256").update(bytes).digest("hex")
const encode = (text: string) => new TextEncoder().encode(text)
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes)

function memoIn(root: string, extra: Partial<ContentMemoOptions> = {}) {
  const lines: string[] = []
  const warnings: string[] = []
  const memo = createContentMemo({
    dir: join(root, "build/memo"),
    from: root,
    debug: (line) => lines.push(line),
    warn: (line) => warnings.push(line),
    ...extra,
  })
  return { memo, lines, warnings }
}

const entryFile = (root: string, step: MemoStep["name"], key: string) =>
  join(root, "build/memo", step, key.slice(0, 2), key)

test("the key separates where the inputs split, the options, Bun and the step's version", () => {
  const key = memoKey(MINIFY_STEP, { maps: false }, ["ab", "c"])
  expect(key).toMatch(/^[0-9a-f]{32}$/)
  expect(memoKey(MINIFY_STEP, { maps: false }, ["ab", "c"])).toBe(key)
  expect(memoKey(MINIFY_STEP, { maps: false }, [encode("ab"), encode("c")])).toBe(key)
  expect(memoKey(MINIFY_STEP, { maps: false }, ["a", "bc"])).not.toBe(key)
  expect(memoKey(MINIFY_STEP, { maps: true }, ["ab", "c"])).not.toBe(key)
  expect(memoKey(MINIFY_STEP, { maps: false }, ["ab", "c"], "0.0.0+other")).not.toBe(key)
  expect(memoKey({ name: "minify", version: MINIFY_STEP.version + 1 }, { maps: false }, ["ab", "c"])).not.toBe(key)
  expect(memoKey(COMPRESS_STEP, { maps: false }, ["ab", "c"])).not.toBe(key)
})

// A step that returns other bytes for the same input needs a new version; these pairs fail until it has one.
test("each step's version and the hash of its result for a fixed input", async () => {
  const dir = await scratch()
  const js = `export function greet(name) {\n  const message = "hello " + name;\n  return message.toUpperCase();\n}\n`
  const text = "the content memo keeps a result by the hash of what it reads\n".repeat(40)

  expect(MINIFY_STEP.version).toBe(1)
  const minified = await minifyFile(join(dir, "a.js"), js, true, false)
  expect(sha256(withoutTrailer(minified.code))).toBe("5fb22c3834ad077f4c5ba421b13943ec5ad4363c1217c23a673ae4a050e3717b")

  expect(COMPRESS_STEP.version).toBe(1)
  await writeFile(join(dir, "page.txt"), text)
  await compressPublic(dir, true)
  const variant = async (suffix: string) => sha256(await Bun.file(join(dir, `page.txt${suffix}`)).bytes())
  expect(SIZE_MEMO_VERSION).toBe(1)
  expect({
    br: await variant(".br"),
    zst: await variant(".zst"),
    gz: await variant(".gz"),
    gzip: (await keyAndGzip(join(dir, "page.txt"), new Map())).gzip,
  }).toEqual({
    br: "c4e27f0f34d2615e9e5de13f2974125e7a65ebdd9bdefe1b9d37c9cc3aac22c1",
    zst: "4372e8e7ae31ba89ba5c6dd05e078e092d9f27a938c5674a75970cffb9ecf0a2",
    gz: "2207c49b5cbb2be595820bb27e7a3b70006ec25f996c55b430825004b628a08a",
    gzip: 100,
  })
}, 30_000)

test("an entry written and read back gives the same parts, and a missing one is a miss", async () => {
  const root = await scratch()
  const { memo, lines } = memoIn(root)
  const key = memoKey(MINIFY_STEP, {}, ["body"])
  expect(await memo.get(MINIFY_STEP, key)).toBeUndefined()
  await memo.set(MINIFY_STEP, key, { parts: [encode("minified"), encode("AAAA"), encode("[]")] })
  const found = await memo.get(MINIFY_STEP, key)
  expect(found!.parts.map(decode)).toEqual(["minified", "AAAA", "[]"])
  expect(found!.smaller).toBeUndefined()

  const other = memoKey(COMPRESS_STEP, {}, ["file"])
  await memo.set(COMPRESS_STEP, other, { parts: [], smaller: false })
  expect(await memo.get(COMPRESS_STEP, other)).toEqual({ parts: [], smaller: false })

  const text = await Bun.file(entryFile(root, "minify", key)).text()
  expect(text.split("\n")[0]).toBe("hamur-memo 1")
  expect(JSON.parse(text.split("\n")[1]!)).toMatchObject({ step: "minify", version: 1, key })
  expect(memo.counts("minify")).toEqual({ hits: 1, misses: 1 })
  expect(memo.counts("compress")).toEqual({ hits: 1, misses: 0 })
  expect(lines).toEqual([])
})

test("each damaged form is a miss with its debug line, and is removed", async () => {
  const root = await scratch()
  const { memo, lines } = memoIn(root)
  const parts = [encode("minified body"), encode("AAAA")]
  const damaged: Array<[string, (key: string, file: string) => Promise<void>]> = [
    ["has no header", (_, file) => writeFile(file, "not an entry")],
    [
      "is of another step or version",
      (key, file) => writeFile(file, encodeEntry({ name: "minify", version: 2 }, key, { parts })),
    ],
    [
      "holds another key",
      (_, file) => writeFile(file, encodeEntry(MINIFY_STEP, memoKey(MINIFY_STEP, {}, ["other"]), { parts })),
    ],
    ["is cut short", async (_, file) => truncate(file, (await stat(file)).size - 1)],
    [
      "fails its checksum",
      async (_, file) => {
        const bytes = await Bun.file(file).bytes()
        bytes[bytes.length - 1] = bytes[bytes.length - 1]! ^ 1
        await writeFile(file, bytes)
      },
    ],
  ]
  for (const [reason, damage] of damaged) {
    const key = memoKey(MINIFY_STEP, {}, [reason])
    const file = entryFile(root, "minify", key)
    await memo.set(MINIFY_STEP, key, { parts })
    await damage(key, file)
    expect(await memo.get(MINIFY_STEP, key)).toBeUndefined()
    expect(lines.at(-1)).toBe(`Memo: build/memo/minify/${key.slice(0, 2)}/${key} ${reason}; computed again`)
    expect(await Bun.file(file).exists()).toBe(false)
  }
  expect(lines).toHaveLength(damaged.length)
})

test("a hit on an entry older than an hour touches it", async () => {
  const root = await scratch()
  const { memo } = memoIn(root)
  const key = memoKey(MINIFY_STEP, {}, ["old"])
  await memo.set(MINIFY_STEP, key, { parts: [encode("x")] })
  const file = entryFile(root, "minify", key)
  const old = new Date(Date.now() - 2 * 60 * 60 * 1000)
  await utimes(file, old, old)
  await memo.get(MINIFY_STEP, key)
  expect((await stat(file)).mtimeMs).toBeGreaterThan(Date.now() - 60_000)
})

async function aged(root: string, ages: number[], started: number) {
  const { memo } = memoIn(root)
  const files: string[] = []
  for (const [i, age] of ages.entries()) {
    const key = memoKey(COMPRESS_STEP, {}, [String(i)])
    await memo.set(COMPRESS_STEP, key, { parts: [new Uint8Array(1000).fill(i)] })
    const file = entryFile(root, "compress", key)
    const time = new Date(started - age)
    await utimes(file, time, time)
    files.push(file)
  }
  const sizes = await Promise.all(files.map(async (file) => (await stat(file)).size))
  await writeFile(join(root, "build/memo/usage.json"), JSON.stringify({ bytes: 1e12 }))
  return { files, sizes }
}

const HOUR = 60 * 60 * 1000

test("eviction removes the oldest entries first and stops at the floor", async () => {
  const root = await scratch()
  const started = Date.now()
  const { files, sizes } = await aged(root, [4 * HOUR, HOUR, 3 * HOUR, 2 * HOUR], started)
  const floor = sizes[1]! + sizes[3]!
  const { memo } = memoIn(root, { started, limit: floor + 1, floor })
  const trace = createTrace()
  await memo.finish(trace)
  expect(await Promise.all(files.map((file) => Bun.file(file).exists()))).toEqual([false, true, false, true])
  expect(await Bun.file(join(root, "build/memo/usage.json")).json()).toEqual({ bytes: floor })
  expect(trace.events().find((event) => event.name === "memo-evict")!.args).toEqual({ removed: 2, bytes: floor })
})

test("eviction never removes an entry touched since the build started", async () => {
  const root = await scratch()
  const started = Date.now() - 10_000
  const { files, sizes } = await aged(root, [2 * HOUR, HOUR, -5000], started)
  const { memo } = memoIn(root, { started, limit: 1, floor: 0 })
  await memo.finish()
  expect(await Promise.all(files.map((file) => Bun.file(file).exists()))).toEqual([false, false, true])
  expect(await Bun.file(join(root, "build/memo/usage.json")).json()).toEqual({ bytes: sizes[2] })
})

test("eviction keeps an entry this build read, though a hit under an hour old leaves its mtime", async () => {
  const root = await scratch()
  const started = Date.now()
  const { files } = await aged(root, [2 * HOUR, HOUR / 2], started)
  const { memo } = memoIn(root, { started, limit: 1, floor: 0 })
  expect(await memo.get(COMPRESS_STEP, memoKey(COMPRESS_STEP, {}, ["1"]))).toBeDefined()
  await memo.finish()
  expect(await Promise.all(files.map((file) => Bun.file(file).exists()))).toEqual([false, true])
})

test("a second build of one memo starts its boundary at the first build's finish", async () => {
  const root = await scratch()
  const started = Date.now() - 10_000
  const { memo } = memoIn(root, { started, limit: 1, floor: 0 })
  await memo.finish()
  const { files } = await aged(root, [5000], Date.now())
  await memo.finish()
  expect(await Bun.file(files[0]!).exists()).toBe(false)
})

test("a build under the limit adds what it wrote to usage.json and runs no eviction", async () => {
  const root = await scratch()
  const { memo } = memoIn(root)
  await memo.set(MINIFY_STEP, memoKey(MINIFY_STEP, {}, ["a"]), { parts: [encode("a")] })
  const trace = createTrace()
  await memo.finish(trace)
  const { bytes } = (await Bun.file(join(root, "build/memo/usage.json")).json()) as { bytes: number }
  expect(bytes).toBeGreaterThan(0)
  expect(trace.events().some((event) => event.name === "memo-evict")).toBe(false)
})

test("two processes storing one key leave one whole entry and no temporary file", async () => {
  const root = await scratch()
  const key = memoKey(MINIFY_STEP, {}, ["shared"])
  const script = join(root, "store.ts")
  await writeFile(
    script,
    `import { createContentMemo } from ${JSON.stringify(join(import.meta.dir, "memo.ts"))}
const memo = createContentMemo({ dir: ${JSON.stringify(join(root, "build/memo"))}, from: ${JSON.stringify(root)} })
const parts = [new TextEncoder().encode("x".repeat(100_000))]
for (let i = 0; i < 100; i++) await memo.set({ name: "minify", version: 1 }, ${JSON.stringify(key)}, { parts })
`,
  )
  const run = () => Bun.spawn([process.execPath, script], { stdout: "pipe", stderr: "pipe" }).exited
  expect(await Promise.all([run(), run()])).toEqual([0, 0])
  expect(await readdir(join(root, "build/memo/minify", key.slice(0, 2)))).toEqual([key])
  const { memo, lines } = memoIn(root)
  expect(decode((await memo.get(MINIFY_STEP, key))!.parts[0]!)).toBe("x".repeat(100_000))
  expect(lines).toEqual([])
}, 30_000)

test("a failing write warns once and the build goes on", async () => {
  const root = await scratch()
  await mkdir(join(root, "build"), { recursive: true })
  await writeFile(join(root, "build/memo"), "a file where the directory goes")
  const { memo, warnings } = memoIn(root)
  await memo.set(MINIFY_STEP, memoKey(MINIFY_STEP, {}, ["a"]), { parts: [encode("a")] })
  await memo.set(MINIFY_STEP, memoKey(MINIFY_STEP, {}, ["b"]), { parts: [encode("b")] })
  await memo.finish()
  expect(warnings).toHaveLength(1)
  expect(warnings[0]).toStartWith("Memo: not stored (")
})

test("on Windows an entry whose rename is refused is written in place, stays readable and warns of nothing", async () => {
  const root = await scratch()
  const held = Object.assign(new Error("EPERM: operation not permitted, rename"), { code: "EPERM" })
  const refused: string[] = []
  const replace = (from: string, to: string, data: Uint8Array) =>
    replaceFile(from, to, data, "win32", {
      rename: (source, target) => {
        refused.push(target)
        throw held
      },
      write: (target, contents) => writeFileSync(target, contents),
      remove: (target) => void rm(target, { force: true }),
      wait: async () => {},
    })
  const { memo, warnings } = memoIn(root, { replace })
  const key = memoKey(MINIFY_STEP, {}, ["a"])
  await memo.set(MINIFY_STEP, key, { parts: [encode("a")] })
  expect(refused.length).toBeGreaterThan(0)
  expect(decode((await memo.get(MINIFY_STEP, key))!.parts[0]!)).toBe("a")
  expect(warnings).toEqual([])
})

test("a rename that works leaves the entry at its key", async () => {
  const root = await scratch()
  const { memo } = memoIn(root, { replace: async (from, to) => renameSync(from, to) })
  const key = memoKey(MINIFY_STEP, {}, ["b"])
  await memo.set(MINIFY_STEP, key, { parts: [encode("b")] })
  expect(await readdir(join(root, "build/memo/minify", key.slice(0, 2)))).toEqual([key])
})
