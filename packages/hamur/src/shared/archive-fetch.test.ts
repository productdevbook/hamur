import { afterEach, expect, test } from "bun:test"
import { ArchiveError, fetchArchive, type ArchiveSource } from "./archive-fetch.ts"

const encoder = new TextEncoder()
const realFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = realFetch
})

interface Entry {
  name: string
  body?: string
  type?: string
  link?: string
  prefix?: string
}

function header({ name, body = "", type = "0", link = "", prefix = "" }: Entry): Uint8Array {
  const block = new Uint8Array(512)
  const put = (text: string, at: number, length: number) => block.set(encoder.encode(text).subarray(0, length), at)
  put(name, 0, 100)
  put("0000644\0", 100, 8)
  put("0000000\0", 108, 8)
  put("0000000\0", 116, 8)
  put(encoder.encode(body).length.toString(8).padStart(11, "0") + "\0", 124, 12)
  put("00000000000\0", 136, 12)
  put("        ", 148, 8)
  put(type, 156, 1)
  put(link, 157, 100)
  put("ustar\0", 257, 6)
  put("00", 263, 2)
  put(prefix, 345, 155)
  let sum = 0
  for (const byte of block) sum += byte
  put(sum.toString(8).padStart(6, "0") + "\0 ", 148, 8)
  return block
}

/** A plain tar written block by block; `end: false` leaves out the end-of-archive blocks. */
function tar(entries: Entry[], end = true): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = []
  for (const entry of entries) {
    const body = encoder.encode(entry.body ?? "")
    parts.push(header(entry), body, new Uint8Array((512 - (body.length % 512)) % 512))
  }
  if (end) parts.push(new Uint8Array(1024))
  return new Uint8Array(Buffer.concat(parts))
}

const pax = (records: Record<string, string>): Entry => {
  const body = Object.entries(records)
    .map(([key, value]) => {
      const line = " " + key + "=" + value + "\n"
      let length = line.length + 1
      while (String(length).length + line.length !== length) length = String(length).length + line.length
      return length + line
    })
    .join("")
  return { name: "PaxHeader", type: "x", body }
}

const plain: ArchiveSource = { url: "https://example.com/t.tar", strip: false, subdir: [], name: "t" }

async function read(bytes: Uint8Array<ArrayBuffer>, source = plain) {
  globalThis.fetch = (async () => new Response(bytes)) as unknown as typeof fetch
  const files = await fetchArchive(source, undefined)
  return Object.fromEntries([...files].map(([path, body]) => [path, new TextDecoder().decode(body)]))
}

async function refusal(bytes: Uint8Array<ArrayBuffer>, source = plain): Promise<[string, string]> {
  try {
    await read(bytes, source)
  } catch (error) {
    if (error instanceof ArchiveError) return [error.problem, error.value]
    throw error
  }
  throw new Error("the archive was accepted")
}

test("the ustar prefix, a pax path and a GNU long name give the entry's path", async () => {
  const long = "deep/" + "d".repeat(120) + "/file.txt"
  expect(
    await read(
      tar([
        { name: "b.txt", prefix: "top/a", body: "one" },
        pax({ path: "pax/named.txt" }),
        { name: "short.txt", body: "two" },
        { name: "././@LongLink", type: "L", body: long + "\0" },
        { name: "cut", body: "three" },
      ]),
    ),
  ).toEqual({
    "top/a/b.txt": "one",
    "pax/named.txt": "two",
    [long]: "three",
  })
})

test("a pax path of ../x overrides a safe name and fails as unsafe", async () => {
  expect(await refusal(tar([pax({ path: "../x" }), { name: "safe.txt", body: "x" }]))).toEqual(["unsafe", "../x"])
})

test("a .git folder in any case is an unsafe path", async () => {
  expect(await refusal(tar([{ name: "x/.git/config", body: "[core]\n\tfsmonitor = touch pwned\n" }]))).toEqual([
    "unsafe",
    "x/.git/config",
  ])
  expect(await refusal(tar([{ name: ".GIT/hooks/pre-commit", body: "#!/bin/sh\n" }]))).toEqual([
    "unsafe",
    ".GIT/hooks/pre-commit",
  ])
  expect(
    await read(
      tar([
        { name: ".github/workflows/ci.yml", body: "on: push\n" },
        { name: ".gitignore", body: "node_modules\n" },
      ]),
    ),
  ).toEqual({ ".github/workflows/ci.yml": "on: push\n", ".gitignore": "node_modules\n" })
})

test("a bad checksum is not a tar file, and a tar without its end blocks or with a short body is truncated", async () => {
  const bytes = tar([{ name: "a.txt", body: "a" }])
  bytes[0] = "b".charCodeAt(0)
  expect(await refusal(bytes)).toEqual(["download", "the archive is not a tar file"])
  expect(await refusal(tar([{ name: "a.txt", body: "a" }], false))).toEqual(["download", "the archive is truncated"])
  const whole = tar([{ name: "a.txt", body: "x".repeat(2000) }], false)
  expect(await refusal(new Uint8Array(whole.subarray(0, 1024)))).toEqual(["download", "the archive is truncated"])
  expect(
    await refusal(new Uint8Array([...tar([{ name: "a.txt", body: "a" }], false), ...new Uint8Array(100)])),
  ).toEqual(["download", "the archive is truncated"])
})

test("a link outside the selected subdir is dropped, one inside it fails", async () => {
  const source: ArchiveSource = {
    url: "https://codeload.github.com/org/mono/tar.gz/HEAD",
    strip: true,
    subdir: ["templates", "site"],
    name: "site",
  }
  const root = [
    { name: "mono-1a2b/CLAUDE.md", type: "2", link: "AGENTS.md" },
    { name: "mono-1a2b/AGENTS.md", body: "# agents\n" },
    { name: "mono-1a2b/dev/null0", type: "3" },
    { name: "mono-1a2b/templates/site/package.json", body: "{}" },
  ]
  expect(await read(tar(root), source)).toEqual({ "package.json": "{}" })
  expect(
    await refusal(
      tar([...root, { name: "mono-1a2b/templates/site/link", type: "1", link: "mono-1a2b/AGENTS.md" }]),
      source,
    ),
  ).toEqual(["link", "mono-1a2b/templates/site/link"])
  expect(await refusal(tar([...root, { name: "mono-1a2b/templates/site/fifo", type: "6" }]), source)).toEqual([
    "special",
    "mono-1a2b/templates/site/fifo",
  ])
})
