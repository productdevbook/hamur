import { socketHandlers } from "../server/socket-peers.ts"
import { createHash } from "node:crypto"
import { STATUS_CODES, type IncomingMessage } from "node:http"
import type { Duplex } from "node:stream"
import { constants, deflateRaw, inflateRaw } from "node:zlib"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2162 } from "../shared/diagnostics/server/HAMUR_E2162.ts"
import { useLogger } from "../server/event.ts"
import {
  addPublisher,
  CLOSE_TIMEOUT,
  MAX_BACKPRESSURE,
  type PlatformSocket,
  type SocketBinding,
  type WebSocketData,
} from "../server/websocket.ts"

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
const KEY = /^[A-Za-z0-9+/]{21}[AQgw]==$/
export { CLOSE_TIMEOUT }
/** Bytes below which a message is sent uncompressed on a socket that negotiated `permessage-deflate`. */
export const COMPRESS_THRESHOLD = 1024
/** Frames one fragmented message may have; one more closes with 1009. */
export const MAX_FRAGMENTS = 4096

export const OPCODE = { continuation: 0, text: 1, binary: 2, close: 8, ping: 9, pong: 10 } as const

const encoder = new TextEncoder()
const strict = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })
const DEFLATE_TAIL = new Uint8Array([0x00, 0x00, 0xff, 0xff])
const DEFLATE_EXTENSION = "permessage-deflate; server_no_context_takeover; client_no_context_takeover"

/** RFC 6455 §4.2.2: the `Sec-WebSocket-Accept` of a `Sec-WebSocket-Key`. */
export function acceptKey(key: string): string {
  return createHash("sha1")
    .update(key + GUID)
    .digest("base64")
}

/** RFC 6455 §4.2.1: a key is the base64 of 16 bytes and the version is 13. */
export function validHandshake(headers: IncomingMessage["headers"]): boolean {
  const key = headers["sec-websocket-key"]
  const version = headers["sec-websocket-version"]
  return typeof key === "string" && KEY.test(key.trim()) && typeof version === "string" && version.trim() === "13"
}

export interface Frame {
  fin: boolean
  opcode: number
  /** RSV1 of `permessage-deflate`: the first frame of a compressed message. */
  compressed: boolean
  payload: Uint8Array<ArrayBuffer>
}

/** The `permessage-deflate` parameters of one socket; `windowBits` is the server's window (RFC 7692 §7.1.2). */
export interface Deflate {
  header: string
  windowBits: number
}

/**
 * RFC 7692 §5, §7: the first `permessage-deflate` offer of a `Sec-WebSocket-Extensions` header Hamur accepts, answered with
 * no context takeover both ways; an offer with an unknown, repeated or invalid parameter is declined.
 */
export function negotiateDeflate(header: string | undefined): Deflate | undefined {
  for (const offer of header?.split(",") ?? []) {
    const [name, ...params] = offer.split(";").map((part) => part.trim())
    if (name?.toLowerCase() !== "permessage-deflate") continue
    const accepted = deflateOffer(params)
    if (accepted) return accepted
  }
  return undefined
}

function deflateOffer(params: string[]): Deflate | undefined {
  const seen = new Set<string>()
  let windowBits: number | undefined
  for (const param of params) {
    const at = param.indexOf("=")
    const key = (at < 0 ? param : param.slice(0, at)).trim().toLowerCase()
    const value =
      at < 0
        ? undefined
        : param
            .slice(at + 1)
            .trim()
            .replace(/^"(.*)"$/, "$1")
    if (seen.has(key)) return undefined
    seen.add(key)
    if (key === "server_no_context_takeover" || key === "client_no_context_takeover") {
      if (value !== undefined) return undefined
    } else if (key === "client_max_window_bits") {
      if (value !== undefined && !/^(?:[89]|1[0-5])$/.test(value)) return undefined
    } else if (key === "server_max_window_bits") {
      // zlib has no raw deflate with an 8-bit window, so an offer that requires one is declined.
      if (value === undefined || !/^(?:9|1[0-5])$/.test(value)) return undefined
      windowBits = Number(value)
    } else return undefined
  }
  return {
    header: windowBits === undefined ? DEFLATE_EXTENSION : `${DEFLATE_EXTENSION}; server_max_window_bits=${windowBits}`,
    windowBits: windowBits ?? 15,
  }
}

