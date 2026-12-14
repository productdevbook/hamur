import type { FormDataOptions } from "../../packages/hamur/src/app/action.ts"
import { isHamurError } from "../../packages/hamur/src/app/error.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { readMultipart } from "../../packages/hamur/src/server/multipart.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"

/** Text, or the bytes repeated `repeat` times. */
type Value = { text: string } | { bytes: number[]; repeat: number }

interface Part {
  name: string
  value: Value
  filename?: string
  type?: string
}

interface Input {
  boundary: string
  quoted: boolean
  preamble: string
  epilogue: string
  parts: Part[]
  /** Where the body is cut into chunks, each taken modulo its length. */
  cuts: number[]
  maxBodySize?: number
  maxFileSize?: number
  maxFiles?: number
  onFile: "none" | "keep" | "skip" | "partial"
  /** Bytes written over the body at `at`, or the body cut there. */
  damage?: { at: number; bytes: number[]; cut: boolean }
}

const BOUNDARY = [..."09AZaz'()+_,-./:=? "]
const NAME = [..."aZ09 -_.;=:/", '"', "\r", "\n", "\r\n", "é", "漢", "😀", "\ud800", "\t", "name", "filename"]
const FILENAME = [..."aZ09 -_.;=", '"', "/", "\r", "\n", "é", "😀", "..", "a.txt"]
const TEXT = [
  ..."aZ09 -_",
  "\r",
  "\n",
  "\r\n",
  "--",
  "-",
  "\0",
  "é",
  "\ud800",
  "\uffff",
  "Content-Disposition: form-data",
]
const TYPES = ["text/plain", "image/png", "application/octet-stream", "Text/HTML; charset=UTF-8", "", " a/b "]
const MAX_FIELDS = 1000

const encoder = new TextEncoder()

function value(random: Random, file: boolean): Value {
  if (!file && random.int(0, 3) > 0) return { text: random.string(TEXT, 12) }
  const bytes = random.array(12, (r) => r.pick([0, 10, 13, 45, 0x41, 0xc3, 0xff, r.int(0, 255)]))
  return { bytes, repeat: random.int(0, 9) === 0 ? random.int(100, 3000) : 1 }
}

function part(random: Random): Part {
  const file = random.int(0, 2) === 0
  const long = random.int(0, 30) === 0
  const name = long ? "n".repeat(random.int(1000, 1100)) : random.string(NAME, 8)
  const out: Part = { name, value: value(random, file) }
  if (file) out.filename = random.string(FILENAME, 10)
  if (random.bool()) out.type = random.pick(TYPES)
  return out
}

/** The HTML form encoding of a name or filename: `"`, CR and LF as %22, %0D and %0A; `\\` doubled, as the quoted-string reads it. */
const escaped = (text: string) =>
  text.replaceAll("\\", "\\\\").replaceAll('"', "%22").replaceAll("\r", "%0D").replaceAll("\n", "%0A")

const bytesOf = (value: Value): Uint8Array =>
  "text" in value
    ? encoder.encode(value.text)
    : new Uint8Array(Array.from({ length: value.repeat }, () => value.bytes).flat())

function serialize(input: Input): Uint8Array {
  const pieces: Uint8Array[] = [encoder.encode(input.preamble)]
  const first = (text: string) => (input.preamble === "" ? text : `\r\n${text}`)
  input.parts.forEach((part, index) => {
    let head = `${index === 0 ? first("") : "\r\n"}--${input.boundary}\r\nContent-Disposition: form-data; name="${escaped(part.name)}"`
    if (part.filename !== undefined) head += `; filename="${escaped(part.filename)}"`
    if (part.type !== undefined) head += `\r\nContent-Type: ${part.type}`
    pieces.push(encoder.encode(`${head}\r\n\r\n`), bytesOf(part.value))
  })
  pieces.push(encoder.encode(`${input.parts.length ? "\r\n" : first("")}--${input.boundary}--\r\n${input.epilogue}`))
  const body = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0))
  let offset = 0
  for (const piece of pieces) {
    body.set(piece, offset)
    offset += piece.length
  }
  return body
}

function damaged(body: Uint8Array, damage: Input["damage"]): Uint8Array {
  if (!damage || body.length === 0) return body
  const at = damage.at % body.length
  if (damage.cut) return body.slice(0, at)
  const out = body.slice()
  damage.bytes.forEach((byte, i) => {
    if (at + i < out.length) out[at + i] = byte
  })
  return out
}

function stream(bytes: Uint8Array, cuts: number[]) {
  const edges = [...new Set([0, ...cuts.map((cut) => (bytes.length ? cut % bytes.length : 0)), bytes.length])].sort(
    (a, b) => a - b,
  )
  let next = 0
  let pulled = 0
  let largest = 0
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (next >= edges.length - 1) return controller.close()
        const chunk = bytes.slice(edges[next], edges[next + 1])
        next++
        pulled += chunk.length
        largest = Math.max(largest, chunk.length)
        controller.enqueue(chunk)
      },
    },
    { highWaterMark: 0 },
  )
  return { body, pulled: () => pulled, largest: () => largest }
}

const contains = (text: string, boundary: string) => text.includes(`--${boundary}`)

/** Whether the body is one a browser could send: no value holds the delimiter, so every part reads back. */
function wellFormed(input: Input): boolean {
  if (input.damage) return false
  const texts = [input.preamble, input.epilogue]
  for (const part of input.parts) {
    texts.push(escaped(part.name), escaped(part.filename ?? ""), part.type ?? "")
    texts.push("text" in part.value ? part.value.text : String.fromCharCode(...bytesOf(part.value)))
  }
  return texts.every((text) => !contains(text, input.boundary))
}

