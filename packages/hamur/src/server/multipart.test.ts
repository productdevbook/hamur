import { diagnostic } from "../shared/diagnostic-link.ts"
import { afterAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { FormDataOptions } from "../app/action.ts"
import { readBodyBytes } from "./body.ts"
import { createEvent } from "./event.ts"
import { multipartOf, readMultipart } from "./multipart.ts"
import { fsDriver } from "./storage/drivers/fs.ts"
import { createStorage } from "./storage/index.ts"

const B = "----hamurBoundary7MA4YWxk"
const TYPE = `multipart/form-data; boundary=${B}`
const encoder = new TextEncoder()
const MiB = 1024 * 1024

type Part = { name: string; value: string | Uint8Array; filename?: string; type?: string; headers?: string }

function body(parts: Part[], { close = true, boundary = B } = {}): Uint8Array {
  const pieces: Uint8Array[] = []
  for (const part of parts) {
    const disposition =
      part.headers ??
      `Content-Disposition: form-data; name="${part.name}"${part.filename !== undefined ? `; filename="${part.filename}"` : ""}${part.type ? `\r\nContent-Type: ${part.type}` : ""}`
    pieces.push(encoder.encode(`--${boundary}\r\n${disposition}\r\n\r\n`))
    pieces.push(typeof part.value === "string" ? encoder.encode(part.value) : part.value)
    pieces.push(encoder.encode("\r\n"))
  }
  if (close) pieces.push(encoder.encode(`--${boundary}--\r\n`))
  return concat(pieces)
}

function concat(pieces: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0))
  let offset = 0
  for (const piece of pieces) {
    out.set(piece, offset)
    offset += piece.length
  }
  return out
}

/** A stream of `bytes` cut at `cuts`, pulled one chunk at a time; `pulled()` is how many bytes left it. */
function chunked(bytes: Uint8Array, cuts: number[]) {
  const edges = [0, ...cuts, bytes.length]
  let next = 0
  let pulled = 0
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (next >= edges.length - 1) return controller.close()
        const chunk = bytes.slice(edges[next], edges[next + 1])
        next++
        pulled += chunk.length
        controller.enqueue(chunk)
      },
    },
    { highWaterMark: 0 },
  )
  return { stream, pulled: () => pulled }
}

const eventOf = (data: BodyInit | null, type = TYPE, headers: Record<string, string> = {}, maxBodySize?: number) =>
  createEvent(
    new Request("http://localhost/upload", {
      method: "POST",
      body: data,
      headers: { "content-type": type, ...headers },
    }),
    maxBodySize !== undefined ? { maxBodySize } : {},
  )

const read = (bytes: Uint8Array | ReadableStream<Uint8Array>, options?: FormDataOptions, type = TYPE) =>
  readMultipart(eventOf(bytes as BodyInit, type), options)

const fail = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error("expected a rejection")
    },
    (error: { status: number; message: string }) => ({ status: error.status, message: error.message }),
  )

const INVALID = { status: 400, message: "Invalid multipart body" }

async function entries(form: FormData) {
  const out: Array<[string, string | { name: string; type: string; text: string }]> = []
  for (const [name, value] of form)
    out.push([
      name,
      typeof value === "string" ? value : { name: value.name, type: value.type, text: await value.text() },
    ])
  return out
}

const SAMPLE: Part[] = [
  { name: "title", value: "Héllo\r\nworld" },
  { name: "avatar", value: "PNG\r\n--not-a-boundary\r\n\r", filename: "me.png", type: "image/png" },
  { name: "tag", value: "a" },
  { name: "tag", value: "" },
]
const EXPECTED: Array<[string, string | { name: string; type: string; text: string }]> = [
  ["title", "Héllo\r\nworld"],
  ["avatar", { name: "me.png", type: "image/png", text: "PNG\r\n--not-a-boundary\r\n\r" }],
  ["tag", "a"],
  ["tag", ""],
]