/** The longest wire form of a compressed message that may inflate to `max` bytes: deflate stores incompressible data with a few bytes per block. */
function deflatedBound(max: number): number {
  return max + (max >> 10) + 64
}

/** A violation of the protocol by the client; `code` is the close code the server answers with. */
export class FrameError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message)
  }
}

/** Reads masked client frames from TCP chunks of any size; a payload longer than `maxPayload` fails before it is buffered. */
export class FrameParser {
  #chunks: Uint8Array[] = []
  #length = 0
  /** The fragmented message being read: its bytes so far and the most it may have. */
  #message?: { size: number; limit: number; frames: number }

  /** `deflate`: `permessage-deflate` was negotiated, so RSV1 marks the first frame of a compressed message. */
  constructor(
    readonly maxPayload: number,
    readonly deflate = false,
  ) {}

  /** Calls `onFrame` for every whole frame; throws a `FrameError` after delivering the frames before it. */
  push(chunk: Uint8Array, onFrame: (frame: Frame) => void): void {
    if (chunk.byteLength) {
      this.#chunks.push(chunk)
      this.#length += chunk.byteLength
    }
    for (let frame = this.#next(); frame; frame = this.#next()) onFrame(frame)
  }

  #next(): Frame | undefined {
    if (this.#length < 2) return undefined
    const head = this.#peek(Math.min(this.#length, 10))
    const fin = (head[0]! & 0x80) !== 0
    const opcode = head[0]! & 0x0f
    const compressed = (head[0]! & 0x40) !== 0
    if (head[0]! & 0x30 || (compressed && !this.deflate)) throw new FrameError(1002, "reserved bits set")
    if ((opcode > OPCODE.binary && opcode < OPCODE.close) || opcode > OPCODE.pong)
      throw new FrameError(1002, `unknown opcode ${opcode}`)
    if (!(head[1]! & 0x80)) throw new FrameError(1002, "client frame is not masked")
    let length = head[1]! & 0x7f
    let offset = 2
    const message = this.#message
    if (opcode >= OPCODE.close) {
      if (!fin) throw new FrameError(1002, "fragmented control frame")
      if (length > 125) throw new FrameError(1002, "control frame above 125 bytes")
      if (compressed) throw new FrameError(1002, "compressed control frame")
    } else if (opcode === OPCODE.continuation) {
      if (!message) throw new FrameError(1002, "continuation frame without a first frame")
      if (compressed) throw new FrameError(1002, "RSV1 set on a continuation frame")
      if (message.frames >= MAX_FRAGMENTS) throw new FrameError(1009, "message in too many fragments")
    } else if (message) throw new FrameError(1002, "new data frame inside a fragmented message")
    if (length === 126) {
      if (head.length < 4) return undefined
      length = (head[2]! << 8) | head[3]!
      offset = 4
    } else if (length === 127) {
      if (head.length < 10) return undefined
      const high = ((head[2]! << 24) | (head[3]! << 16) | (head[4]! << 8) | head[5]!) >>> 0
      const low = ((head[6]! << 24) | (head[7]! << 16) | (head[8]! << 8) | head[9]!) >>> 0
      if (high & 0x80000000) throw new FrameError(1002, "payload length has its most significant bit set")
      length = high * 2 ** 32 + low
      offset = 10
    }
    const limit =
      message && opcode === OPCODE.continuation
        ? message.limit
        : compressed
          ? deflatedBound(this.maxPayload)
          : this.maxPayload
    const size = (opcode === OPCODE.continuation ? (message?.size ?? 0) : 0) + length
    if (size > limit) throw new FrameError(1009, "message too big")
    if (this.#length < offset + 4 + length) return undefined
    this.#take(offset)
    const mask = this.#take(4)
    const payload = this.#take(length)
    for (let i = 0; i < length; i++) payload[i] = payload[i]! ^ mask[i & 3]!
    if (opcode < OPCODE.close)
      this.#message = fin
        ? undefined
        : { size, limit, frames: (opcode === OPCODE.continuation ? message!.frames : 0) + 1 }
    return { fin, opcode, compressed, payload }
  }

  #peek(count: number): Uint8Array {
    const out = new Uint8Array(count)
    let filled = 0
    for (const chunk of this.#chunks) {
      const part = chunk.subarray(0, count - filled)
      out.set(part, filled)
      filled += part.byteLength
      if (filled === count) break
    }
    return out
  }

  #take(count: number): Uint8Array<ArrayBuffer> {
    const out = new Uint8Array(count)
    let filled = 0
    while (filled < count) {
      const chunk = this.#chunks[0]!
      const size = Math.min(chunk.byteLength, count - filled)
      out.set(chunk.subarray(0, size), filled)
      filled += size
      if (size === chunk.byteLength) this.#chunks.shift()
      else this.#chunks[0] = chunk.subarray(size)
    }
    this.#length -= count
    return out
  }
}

