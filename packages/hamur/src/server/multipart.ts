import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2438 } from "../shared/diagnostics/server/HAMUR_E2438.ts"
import type { FileUpload, FormDataOptions } from "../app/action.ts"
import { createError } from "../app/error.ts"
import { alreadyRead, declaresMore, readFormData, requestBody, tooLarge, untilComplete } from "./body.ts"
import { eventInternals, type HamurEvent } from "./event.ts"

const MAX_HEADER_BYTES = 16 * 1024
const MAX_NAME_LENGTH = 1024
const MAX_FIELDS = 1000
const MAX_PADDING = 1024
const CR = 13
const LF = 10
const DASH = 45
const CRLF = new Uint8Array([CR, LF])
const HEADER_END = new Uint8Array([CR, LF, CR, LF])
const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/
const BCHARS = /^[0-9A-Za-z'()+_,\-./:=? ]{0,69}[0-9A-Za-z'()+_,\-./:=?]$/

const invalid = (cause?: unknown) =>
  createError({ status: 400, message: "Invalid multipart body", ...(cause !== undefined ? { cause } : {}) })

export interface MultipartLimits {
  maxBodySize: number
  maxFileSize: number
  maxFiles: number
}

export interface PartHead {
  name: string
  /** Set for a file part, `""` when the browser sent an empty file input. */
  filename?: string
  type: string
}

function indexOf(hay: Uint8Array, needle: Uint8Array, from = 0): number {
  const first = needle[0]!
  const last = hay.length - needle.length
  for (let i = hay.indexOf(first, from); i !== -1 && i <= last; i = hay.indexOf(first, i + 1)) {
    let j = 1
    while (j < needle.length && hay[i + j] === needle[j]) j++
    if (j === needle.length) return i
  }
  return -1
}

/** Where the longest tail of `buf` that could begin `delimiter` starts; only that much waits for the next chunk. */
function tailStart(buf: Uint8Array, delimiter: Uint8Array): number {
  for (let start = Math.max(0, buf.length - delimiter.length + 1); start < buf.length; start++) {
    if (buf[start] !== CR) continue
    let i = 1
    while (start + i < buf.length && buf[start + i] === delimiter[i]) i++
    if (start + i === buf.length) return start
  }
  return buf.length
}

/** The `boundary` parameter of a `multipart/form-data` content type (RFC 2046 §5.1.1); 400 when it is missing or malformed. */
export function boundaryOf(contentType: string): string {
  const params = parameters(contentType, contentType.indexOf(";"))
  const boundary = params?.get("boundary")
  if (boundary === undefined || !BCHARS.test(boundary)) throw invalid()
  return boundary
}

function quoted(text: string, start: number): [string, number] {
  let value = ""
  for (let i = start + 1; i < text.length; i++) {
    const char = text[i]!
    if (char === '"') return [value, i + 1]
    if (char === "\\" && (text[i + 1] === '"' || text[i + 1] === "\\")) value += text[++i]
    else value += char
  }
  throw invalid()
}

/** `; key=value` pairs from `from` (a `;` or the end); keys lower-cased, the first of a key kept; `undefined` when malformed. */
function parameters(text: string, from: number): Map<string, string> | undefined {
  const params = new Map<string, string>()
  if (from < 0) return params
  let i = from
  while (i < text.length) {
    while (text[i] === " " || text[i] === "\t") i++
    if (i === text.length) break
    if (text[i] !== ";") return undefined
    i++
    while (text[i] === " " || text[i] === "\t") i++
    if (i === text.length) break
    const eq = text.indexOf("=", i)
    if (eq < 0) return undefined
    const key = text.slice(i, eq).trim().toLowerCase()
    if (!TOKEN.test(key)) return undefined
    i = eq + 1
    while (text[i] === " " || text[i] === "\t") i++
    let value: string
    if (text[i] === '"') {
      try {
        ;[value, i] = quoted(text, i)
      } catch {
        return undefined
      }
    } else {
      const end = text.indexOf(";", i)
      value = text.slice(i, end < 0 ? text.length : end).trim()
      i = end < 0 ? text.length : end
    }
    if (!params.has(key)) params.set(key, value)
  }
  return params
}

/** The HTML form encoding escapes only `"`, CR and LF in names and filenames (WHATWG multipart/form-data). */
const unescapeName = (value: string) =>
  value.replace(/%(22|0d|0a)/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))