describe("parsing", () => {
  test("fields and files keep their order, names, types and bytes", async () => {
    expect(await entries(await read(body(SAMPLE)))).toEqual(EXPECTED)
  })

  test("a boundary split at any byte, and one-byte chunks, parse the same", async () => {
    const bytes = body(SAMPLE)
    for (let cut = 1; cut < bytes.length; cut++)
      expect(await entries(await read(chunked(bytes, [cut]).stream))).toEqual(EXPECTED)
    const ones = Array.from({ length: bytes.length - 1 }, (_, i) => i + 1)
    expect(await entries(await read(chunked(bytes, ones).stream))).toEqual(EXPECTED)
  })

  test("CR, LF and dashes next to the delimiter stay in the value", async () => {
    const values = ["\r", "\n", "\r\n", "\r\n-", "\r\n--", `\r\n-${B}`, `--${B}`, `x\r\n--${B.slice(0, -1)}`, ""]
    const form = await read(body(values.map((value, i) => ({ name: `v${i}`, value }))))
    expect([...form.values()]).toEqual(values)
  })

  test("a preamble, an epilogue and transport padding after a boundary are skipped", async () => {
    const inner = new TextDecoder().decode(body([{ name: "a", value: "1" }])).replace(`--${B}\r\n`, `--${B} \t\r\n`)
    const form = await read(encoder.encode(`preamble\r\n${inner}epilogue that is never read`))
    expect([...form]).toEqual([["a", "1"]])
  })

  test("a part's headers are case-insensitive and a part without content-type is text", async () => {
    const form = await read(
      body([{ name: "a", value: "x", headers: `CONTENT-DISPOSITION: Form-Data; NAME=a; Filename=f.txt` }]),
    )
    const file = form.get("a") as File
    expect([file.name, file.type.split(";")[0], await file.text()]).toEqual(["f.txt", "text/plain", "x"])
  })

  test("an empty file input is an empty File", async () => {
    const file = (await read(body([{ name: "f", value: "", filename: "", type: "application/octet-stream" }]))).get(
      "f",
    ) as File
    expect([file instanceof File, file.name, file.size]).toEqual([true, "", 0])
  })
})

describe("names", () => {
  test("%22, %0D and %0A decode in names and filenames; other escapes stay", async () => {
    const form = await read(
      body([
        {
          name: "q",
          value: "x",
          headers: `Content-Disposition: form-data; name="a%22b%0d%0Ac%41"; filename="100%25 %22x%22.txt"`,
        },
      ]),
    )
    const [[name, file]] = [...form] as [[string, File]]
    expect([name, file.name]).toEqual(['a"b\r\nc%41', '100%25 "x".txt'])
  })

  test('a quoted-string takes \\" and \\\\ as escapes and keeps any other backslash', async () => {
    const form = await read(
      body([{ name: "q", value: "x", headers: `Content-Disposition: form-data; name="say \\"hi\\" \\\\ \\n"` }]),
    )
    expect([...form.keys()]).toEqual(['say "hi" \\ \\n'])
  })

  test("a token name needs no quotes", async () => {
    expect([
      ...(await read(body([{ name: "q", value: "x", headers: "Content-Disposition: form-data; name=plain" }]))).keys(),
    ]).toEqual(["plain"])
  })

  test("filename* (RFC 5987) wins over filename, in UTF-8 and ISO-8859-1", async () => {
    const utf8 = await read(
      body([
        {
          name: "f",
          value: "x",
          headers: `Content-Disposition: form-data; name="f"; filename="rates.txt"; filename*=UTF-8''%E2%82%AC%20rates.txt`,
        },
      ]),
    )
    expect((utf8.get("f") as File).name).toBe("€ rates.txt")
    const latin = await read(
      body([
        {
          name: "f",
          value: "x",
          headers: `Content-Disposition: form-data; name="f"; filename*=iso-8859-1'en'%A3%20rates.txt`,
        },
      ]),
    )
    expect((latin.get("f") as File).name).toBe("£ rates.txt")
  })

  test("a filename keeps no directory part", async () => {
    const form = await read(
      body([
        { name: "a", value: "x", filename: "../../etc/passwd" },
        { name: "b", value: "x", filename: "C:\\Users\\me\\x.txt" },
      ]),
    )
    expect([...form.values()].map((file) => (file as unknown as File).name)).toEqual(["passwd", "x.txt"])
  })
})

