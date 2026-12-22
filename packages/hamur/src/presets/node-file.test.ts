import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { answerFile } from "../shared/static.ts"
import { nodeFile } from "./node-file.ts"

let dir: string
let path: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-node-file-"))
  path = join(dir, "asset")
})

afterEach(() => rm(dir, { recursive: true, force: true }))

test("a range across two reads gives a hook and the client the same bytes", async () => {
  const data = Uint8Array.from({ length: 150_000 }, (_, i) => i % 251)
  await writeFile(path, data)
  const response = await answerFile(
    new Request("http://localhost/asset", { headers: { range: "bytes=17-131098" } }),
    { size: data.length, mtimeMs: 0, open: (range) => nodeFile(path, data.length, range) },
    new Headers(),
  )
  expect(response.status).toBe(206)
  expect(response.headers.get("content-length")).toBe("131082")
  const hook = response.clone()
  for (const body of [hook, response]) expect(new Uint8Array(await body.arrayBuffer())).toEqual(data.slice(17, 131099))
})

test("a stale size neither cuts a file short nor exposes bytes past its end", async () => {
  await writeFile(path, "longer")
  expect(await new Response(nodeFile(path, 2)).text()).toBe("longer")
  await writeFile(path, "x")
  const reader = nodeFile(path, 20).getReader()
  const { value } = await reader.read()
  expect(value?.buffer.byteLength).toBe(1)
  expect(new TextDecoder().decode(value)).toBe("x")
  expect((await reader.read()).done).toBe(true)
  await rm(path)
  await expect(nodeFile(path, 1).getReader().read()).rejects.toMatchObject({ code: "ENOENT" })
})

test("a file may be cancelled during open or after a chunk", async () => {
  await writeFile(path, new Uint8Array(300_000))
  await nodeFile(path, 300_000).cancel()
  const reader = nodeFile(path, 300_000).getReader()
  expect((await reader.read()).done).toBe(false)
  await reader.cancel()
  expect((await reader.read()).done).toBe(true)
})