/** RFC 5987 `charset'language'pct-encoded`, UTF-8 or ISO-8859-1. */
function extended(value: string): string {
  const match = /^([A-Za-z0-9!#$%&+\-^_`{}~]+)'[A-Za-z0-9-]*'((?:%[0-9A-Fa-f]{2}|[A-Za-z0-9!#$&+\-.^_`|~])*)$/.exec(
    value,
  )
  if (!match) throw invalid()
  const charset = match[1]!.toLowerCase()
  const bytes: number[] = []
  const text = match[2]!
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "%") {
      bytes.push(parseInt(text.slice(i + 1, i + 3), 16))
      i += 2
    } else bytes.push(text.charCodeAt(i))
  }
  if (charset === "iso-8859-1") return String.fromCharCode(...bytes)
  if (charset !== "utf-8") throw invalid()
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes))
  } catch (cause) {
    throw invalid(cause)
  }
}

const basename = (name: string) => name.slice(Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\")) + 1)

function partHead(block: Uint8Array): PartHead {
  let text: string
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(block)
  } catch (cause) {
    throw invalid(cause)
  }
  let disposition: string | undefined
  let type: string | undefined
  for (const line of text.length ? text.split("\r\n") : []) {
    const colon = line.indexOf(":")
    if (colon <= 0 || /[\r\n\0]/.test(line)) throw invalid()
    const name = line.slice(0, colon).toLowerCase()
    if (!TOKEN.test(name)) throw invalid()
    const value = line.slice(colon + 1).trim()
    if (name === "content-disposition" && disposition === undefined) disposition = value
    else if (name === "content-type" && type === undefined) type = value
  }
  if (disposition === undefined) throw invalid()
  const semi = disposition.indexOf(";")
  if ((semi < 0 ? disposition : disposition.slice(0, semi)).trim().toLowerCase() !== "form-data") throw invalid()
  const params = parameters(disposition, semi)
  const raw = params?.get("name")
  if (raw === undefined) throw invalid()
  const name = unescapeName(raw)
  if (name.length > MAX_NAME_LENGTH) throw invalid()
  const star = params!.get("filename*")
  const plain = params!.get("filename")
  const filename = star !== undefined ? extended(star) : plain !== undefined ? unescapeName(plain) : undefined
  return { name, ...(filename !== undefined ? { filename: basename(filename) } : {}), type: type ?? "text/plain" }
}

/**
 * RFC 7578 over a byte stream: `nextPart()` reads a part's headers, `readChunk()` its body in pieces. A `"\r\n"` is put in
 * front of the stream so the first boundary is found as every later one; the preamble and epilogue are skipped.
 */
export class MultipartParser {
  limits: MultipartLimits
  /** Bytes taken from the stream so far. */
  bytes = 0
  failure: unknown
  private reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  private buf: Uint8Array = CRLF
  private delimiter: Uint8Array
  private state: "preamble" | "headers" | "body" | "done" = "preamble"
  private part: PartHead | undefined
  private partBytes = 0
  private queue: Promise<unknown> = Promise.resolve()
  /** A buffer the parser owns; `buf` may end at `used` inside it, so a chunk is appended in place. */
  private owned: Uint8Array | undefined
  private used = 0

  constructor(source: ReadableStream<Uint8Array> | null, boundary: string, limits: MultipartLimits) {
    this.reader = source?.getReader()
    this.delimiter = new TextEncoder().encode(`\r\n--${boundary}`)
    this.limits = limits
  }

  /** The next part's headers, `undefined` after the closing boundary; the current part's body is skipped. */
  nextPart(): Promise<PartHead | undefined> {
    return this.serial(async () => {
      while (this.state === "body" || this.state === "preamble") await this.bodyChunk()
      if (this.state === "done") return undefined
      this.part = partHead(await this.headerBlock())
      this.partBytes = 0
      this.state = "body"
      return this.part
    })
  }

  /** The next piece of the current part's body, `undefined` at its end. */
  readChunk(): Promise<Uint8Array | undefined> {
    return this.serial(async () => (this.state === "body" ? this.bodyChunk() : undefined))
  }

  async cancel(): Promise<void> {
    this.state = "done"
    await this.reader?.cancel().catch(() => {})
  }

  private serial<T>(run: () => Promise<T>): Promise<T> {
    const next = this.queue.then(async () => {
      if (this.failure !== undefined) throw this.failure
      try {
        return await run()
      } catch (error) {
        this.failure = error
        await this.cancel()
        throw error
      }
    })
    this.queue = next.catch(() => {})
    return next
  }

  private async fill(): Promise<boolean> {
    if (!this.reader) return false
    const { done, value } = await untilComplete(this.reader.read())
    if (done) {
      this.reader = undefined
      return false
    }
    this.bytes += value.byteLength
    if (this.bytes > this.limits.maxBodySize) throw tooLarge()
    this.append(value)
    return true
  }

