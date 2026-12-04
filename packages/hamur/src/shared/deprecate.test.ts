import { expect, spyOn, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createDeprecate, deprecate, warnOnce } from "./deprecate.ts"

const LINE = "[hamur] deprecated: createError({ statusCode }) is replaced by status (create-error-status-code)"

function recorder(enabled: () => boolean = () => true) {
  const lines: string[] = []
  return { lines, call: createDeprecate({ enabled, write: (line) => void lines.push(line) }) }
}

test("two calls of one id write once, in the documented line", () => {
  const { lines, call } = recorder()
  call("create-error-status-code", "createError({ statusCode }) is replaced by status")
  call("create-error-status-code", "createError({ statusCode }) is replaced by status")
  expect(lines).toEqual([LINE])
})

test("two ids write twice; a second message for an id writes nothing", () => {
  const { lines, call } = recorder()
  call("a-one", "a is replaced by b")
  call("a-two", "c is replaced by d")
  call("a-one", "another message")
  expect(lines).toEqual([
    "[hamur] deprecated: a is replaced by b (a-one)",
    "[hamur] deprecated: c is replaced by d (a-two)",
  ])
})

test("a disabled call writes nothing and leaves the id new", () => {
  let on = false
  const { lines, call } = recorder(() => on)
  call("a-one", "a is replaced by b")
  call("a-one", "a is replaced by b")
  expect(lines).toEqual([])
  on = true
  call("a-one", "a is replaced by b")
  expect(lines).toEqual(["[hamur] deprecated: a is replaced by b (a-one)"])
})

test("the exported deprecate warns through console.warn under bun test and is silent in production", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  const env = process.env.NODE_ENV
  try {
    deprecate("test-warns", "a is replaced by b")
    deprecate("test-warns", "a is replaced by b")
    expect(warn.mock.calls).toEqual([["[hamur] deprecated: a is replaced by b (test-warns)"]])
    process.env.NODE_ENV = "production"
    deprecate("test-silent", "a is replaced by b")
    expect(warn.mock.calls).toHaveLength(1)
  } finally {
    process.env.NODE_ENV = env
    warn.mockRestore()
  }
})

test("warnOnce writes one line per key under bun test through console.warn and is silent in production", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  const env = process.env.NODE_ENV
  try {
    warnOnce("test-once", "first")
    warnOnce("test-once", "second")
    warnOnce("test-other", "third")
    expect(warn.mock.calls).toEqual([["first"], ["third"]])
    process.env.NODE_ENV = "production"
    warnOnce("test-silent", "fourth")
    expect(warn.mock.calls).toHaveLength(2)
  } finally {
    process.env.NODE_ENV = env
    warn.mockRestore()
  }
})

async function built(define: "true" | "false"): Promise<{ code: string; path: string; dir: string }> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-deprecate-"))
  const entry = join(dir, "entry.ts")
  await Bun.write(
    entry,
    [
      `import { deprecate } from ${JSON.stringify(join(import.meta.dir, "deprecate.ts"))};`,
      `for (let i = 0; i < 2; i++) if (import.meta.deprecations !== false) deprecate("built-id", "an old form is replaced by a new one");`,
    ].join("\n"),
  )
  const output = await Bun.build({
    entrypoints: [entry],
    outdir: join(dir, "out"),
    target: "bun",
    define: { "import.meta.deprecations": define },
  })
  expect(output.success).toBe(true)
  const file = output.outputs[0]!
  return { code: await file.text(), path: file.path, dir }
}

test("a production build drops the call and its message; a dev build keeps the message", async () => {
  const off = await built("false")
  const on = await built("true")
  try {
    expect(off.code).not.toContain("an old form is replaced by a new one")
    expect(on.code).toContain("an old form is replaced by a new one")
  } finally {
    await rm(off.dir, { recursive: true, force: true })
    await rm(on.dir, { recursive: true, force: true })
  }
})

test("a built entry with the define true writes the line once for two calls", async () => {
  const on = await built("true")
  try {
    const run = Bun.spawnSync([process.execPath, on.path])
    expect(run.stderr.toString() + run.stdout.toString()).toBe(
      "[hamur] deprecated: an old form is replaced by a new one (built-id)\n",
    )
  } finally {
    await rm(on.dir, { recursive: true, force: true })
  }
})