describe("malformed bodies answer 400 Invalid multipart body", () => {
  const disposition = (headers: string) => body([{ name: "a", value: "x", headers }])
  const cases: Array<[string, Uint8Array, string?]> = [
    ["no final boundary", body([{ name: "a", value: "x" }], { close: false })],
    ["a body cut inside a part", body([{ name: "a", value: "x" }]).slice(0, 60)],
    ["an empty body", new Uint8Array(0)],
    ["no boundary at all", encoder.encode("just text")],
    [
      "a delimiter followed by other bytes",
      encoder.encode(`--${B}\r\nContent-Disposition: form-data; name="a"\r\n\r\nx\r\n--${B}X\r\n--${B}--\r\n`),
    ],
    ["a header without a colon", disposition(`Content-Disposition form-data; name="a"`)],
    ["a folded header", disposition(`Content-Disposition: form-data;\r\n name="a"`)],
    ["a bare LF in a header", disposition(`Content-Disposition: form-data; name="a"\nX-Evil: 1`)],
    ["a header name that is not a token", disposition(`Content Disposition: form-data; name="a"`)],
    ["no content-disposition", disposition(`Content-Type: text/plain`)],
    ["a disposition other than form-data", disposition(`Content-Disposition: attachment; name="a"`)],
    ["no name", disposition(`Content-Disposition: form-data; filename="a"`)],
    ["an unclosed quoted name", disposition(`Content-Disposition: form-data; name="a`)],
    ["a bad filename* encoding", disposition(`Content-Disposition: form-data; name="a"; filename*=UTF-8''%E2%82`)],
    ["a filename* without its charset", disposition(`Content-Disposition: form-data; name="a"; filename*=%41`)],
    ["a filename* in another charset", disposition(`Content-Disposition: form-data; name="a"; filename*=koi8-r''%41`)],
    ["a name above 1024 characters", disposition(`Content-Disposition: form-data; name="${"n".repeat(1025)}"`)],
    [
      "headers above 16 KiB",
      disposition(`Content-Disposition: form-data; name="a"\r\nX-Pad: ${"p".repeat(16 * 1024)}`),
    ],
    ["headers above 16 KiB that never end", encoder.encode(`--${B}\r\nX-Pad: ${"p".repeat(64 * 1024)}`)],
    ["no boundary parameter", body([]), "multipart/form-data"],
    [
      "a boundary above 70 characters",
      body([], { boundary: "b".repeat(71) }),
      `multipart/form-data; boundary=${"b".repeat(71)}`,
    ],
    ["a boundary ending in a space", body([]), 'multipart/form-data; boundary="b "'],
  ]
  for (const [name, bytes, type] of cases)
    test(name, async () => expect(await fail(read(bytes, {}, type))).toEqual(INVALID))

  test("a 16 KiB header block sent one byte at a time is read in linear time", async () => {
    const block = (lines: number) =>
      encoder.encode(
        `--${B}\r\nContent-Disposition: form-data; name="a"\r\n${"a:\r\n".repeat(lines)}\r\nx\r\n--${B}--\r\n`,
      )
    const time = async (bytes: Uint8Array) => {
      const start = performance.now()
      expect([
        ...(await read(
          chunked(
            bytes,
            Array.from({ length: bytes.length - 1 }, (_, i) => i + 1),
          ).stream,
        )),
      ]).toEqual([["a", "x"]])
      return performance.now() - start
    }
    const fastest = async (bytes: Uint8Array) => {
      let best = Infinity
      for (let run = 0; run < 5; run++) best = Math.min(best, await time(bytes))
      return best
    }
    await time(block(250))
    // Linear reads cost about 16x for 16x the bytes, quadratic about 256x; the fastest of several runs of two sizes holds under a loaded machine where one run does not.
    expect((await fastest(block(4000))) / (await fastest(block(250)))).toBeLessThan(64)
  })

  test("a quoted boundary and a name of exactly 1024 characters parse", async () => {
    const form = await read(
      body([{ name: "n".repeat(1024), value: "x" }], { boundary: "a b" }),
      {},
      'multipart/form-data; boundary="a b"',
    )
    expect([...form.keys()][0]).toHaveLength(1024)
  })
})