  /** Appends in place while the owned buffer has room, else into one twice as large, so a run of tiny chunks costs linear time. */
  private append(value: Uint8Array): void {
    const buf = this.buf
    if (buf.length === 0) {
      this.buf = value
      return
    }
    const owned = this.owned
    if (
      owned &&
      buf.buffer === owned.buffer &&
      buf.byteOffset + buf.length === owned.byteOffset + this.used &&
      this.used + value.length <= owned.length
    ) {
      owned.set(value, this.used)
      this.used += value.length
      this.buf = owned.subarray(buf.byteOffset - owned.byteOffset, this.used)
      return
    }
    const next = new Uint8Array(Math.max(buf.length + value.length, buf.length * 2))
    next.set(buf)
    next.set(value, buf.length)
    this.owned = next
    this.used = buf.length + value.length
    this.buf = next.subarray(0, this.used)
  }

  private async need(count: number): Promise<void> {
    while (this.buf.length < count) if (!(await this.fill())) throw invalid()
  }

  private async bodyChunk(): Promise<Uint8Array | undefined> {
    const delimiter = this.delimiter
    for (;;) {
      const at = indexOf(this.buf, delimiter)
      if (at === 0) {
        await this.afterDelimiter()
        return undefined
      }
      const end = at > 0 ? at : tailStart(this.buf, delimiter)
      if (end > 0) {
        const chunk = this.buf.subarray(0, end)
        this.buf = this.buf.subarray(end)
        if (this.state === "preamble") continue
        this.count(chunk.length)
        return chunk
      }
      if (!(await this.fill())) throw invalid()
    }
  }

  private count(length: number): void {
    const part = this.part!
    this.partBytes += length
    if (part.filename !== undefined && this.partBytes > this.limits.maxFileSize) {
      throw createError({
        status: 413,
        message: `File ${JSON.stringify(part.name)} is larger than ${this.limits.maxFileSize} bytes`,
      })
    }
  }

  private async afterDelimiter(): Promise<void> {
    await this.need(this.delimiter.length + 2)
    let i = this.delimiter.length
    if (this.buf[i] === DASH && this.buf[i + 1] === DASH) {
      this.state = "done"
      this.part = undefined
      this.buf = new Uint8Array(0)
      await this.cancel()
      return
    }
    for (;;) {
      await this.need(i + 2)
      const byte = this.buf[i]!
      if (byte === CR && this.buf[i + 1] === LF) break
      if ((byte !== 32 && byte !== 9) || i - this.delimiter.length > MAX_PADDING) throw invalid()
      i++
    }
    this.buf = this.buf.subarray(i + 2)
    this.state = "headers"
  }

  private async headerBlock(): Promise<Uint8Array> {
    let from = 0
    for (;;) {
      if (this.buf[0] === CR && this.buf[1] === LF) {
        this.buf = this.buf.subarray(2)
        return new Uint8Array(0)
      }
      const end = indexOf(this.buf, HEADER_END, from)
      if (end >= 0) {
        if (end > MAX_HEADER_BYTES) throw invalid()
        const block = this.buf.subarray(0, end)
        this.buf = this.buf.subarray(end + 4)
        return block
      }
      if (this.buf.length > MAX_HEADER_BYTES + 4) throw invalid()
      from = Math.max(0, this.buf.length - 3)
      if (!(await this.fill())) throw invalid()
    }
  }
}

const tooMany = (count: number, what: string) =>
  createError({ status: 413, message: `More than ${count} ${what} in the form` })

/** A multipart body read in two steps: the text parts before the first file part, then the rest. */
export class MultipartForm {
  readonly parser: MultipartParser
  private entries: Array<[string, string | File]> = []
  private pending: PartHead | undefined
  private leading: Promise<Array<[string, string]>> | undefined
  private fields = 0
  private files = 0

  constructor(source: ReadableStream<Uint8Array> | null, boundary: string, limits: MultipartLimits) {
    this.parser = new MultipartParser(source, boundary, limits)
  }

  /** Every text part before the first file part, read once. */
  leadingFields(): Promise<Array<[string, string]>> {
    this.leading ??= (async () => {
      for (;;) {
        const part = await this.parser.nextPart()
        if (!part) break
        if (part.filename !== undefined) {
          this.pending = part
          break
        }
        this.entries.push([part.name, await this.text(part)])
      }
      return this.entries.slice() as Array<[string, string]>
    })()
    return this.leading
  }