/** One unmasked server frame with FIN set; `compressed` sets RSV1. */
export function encodeFrame(opcode: number, payload: Uint8Array, compressed = false): Uint8Array<ArrayBuffer> {
  const length = payload.byteLength
  const offset = length < 126 ? 2 : length < 65_536 ? 4 : 10
  const frame = new Uint8Array(offset + length)
  frame[0] = 0x80 | (compressed ? 0x40 : 0) | opcode
  if (offset === 2) frame[1] = length
  else if (offset === 4) {
    frame[1] = 126
    frame[2] = length >>> 8
    frame[3] = length & 0xff
  } else {
    frame[1] = 127
    const view = new DataView(frame.buffer)
    view.setUint32(2, Math.floor(length / 2 ** 32))
    view.setUint32(6, length >>> 0)
  }
  frame.set(payload, offset)
  return frame
}

function closePayload(code: number | undefined, reason: string): Uint8Array {
  if (code === undefined) return new Uint8Array(0)
  const text = encoder.encode(reason)
  if (text.byteLength > 123) throw new DiagnosticError(HAMUR_E2162, {})
  const payload = new Uint8Array(2 + text.byteLength)
  payload[0] = (code >>> 8) & 0xff
  payload[1] = code & 0xff
  payload.set(text, 2)
  return payload
}

function validCloseCode(code: number): boolean {
  return (code >= 1000 && code <= 1003) || (code >= 1007 && code <= 1014) || (code >= 3000 && code <= 4999)
}

type Events = ReturnType<typeof socketHandlers>

/** Messages, and their payload bytes, a socket may have waiting for its hook queue before its stream is paused. */
export const MAX_PENDING = { messages: 1024, bytes: 16 * 1024 * 1024 }

/** What `nodeWebSockets` is built with. */
export interface NodeWebSocketOptions {
  /** `server.maxBodySize`: the largest message; a longer frame closes with 1009. */
  maxPayload: number
  /** Bytes buffered for one peer before it is closed with 1008, for a route without `maxBackpressure`; `MAX_BACKPRESSURE` by default. */
  maxBackpressure?: number
}

/** A message read whole: `size` is its inflated length, 0 for one that was not compressed. */
interface Inflated {
  value: string | Uint8Array
  size: number
}