const basename = (name: string) => name.slice(name.lastIndexOf("/") + 1)

function onFileOf(mode: Input["onFile"]): FormDataOptions["onFile"] | undefined {
  if (mode === "none") return undefined
  return async (upload) => {
    if (mode === "skip") return undefined
    const reader = upload.stream.getReader()
    if (mode === "partial") {
      await reader.read()
      return "partial"
    }
    const chunks: Uint8Array<ArrayBuffer>[] = []
    for (let read = await reader.read(); !read.done; read = await reader.read())
      chunks.push(read.value as Uint8Array<ArrayBuffer>)
    return new File(chunks, upload.name, { type: upload.type })
  }
}

type Entry = [name: string, value: string | { name: string; type: string; bytes: number[] }]

async function entries(form: FormData): Promise<Entry[]> {
  const out: Entry[] = []
  for (const [name, value] of form) {
    if (typeof value === "string") out.push([name, value])
    else out.push([name, { name: value.name, type: value.type, bytes: [...new Uint8Array(await value.arrayBuffer())] }])
  }
  return out
}

function expected(input: Input): Entry[] {
  const out: Entry[] = []
  for (const part of input.parts) {
    const name = part.name.toWellFormed()
    if (part.filename === undefined) {
      out.push([name, new TextDecoder().decode(bytesOf(part.value))])
      continue
    }
    if (input.onFile === "skip") continue
    if (input.onFile === "partial") {
      out.push([name, "partial"])
      continue
    }
    const type = new File([], "", { type: part.type?.trim() ?? "text/plain" }).type
    out.push([name, { name: basename(part.filename.toWellFormed()), type, bytes: [...bytesOf(part.value)] }])
  }
  return out
}

fuzz("multipart", {
  generate(random): Input {
    let boundary = random.string(BOUNDARY, 70).trimEnd()
    if (boundary === "") boundary = "b"
    const input: Input = {
      boundary,
      quoted: random.bool() || boundary.includes(" "),
      preamble: random.int(0, 4) === 0 ? random.string(TEXT, 8) : "",
      epilogue: random.int(0, 4) === 0 ? random.string(TEXT, 8) : "",
      parts: random.array(6, part),
      cuts: random.array(8, (r) => r.int(0, 100_000)),
      onFile: random.pick(["none", "none", "keep", "skip", "partial"] as const),
    }
    if (random.bool()) input.maxBodySize = random.pick([1, 64, 300, 2000, 100_000])
    if (random.int(0, 3) === 0) input.maxFileSize = random.pick([0, 1, 16, 1000])
    if (random.int(0, 3) === 0) input.maxFiles = random.pick([0, 1, 2])
    if (random.int(0, 3) === 0)
      input.damage = { at: random.int(0, 100_000), bytes: random.array(4, (r) => r.int(0, 255)), cut: random.bool() }
    return input
  },
  async check(input) {
    const bytes = damaged(serialize(input), input.damage)
    const { body, pulled, largest } = stream(bytes, input.cuts)
    const boundary = input.quoted ? `"${input.boundary}"` : input.boundary
    const event = createEvent(
      new Request("http://localhost/upload", {
        method: "POST",
        body,
        headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
      }),
    )
    const options: FormDataOptions = {
      ...(input.maxBodySize === undefined ? {} : { maxBodySize: input.maxBodySize }),
      ...(input.maxFileSize === undefined ? {} : { maxFileSize: input.maxFileSize }),
      ...(input.maxFiles === undefined ? {} : { maxFiles: input.maxFiles }),
    }
    const onFile = onFileOf(input.onFile)
    if (onFile) options.onFile = onFile
    const maxBodySize = input.maxBodySize ?? 1024 * 1024
    const maxFileSize = input.maxFileSize ?? maxBodySize
    const maxFiles = input.maxFiles ?? 10

    let form: FormData | undefined
    let status: number | undefined
    try {
      form = await readMultipart(event, options)
    } catch (error) {
      if (!isHamurError(error) || (error.status !== 400 && error.status !== 413)) throw error
      status = error.status
    }
    if (pulled() > maxBodySize + largest())
      throw new Error(`read ${pulled()} bytes, past maxBodySize ${maxBodySize} by more than one chunk`)
    const files = input.parts.filter((part) => part.filename !== undefined)
    const fields = input.parts.length - files.length
    const over =
      bytes.length > maxBodySize ||
      files.length > maxFiles ||
      fields > MAX_FIELDS ||
      files.some((part) => bytesOf(part.value).length > maxFileSize)
    if (form) {
      if (pulled() > maxBodySize) throw new Error(`answered after reading ${pulled()} bytes, over ${maxBodySize}`)
      for (const [, entry] of form)
        if (typeof entry !== "string" && entry.size > maxFileSize && input.onFile === "none")
          throw new Error(`a file of ${entry.size} bytes passed maxFileSize ${maxFileSize}`)
    }
    if (!wellFormed(input)) return
    const tooLong = input.parts.some((part) => part.name.length > 1024)
    if (status === 413 && !over) throw new Error("413 for a body within every limit")
    if (status === 400 && !tooLong) throw new Error("400 for a body a browser could send")
    if (!form) return
    if (tooLong) throw new Error("a name over 1024 characters was read")
    const read = await entries(form)
    const want = expected(input)
    if (JSON.stringify(read) !== JSON.stringify(want))
      throw new Error(`read back ${JSON.stringify(read)}, not ${JSON.stringify(want)}`)
  },
})