  async finish(onFile?: FormDataOptions["onFile"]): Promise<FormData> {
    await this.leadingFields()
    const parser = this.parser
    try {
      for (let part = this.pending; part; part = await parser.nextPart()) {
        this.pending = undefined
        if (part.filename === undefined) {
          this.entries.push([part.name, await this.text(part)])
          continue
        }
        if (++this.files > parser.limits.maxFiles) throw tooMany(parser.limits.maxFiles, "files")
        if (!onFile) {
          const chunks: Uint8Array<ArrayBuffer>[] = []
          for (let chunk = await parser.readChunk(); chunk; chunk = await parser.readChunk())
            chunks.push(chunk as Uint8Array<ArrayBuffer>)
          this.entries.push([part.name, new File(chunks, part.filename, { type: part.type })])
          continue
        }
        const value = await this.handOver(part as PartHead & { filename: string }, onFile)
        if (value === undefined) continue
        if (typeof value !== "string" && !(value instanceof Blob)) throw new DiagnosticError(HAMUR_E2438, {})
        this.entries.push([part.name, value])
      }
    } catch (error) {
      await parser.cancel()
      throw parser.failure ?? error
    }
    const form = new FormData()
    for (const [name, value] of this.entries) form.append(name, value)
    return form
  }

  private async text(part: PartHead): Promise<string> {
    if (++this.fields > MAX_FIELDS) throw tooMany(MAX_FIELDS, "fields")
    const decoder = new TextDecoder()
    let value = ""
    for (let chunk = await this.parser.readChunk(); chunk; chunk = await this.parser.readChunk())
      value += decoder.decode(chunk, { stream: true })
    return value + decoder.decode()
  }

  /** `onFile` gets the part as a stream that reads from the body only when pulled; what it leaves unread is drained, and still counts. */
  private async handOver(
    part: PartHead & { filename: string },
    onFile: NonNullable<FormDataOptions["onFile"]>,
  ): Promise<File | string | void> {
    const parser = this.parser
    let released = false
    let pulling: Promise<unknown> = Promise.resolve()
    const stream = new ReadableStream<Uint8Array>(
      {
        pull: (controller) => {
          if (released) return controller.close()
          const read = parser.readChunk().then(
            (chunk) => (chunk ? controller.enqueue(chunk) : controller.close()),
            (error) => controller.error(error),
          )
          pulling = read
          return read
        },
      },
      { highWaterMark: 0 },
    )
    const upload: FileUpload = { field: part.name, name: part.filename, type: part.type, stream }
    const release = async () => {
      await pulling
      released = true
    }
    let value: File | string | void
    try {
      value = await onFile(upload)
    } catch (error) {
      await release()
      throw error
    }
    await release()
    while (await parser.readChunk());
    return value
  }
}

const forms = new WeakMap<HamurEvent, { form: MultipartForm; done?: Promise<FormData> }>()

function bodySource(event: HamurEvent): ReadableStream<Uint8Array> | null {
  const state = eventInternals(event)
  const raw = state.rawBody
  if (!raw) {
    if (state.bodyUse) throw alreadyRead()
    state.bodyUse = "multipart"
    return requestBody(event)
  }
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const bytes = await raw
      if (bytes) controller.enqueue(bytes)
      controller.close()
    },
  })
}

/** The event's multipart reader, made once; the limits are the defaults until `readMultipart` sets the caller's. */
export function multipartOf(event: HamurEvent): MultipartForm {
  let state = forms.get(event)
  if (!state) {
    const maxBodySize = eventInternals(event).maxBodySize
    const form = new MultipartForm(bodySource(event), boundaryOf(event.request.headers.get("content-type") ?? ""), {
      maxBodySize,
      maxFileSize: maxBodySize,
      maxFiles: 10,
    })
    forms.set(event, (state = { form }))
  }
  return state.form
}

const mediaType = (event: HamurEvent) =>
  (event.request.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase()

/**
 * A `multipart/form-data` body through Hamur's streaming parser, with `maxBodySize`, `maxFileSize`, `maxFiles`
 * and `onFile`; an `x-www-form-urlencoded` body read whole under `maxBodySize`; other types fail with 415. Parsed once
 * per event: a later call returns the same form, and still answers 413 when the body read is above its `maxBodySize`.
 */
export async function readMultipart(event: HamurEvent, options: FormDataOptions = {}): Promise<FormData> {
  const type = mediaType(event)
  if (type !== "multipart/form-data") return readFormData(event, options)
  const form = multipartOf(event)
  const state = forms.get(event)!
  if (state.done) {
    const read = await state.done
    if (options.maxBodySize !== undefined && form.parser.bytes > options.maxBodySize) throw tooLarge()
    return read
  }
  const maxBodySize = options.maxBodySize ?? eventInternals(event).maxBodySize
  form.parser.limits = {
    maxBodySize,
    maxFileSize: options.maxFileSize ?? maxBodySize,
    maxFiles: options.maxFiles ?? 10,
  }
  state.done = (async () => {
    if (declaresMore(event, maxBodySize)) {
      await form.parser.cancel()
      throw tooLarge()
    }
    if (form.parser.bytes > maxBodySize) throw tooLarge()
    return form.finish(options.onFile)
  })()
  return state.done
}