/** One upgraded `node:http` socket, in the shape `socketHandlers()` dispatches to. */
class NodeSocket implements PlatformSocket {
  #state: "open" | "closing" | "closed" = "open"
  #closed?: { code: number; reason: string }
  #timer?: ReturnType<typeof setTimeout>
  #ended = false
  #pending = { messages: 0, bytes: 0 }
  /** The fragmented message being read: text is decoded as it arrives, binary and compressed parts are kept. */
  #fragments?: { opcode: number; compressed: boolean; parts: Uint8Array[]; text: string[]; size: number }
  /** The last message still being inflated; later messages wait for it, so `message` sees them in order and one inflates at a time. */
  #inbound?: Promise<void>
  /** Inflated bytes handed to the hook queue whose hook has not run; the next inflate waits while they reach `MAX_PENDING.bytes`. */
  #held = 0
  #room: Array<() => void> = []
  /** A message failed to inflate, so the ones read after it are dropped. */
  #broken = false
  /** The last write waiting for a deflate; later writes go after it. */
  #outbound?: Promise<void>
  /** Payload bytes of frames waiting in the outbound chain, counted toward `maxBackpressure` until written. */
  #queued = 0
  readonly #utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })
  readonly #parser: FrameParser
  readonly #maxPayload: number
  readonly #maxBackpressure: number
  readonly #onData = (chunk: Uint8Array) => this.receive(chunk)
  /** A write flushed: `drain` runs once nothing is left buffered. */
  readonly #flushed = () => {
    if (this.#state === "open" && this.getBufferedAmount() === 0) void this.events.drain(this)
  }