describe("limits", () => {
  for (const limit of ["field count", "body size"]) {
    test(`exceeding the ${limit} before the first file cancels the upload`, async () => {
      let cancelled = 0
      const count = limit === "field count" ? 1001 : 1
      const fields = Array.from({ length: count }, () => ({ name: "field", value: "text" }))
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(body([...fields, { name: "file", filename: "a.txt", value: "" }], { close: false }))
        },
        cancel() {
          cancelled++
        },
      })
      const event = eventOf(stream)
      if (limit === "body size") {
        expect(await multipartOf(event).leadingFields()).toEqual([["field", "text"]])
        expect(await fail(readMultipart(event, { maxBodySize: 1 }))).toEqual({
          status: 413,
          message: "Request body is too large",
        })
      } else {
        expect(await fail(readMultipart(event))).toEqual({ status: 413, message: "More than 1000 fields in the form" })
      }
      expect(cancelled).toBe(1)
    })
  }

  test("a content-length above maxBodySize answers 413 before a byte is read", async () => {
    const { stream, pulled } = chunked(body(SAMPLE), [10])
    const event = createEvent(
      new Request("http://localhost/", {
        method: "POST",
        body: stream,
        headers: { "content-type": TYPE, "content-length": String(2 * MiB) },
      }),
    )
    expect(await fail(readMultipart(event))).toEqual({ status: 413, message: "Request body is too large" })
    expect(pulled()).toBe(0)
  })

  test("a streamed body above maxBodySize answers 413 and stops reading", async () => {
    const bytes = body([{ name: "f", value: new Uint8Array(4 * MiB), filename: "big.bin" }])
    const cuts = Array.from({ length: Math.floor(bytes.length / 65536) }, (_, i) => (i + 1) * 65536)
    const { stream, pulled } = chunked(bytes, cuts)
    expect(await fail(read(stream, { maxBodySize: MiB }))).toEqual({
      status: 413,
      message: "Request body is too large",
    })
    expect(pulled()).toBeLessThanOrEqual(MiB + 65536)
  })

  test("a file above maxFileSize answers 413 with the field's name", async () => {
    const bytes = body([{ name: "avatar", value: new Uint8Array(11), filename: "a.png" }])
    expect(await fail(read(bytes, { maxFileSize: 10 }))).toEqual({
      status: 413,
      message: 'File "avatar" is larger than 10 bytes',
    })
    expect((await read(bytes, { maxFileSize: 11 })).get("avatar")).toBeInstanceOf(File)
  })

  test("maxFileSize defaults to maxBodySize and maxFiles to 10", async () => {
    const files = (count: number) =>
      body(Array.from({ length: count }, (_, i) => ({ name: `f${i}`, value: "x", filename: `${i}.txt` })))
    expect([...(await read(files(10))).keys()]).toHaveLength(10)
    expect(await fail(read(files(11)))).toEqual({ status: 413, message: "More than 10 files in the form" })
    expect(await fail(read(files(3), { maxFiles: 2 }))).toEqual({
      status: 413,
      message: "More than 2 files in the form",
    })
    const big = body([{ name: "f", value: new Uint8Array(2000), filename: "f" }])
    expect(((await read(big, { maxBodySize: 2200 })).get("f") as File).size).toBe(2000)
  })

  test("more than 1000 text fields answer 413", async () => {
    const fields = (count: number) => body(Array.from({ length: count }, (_, i) => ({ name: `f${i}`, value: "1" })))
    expect([...(await read(fields(1000))).keys()]).toHaveLength(1000)
    expect(await fail(read(fields(1001)))).toEqual({ status: 413, message: "More than 1000 fields in the form" })
  })

  test("a 50 MiB body with maxFileSize 10 MiB answers 413 without reading it all, and arrayBuffers grow by less than 16 MiB", async () => {
    const head = encoder.encode(`--${B}\r\nContent-Disposition: form-data; name="video"; filename="v.bin"\r\n\r\n`)
    const total = 50 * MiB
    let pulled = 0
    let peak = 0
    Bun.gc(true)
    const base = process.memoryUsage().arrayBuffers
    const stream = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          if (pulled === 0) {
            pulled += head.length
            return controller.enqueue(head)
          }
          if (pulled >= total) return controller.close()
          if (pulled % (4 * MiB) < 65536) Bun.gc(true)
          peak = Math.max(peak, process.memoryUsage().arrayBuffers - base)
          const chunk = new Uint8Array(65536).fill(120)
          pulled += chunk.length
          controller.enqueue(chunk)
        },
      },
      { highWaterMark: 0 },
    )
    expect(await fail(read(stream, { maxBodySize: 100 * MiB, maxFileSize: 10 * MiB }))).toEqual({
      status: 413,
      message: 'File "video" is larger than 10485760 bytes',
    })
    expect(pulled).toBeLessThan(11 * MiB)
    expect(peak).toBeLessThan(16 * MiB)
  })
})

