import { afterEach, beforeEach, expect, spyOn, test } from "bun:test"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { ensureDevKey } from "./dev-key.ts"
import { diagnostic } from "hamur/kit"

const KEY = /[A-Za-z0-9_-]{43}/
let root: string
let saved: string | undefined
let log: ReturnType<typeof spyOn<Console, "log">>
let warn: ReturnType<typeof spyOn<Console, "warn">>

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-key-"))
  saved = process.env.HAMUR_KEY
  delete process.env.HAMUR_KEY
  log = spyOn(console, "log").mockImplementation(() => {})
  warn = spyOn(console, "warn").mockImplementation(() => {})
})

afterEach(async () => {
  log.mockRestore()
  warn.mockRestore()
  if (saved === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = saved
  await rm(root, { recursive: true, force: true })
})

const env = () => readFile(join(root, ".env"), "utf8")
const warned = () =>
  warn.mock.calls.filter((args) =>
    String(args[0]).includes(
      diagnostic(
        { code: "HAMUR_W5105", message: ".env holds HAMUR_KEY and is not ignored by git; add .env to .gitignore" },
        {},
      ),
    ),
  ).length

test("a line that sets a value counts, with export, spaces or quotes; a comment does not", async () => {
  for (const line of ["export HAMUR_KEY=abc", "HAMUR_KEY = abc", '  HAMUR_KEY="abc"']) {
    await writeFile(join(root, ".env"), `A=1\n${line}\n`)
    ensureDevKey(root)
    expect(await env()).toBe(`A=1\n${line}\n`)
  }
  await writeFile(join(root, ".env"), "# HAMUR_KEY=old\n")
  ensureDevKey(root)
  expect(await env()).toMatch(/^# HAMUR_KEY=old\nHAMUR_KEY=[A-Za-z0-9_-]{43}\n$/)
  expect(warned()).toBe(0)
})

test("an empty placeholder is filled in place, not duplicated", async () => {
  for (const [line, prefix] of [
    ["HAMUR_KEY=", "HAMUR_KEY="],
    ['export HAMUR_KEY = ""', "export HAMUR_KEY ="],
  ] as const) {
    delete process.env.HAMUR_KEY
    await writeFile(join(root, ".env"), `A=1\n${line}\nB=2\n`)
    ensureDevKey(root)
    const text = await env()
    const key = KEY.exec(text.split("\n")[1]!)?.[0]
    expect(text).toBe(`A=1\n${prefix}${key}\nB=2\n`)
    expect(process.env.HAMUR_KEY as string | undefined).toBe(key!)
  }
})

test("a key written to a .env that git does not ignore warns once; an ignored one does not", async () => {
  expect(Bun.spawnSync(["git", "init", "-q"], { cwd: root }).exitCode).toBe(0)
  ensureDevKey(root)
  expect(warned()).toBe(1)

  await rm(join(root, ".env"))
  delete process.env.HAMUR_KEY
  await writeFile(join(root, ".gitignore"), ".env\n")
  ensureDevKey(root)
  expect(await env()).toMatch(/^HAMUR_KEY=[A-Za-z0-9_-]{43}\n$/)
  expect(warned()).toBe(1)
})