  constructor(
    readonly data: SocketBinding,
    readonly stream: Duplex,
    readonly events: Events,
    options: NodeWebSocketOptions,
    readonly deflate: Deflate | undefined,
    onEnd: () => void,
  ) {
    this.#maxPayload = options.maxPayload
    this.#parser = new FrameParser(options.maxPayload, deflate !== undefined)
    this.#maxBackpressure = data.hooks.maxBackpressure ?? options.maxBackpressure ?? MAX_BACKPRESSURE
    stream.on("data", this.#onData)
    stream.on("error", () => stream.destroy())
    // A FIN without a close frame: the socket may be half-open (allowHalfOpen on Bun's node:http), so nothing else ends it.
    stream.once("end", () => stream.destroy())
    stream.once("close", () => {
      clearTimeout(this.#timer)
      this.#state = "closed"
      onEnd()
      const { code, reason } = this.#closed ?? { code: 1006, reason: "" }
      if (this.#inbound) void this.#inbound.then(() => events.close(this, code, reason))
      else void events.close(this, code, reason)
    })
  }

  receive(chunk: Uint8Array): void {
    if (this.#ended || this.#state === "closed") return
    try {
      this.#parser.push(chunk, (frame) => this.#frame(frame))
    } catch (error) {
      if (error instanceof FrameError) return this.#fail(error.code, error.message)
      useLogger().child({ name: "hamur" }).error(error)
      this.stream.destroy()
    }
  }

  send(data: WebSocketData): void {
    if (this.#state !== "open") return
    const [opcode, payload]: [number, Uint8Array] =
      typeof data === "string"
        ? [OPCODE.text, encoder.encode(data)]
        : [OPCODE.binary, data instanceof ArrayBuffer ? new Uint8Array(data) : data]
    const size = payload.byteLength
    if (!this.deflate || size < COMPRESS_THRESHOLD) {
      const frame = encodeFrame(opcode, payload)
      this.#ordered(() => this.#write(frame), undefined, size)
      return this.#checkBackpressure()
    }
    let compressed: Uint8Array | undefined
    const deflated = new Promise<void>((resolve) => {
      // The payload is read on zlib's thread after `send` returned, so a caller's buffer is copied first.
      deflateRaw(
        typeof data === "string" ? payload : payload.slice(),
        { finishFlush: constants.Z_SYNC_FLUSH, windowBits: this.deflate!.windowBits },
        (error, result) => {
          if (error) {
            useLogger().child({ name: "hamur" }).error(error)
            this.stream.destroy()
            return resolve()
          }
          compressed = encodeFrame(opcode, result.subarray(0, result.byteLength - DEFLATE_TAIL.byteLength), true)
          resolve()
        },
      )
    })
    this.#ordered(
      () => {
        if (compressed) this.#write(compressed)
      },
      deflated,
      size,
    )
    this.#checkBackpressure()
  }

  #checkBackpressure(): void {
    if (this.#state === "open" && this.getBufferedAmount() > this.#maxBackpressure) this.#fail(1008, "backpressure")
  }

  /** What `peer.send` returns: bytes in the stream's buffer plus the frames still waiting for a deflate. */
  getBufferedAmount(): number {
    return this.stream.writableLength + this.#queued
  }

  ping(): void {
    if (this.#state === "open") this.#write(encodeFrame(OPCODE.ping, new Uint8Array(0)))
  }

  close(code?: number, reason = ""): void {
    if (this.#state !== "open") return
    const payload = closePayload(code, reason)
    this.#state = "closing"
    this.#closed = { code: code ?? 1005, reason: code === undefined ? "" : reason }
    this.#ordered(() => this.#write(encodeFrame(OPCODE.close, payload)))
    this.#timer ??= setTimeout(() => this.stream.destroy(), CLOSE_TIMEOUT)
  }

  /** Ends the connection without a close frame; `close` runs with `1006`. */
  terminate(): void {
    if (this.#state === "closed") return
    this.#closed = undefined
    this.stream.destroy()
  }

  /** Runs `task` once `ready` settled and after the writes still waiting for a deflate, so frames leave in the order they were sent. */
  #ordered(task: () => void, ready?: Promise<void>, size = 0): void {
    if (!ready && !this.#outbound) return task()
    this.#queued += size
    const next = Promise.all([this.#outbound, ready]).then(() => {
      this.#queued -= size
      task()
    })
    this.#outbound = next
    void next.then(() => {
      if (this.#outbound === next) this.#outbound = undefined
    })
  }

  #end(): void {
    if (this.#ended) return
    this.#ended = true
    this.#state = "closing"
    this.stream.off("data", this.#onData)
    this.stream.resume()
    this.#ordered(() => this.stream.end(() => this.stream.destroy()))
    this.#timer ??= setTimeout(() => this.stream.destroy(), CLOSE_TIMEOUT)
  }

  #frame(frame: Frame): void {
    if (this.#ended || this.#state === "closed") return
    this.events.alive(this)
    switch (frame.opcode) {
      case OPCODE.text:
      case OPCODE.binary:
      case OPCODE.continuation:
        return this.#data(frame)
      case OPCODE.ping:
        if (this.#state === "open") this.#write(encodeFrame(OPCODE.pong, frame.payload))
        return
      case OPCODE.close:
        return this.#peerClose(frame.payload)
    }
  }

  #data(frame: Frame): void {
    if (this.#state !== "open") return
    if (frame.opcode !== OPCODE.continuation) {
      if (frame.fin && !frame.compressed)
        return this.#message(
          frame.payload.byteLength,
          frame.opcode === OPCODE.binary ? frame.payload : this.#text(frame.payload),
        )
      this.#fragments = { opcode: frame.opcode, compressed: frame.compressed, parts: [], text: [], size: 0 }
    }
    const message = this.#fragments!
    message.size += frame.payload.byteLength
    if (message.opcode === OPCODE.text && !message.compressed) {
      const part = this.#text(frame.payload, !frame.fin)
      if (part) message.text.push(part)
    } else if (frame.payload.byteLength) message.parts.push(frame.payload)
    if (!frame.fin) return
    this.#fragments = undefined
    if (message.compressed)
      return this.#message(message.size, () => this.#inflate(message.parts, message.opcode === OPCODE.text))
    this.#message(message.size, message.opcode === OPCODE.text ? message.text.join("") : concat(message.parts))
  }

  #message(size: number, message: string | Uint8Array | (() => Promise<Inflated | undefined>)): void {
    this.#pending.messages++
    this.#pending.bytes += size
    this.#pauseWhenFull()
    if (typeof message !== "function" && !this.#inbound) return this.#deliver(size, { value: message, size: 0 })
    const ready = (this.#inbound ?? Promise.resolve()).then(async () => {
      if (typeof message !== "function") return { value: message, size: 0 }
      if (this.#broken) return undefined
      await this.#roomToInflate()
      return this.#broken ? undefined : message()
    })
    const handed: Promise<void> = ready.then((inflated) => {
      if (this.#inbound === handed) this.#inbound = undefined
      if (!inflated || this.#broken) return this.#settle(size, 0)
      this.#deliver(size, inflated)
    })
    this.#inbound = handed
  }

  /** Hands a message to the hook queue; its inflated bytes count toward the pause until its hook ran. */
  #deliver(size: number, inflated: Inflated): void {
    this.#pending.bytes += inflated.size
    this.#held += inflated.size
    this.#pauseWhenFull()
    void this.events.message(this, inflated.value).then(() => {
      this.#held -= inflated.size
      this.#settle(size, inflated.size)
    })
  }

  #settle(size: number, inflated: number): void {
    const pending = this.#pending
    pending.messages--
    pending.bytes -= size + inflated
    while (this.#held < MAX_PENDING.bytes && this.#room.length) this.#room.shift()!()
    if (
      !this.#ended &&
      this.stream.isPaused() &&
      pending.messages < MAX_PENDING.messages &&
      pending.bytes < MAX_PENDING.bytes
    )
      this.stream.resume()
  }

  #pauseWhenFull(): void {
    if (this.#pending.messages >= MAX_PENDING.messages || this.#pending.bytes >= MAX_PENDING.bytes) this.stream.pause()
  }

  #roomToInflate(): Promise<void> {
    return this.#held < MAX_PENDING.bytes ? Promise.resolve() : new Promise((resolve) => this.#room.push(resolve))
  }

  /** RFC 7692 §7.2.2: the payload plus the tail the sender removed, inflated with no shared window and at most `maxPayload` bytes out. */
  #inflate(parts: Uint8Array[], text: boolean): Promise<Inflated | undefined> {
    return new Promise((resolve) => {
      inflateRaw(
        concat([...parts, DEFLATE_TAIL]),
        { finishFlush: constants.Z_SYNC_FLUSH, maxOutputLength: this.#maxPayload },
        (error, result) => {
          if (error) {
            const tooBig = (error as { code?: string }).code === "ERR_BUFFER_TOO_LARGE" || error instanceof RangeError
            return resolve(this.#refuse(tooBig ? 1009 : 1007, tooBig ? "message too big" : "invalid compressed data"))
          }
          const bytes = new Uint8Array(result.buffer, result.byteOffset, result.byteLength)
          if (!text) return resolve({ value: bytes, size: bytes.byteLength })
          try {
            resolve({ value: strict.decode(bytes), size: bytes.byteLength })
          } catch {
            resolve(this.#refuse(1007, "text is not UTF-8"))
          }
        },
      )
    })
  }

  #refuse(code: number, reason: string): undefined {
    this.#broken = true
    this.#fail(code, reason)
    return undefined
  }

  /** Decodes text strictly; with `more`, a code point split at the end waits for the next fragment. */
  #text(payload: Uint8Array, more = false): string {
    try {
      return this.#utf8.decode(payload, { stream: more })
    } catch {
      throw new FrameError(1007, "text is not UTF-8")
    }
  }

  #peerClose(payload: Uint8Array): void {
    if (payload.byteLength === 1) throw new FrameError(1002, "close frame of one byte")
    const code = payload.byteLength ? (payload[0]! << 8) | payload[1]! : 1005
    if (payload.byteLength && !validCloseCode(code)) throw new FrameError(1002, `close code ${code}`)
    let reason: string
    try {
      reason = strict.decode(payload.subarray(2))
    } catch {
      throw new FrameError(1007, "close reason is not UTF-8")
    }
    if (this.#state === "open") {
      this.#state = "closing"
      this.#closed = { code, reason }
      const answer = payload.slice(0, 2)
      this.#ordered(() => this.#write(encodeFrame(OPCODE.close, answer)))
    }
    this.#end()
  }

  #fail(code: number, reason: string): void {
    if (this.#state === "closed") return
    if (this.#state === "open") {
      this.#state = "closing"
      this.#closed = { code, reason }
      const payload = closePayload(code, reason)
      this.#ordered(() => this.#write(encodeFrame(OPCODE.close, payload)))
    }
    this.#end()
  }

  #write(bytes: Uint8Array): void {
    if (this.stream.destroyed || !this.stream.writable) return
    this.stream.write(bytes, this.#flushed)
    this.#checkBackpressure()
  }

  destroy(): void {
    this.stream.destroy()
  }
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  if (parts.length === 1) return parts[0] as Uint8Array<ArrayBuffer>
  const out = new Uint8Array(parts.reduce((total, part) => total + part.byteLength, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.byteLength
  }
  return out
}

/** Writes `response` to a raw socket as an HTTP/1.1 answer, then ends it. */
export async function writeRawResponse(stream: Duplex, response: Response): Promise<void> {
  const lines = [`HTTP/1.1 ${response.status} ${response.statusText || STATUS_CODES[response.status] || ""}`]
  for (const [name, value] of response.headers)
    if (name !== "connection" && name !== "transfer-encoding" && name !== "keep-alive") lines.push(`${name}: ${value}`)
  lines.push("connection: close", "", "")
  if (stream.destroyed) return void response.body?.cancel().catch(() => {})
  const timer = setTimeout(() => stream.destroy(), CLOSE_TIMEOUT)
  stream.once("close", () => clearTimeout(timer))
  stream.resume()
  stream.write(lines.join("\r\n"))
  if (response.body) {
    const reader = response.body.getReader()
    try {
      for (let next = await reader.read(); !next.done && !stream.destroyed; next = await reader.read()) {
        if (!stream.write(next.value))
          await new Promise<void>((resolve) => stream.once("drain", resolve).once("close", resolve))
      }
    } catch {
      stream.destroy()
    } finally {
      void reader.cancel().catch(() => {})
    }
  }
  stream.end(() => stream.destroy())
}

/** One `upgrade` event in progress: `upgrade` is the event's platform upgrade, `finish` writes the 101 or the answer. */
export interface PendingUpgrade {
  upgrade(data: unknown, headers: Headers): boolean
  finish(response: Response): Promise<void>
}

/** The sockets of a `node:http` server; `accept` takes each `upgrade` event, `closeAll` runs at drain. `publish` of `hamur/server` reaches its `topics`. */
export function nodeWebSockets(options: NodeWebSocketOptions) {
  const events = socketHandlers()
  const open = new Set<NodeSocket>()
  const unpublish = addPublisher((topic, data, json, value) =>
    events.topics.publish(topic, data, undefined, json, value),
  )
  return {
    topics: events.topics,
    accept(req: IncomingMessage, stream: Duplex, head: Uint8Array): PendingUpgrade {
      let taken: { binding: SocketBinding; headers: Headers } | undefined
      return {
        upgrade(data, headers) {
          if (!validHandshake(req.headers) || stream.destroyed) return false
          taken = { binding: data as SocketBinding, headers: new Headers(headers) }
          return true
        },
        async finish(response) {
          if (!taken) return writeRawResponse(stream, response)
          void response.body?.cancel().catch(() => {})
          if (stream.destroyed) return
          const lines = [
            "HTTP/1.1 101 Switching Protocols",
            "upgrade: websocket",
            "connection: Upgrade",
            `sec-websocket-accept: ${acceptKey(String(req.headers["sec-websocket-key"]).trim())}`,
          ]
          for (const [name, value] of taken.headers) {
            if (
              ![
                "upgrade",
                "connection",
                "sec-websocket-accept",
                "sec-websocket-extensions",
                "content-length",
                "transfer-encoding",
              ].includes(name)
            )
              lines.push(`${name}: ${value}`)
          }
          const deflate = taken.binding.hooks.compress
            ? negotiateDeflate(req.headers["sec-websocket-extensions"])
            : undefined
          if (deflate) lines.push(`sec-websocket-extensions: ${deflate.header}`)
          lines.push("", "")
          stream.write(lines.join("\r\n"))
          const socket = new NodeSocket(taken.binding, stream, events, options, deflate, () => open.delete(socket))
          open.add(socket)
          void events.open(socket)
          if (head.byteLength) socket.receive(head)
        },
      }
    },
    /** Sends `1001` to every open socket. */
    closeAll(): void {
      unpublish()
      for (const socket of open) socket.close(1001, "server shutting down")
    },
    destroyAll(): void {
      unpublish()
      for (const socket of open) socket.destroy()
    },
  }
}