describe("onFile", () => {
  const dirs: string[] = []
  afterAll(async () => {
    for (const dir of dirs) await rm(dir, { recursive: true, force: true })
  })

  test("a file streamed to the fs storage driver keeps the source's SHA-256", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-multipart-"))
    dirs.push(dir)
    const storage = createStorage(fsDriver({ base: dir }))
    const source = new Uint8Array(3 * MiB + 17)
    crypto.getRandomValues(source.subarray(0, 65536))
    for (let i = 65536; i < source.length; i++) source[i] = (source[i - 65536]! * 31 + i) & 255
    const bytes = body([
      { name: "title", value: "x" },
      { name: "upload", value: source, filename: "data.bin", type: "application/octet-stream" },
    ])
    const cuts = Array.from({ length: Math.floor(bytes.length / 50000) }, (_, i) => (i + 1) * 50000 + (i % 7))
    const seen: Array<Omit<import("../app/action.ts").FileUpload, "stream">> = []
    const form = await read(chunked(bytes, cuts).stream, {
      maxBodySize: 8 * MiB,
      async onFile(file) {
        const { stream, ...rest } = file
        seen.push(rest)
        const parts: Uint8Array[] = []
        for await (const chunk of stream) parts.push(chunk)
        await storage.setItemRaw(`uploads:${file.name}`, concat(parts))
        return `uploads:${file.name}`
      },
    })
    expect([...form]).toEqual([
      ["title", "x"],
      ["upload", "uploads:data.bin"],
    ])
    expect(seen).toEqual([{ field: "upload", name: "data.bin", type: "application/octet-stream" }])
    const stored = (await storage.getItemRaw("uploads:data.bin"))!
    const hex = async (data: Uint8Array) =>
      Buffer.from(await crypto.subtle.digest("SHA-256", data as Uint8Array<ArrayBuffer>)).toString("hex")
    expect(await hex(stored)).toBe(await hex(source))
  })

  test("nothing returned drops the field, a File replaces it, and an unread stream is drained and still counts", async () => {
    const bytes = body([
      { name: "a", value: "aaa", filename: "a.txt" },
      { name: "b", value: "bbb", filename: "b.txt" },
      { name: "after", value: "kept" },
    ])
    const form = await read(bytes, { onFile: (file) => (file.field === "b" ? new File(["new"], "n.txt") : undefined) })
    expect(await entries(form)).toEqual([
      ["b", { name: "n.txt", type: "", text: "new" }],
      ["after", "kept"],
    ])
    const big = body([{ name: "a", value: new Uint8Array(100), filename: "a" }])
    await expect(read(big, { onFile: () => 5 as never })).rejects.toThrow(
      diagnostic("HAMUR_E2438", "onFile must return a File, a string or nothing"),
    )
    expect(await fail(read(big, { maxFileSize: 50, onFile: () => "ignored" }))).toEqual({
      status: 413,
      message: 'File "a" is larger than 50 bytes',
    })
  })

  test("a limit hit while onFile reads errors its stream and rejects the form, even when onFile catches it", async () => {
    const bytes = body([{ name: "a", value: new Uint8Array(100), filename: "a" }])
    let caught: unknown
    const result = await fail(
      read(bytes, {
        maxFileSize: 50,
        async onFile(file) {
          try {
            for await (const _ of file.stream);
          } catch (error) {
            caught = error
          }
          return "swallowed"
        },
      }),
    )
    expect(result).toEqual({ status: 413, message: 'File "a" is larger than 50 bytes' })
    expect(caught).toMatchObject({ status: 413 })
  })

  test("onFile's own error rejects the form", async () => {
    const error = await read(body([{ name: "a", value: "x", filename: "a" }]), {
      onFile: () => {
        throw new Error("disk full")
      },
    }).catch((caught: Error) => caught)
    expect((error as Error).message).toBe("disk full")
  })
})

describe("readMultipart", () => {
  test("a urlencoded body reads whole; another type answers 415", async () => {
    expect([...(await read(encoder.encode("a=1&b=2"), {}, "application/x-www-form-urlencoded"))]).toEqual([
      ["a", "1"],
      ["b", "2"],
    ])
    expect(await fail(read(encoder.encode("{}"), {}, "application/json"))).toEqual({
      status: 415,
      message: "Expected multipart/form-data or application/x-www-form-urlencoded",
    })
  })

  test("the body is parsed once; a later call with a smaller maxBodySize answers 413", async () => {
    const event = eventOf(body(SAMPLE) as BodyInit)
    const first = await readMultipart(event)
    expect(await readMultipart(event)).toBe(first)
    expect(await fail(readMultipart(event, { maxBodySize: 10 }))).toEqual({
      status: 413,
      message: "Request body is too large",
    })
  })

  test("a body already read as bytes parses from those bytes", async () => {
    const event = eventOf(body(SAMPLE) as BodyInit)
    await readBodyBytes(event)
    expect(await entries(await readMultipart(event))).toEqual(EXPECTED)
  })
})
