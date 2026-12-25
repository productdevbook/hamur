import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { writeAppKey } from "./app-key.ts"

let root: string
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-app-key-"))
})
afterEach(() => rm(root, { recursive: true, force: true }))

const env = () => readFile(join(root, ".env"), "utf8")

test("creates a missing .env and leaves it alone the second time", async () => {
  const first = writeAppKey(root)
  expect(first.status).toBe("written")
  expect(Buffer.from(first.key!, "base64url")).toHaveLength(32)
  expect(await env()).toBe(`HAMUR_KEY=${first.key}\n`)
  expect(writeAppKey(root)).toEqual({ status: "present", file: join(root, ".env") })
  expect(await env()).toBe(`HAMUR_KEY=${first.key}\n`)
})

test("appends after existing lines, with or without a final newline", async () => {
  await writeFile(join(root, ".env"), "A=1")
  const key = writeAppKey(root).key
  expect(await env()).toBe(`A=1\nHAMUR_KEY=${key}\n`)
})

test("an empty line is filled in place; a commented one does not count", async () => {
  await writeFile(join(root, ".env"), "# HAMUR_KEY=old\nHAMUR_KEY=\nB=2\n")
  const key = writeAppKey(root).key
  expect(await env()).toBe(`# HAMUR_KEY=old\nHAMUR_KEY=${key}\nB=2\n`)
})

test("a value in a CRLF file leaves the whole file unchanged", async () => {
  const source = 'A=1\r\nexport HAMUR_KEY="existing"\r\nB=2\r\n'
  await writeFile(join(root, ".env"), source)
  expect(writeAppKey(root).status).toBe("present")
  expect(await env()).toBe(source)
})

test("filling or appending a key keeps CRLF line endings", async () => {
  for (const source of ["A=1\r\nHAMUR_KEY=\r\n", "A=1\r\n", "A=1\r\nB=2"]) {
    await writeFile(join(root, ".env"), source)
    const { key } = writeAppKey(root)
    const before = source.endsWith("B=2") ? "A=1\r\nB=2\r\n" : "A=1\r\n"
    expect(await env()).toBe(`${before}HAMUR_KEY=${key}\r\n`)
  }
})
