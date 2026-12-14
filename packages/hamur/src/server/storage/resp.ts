import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2238 } from "../../shared/diagnostics/server/HAMUR_E2238.ts"
import { HAMUR_E2239 } from "../../shared/diagnostics/server/HAMUR_E2239.ts"
import { HAMUR_E2240 } from "../../shared/diagnostics/server/HAMUR_E2240.ts"
import { HAMUR_E2241 } from "../../shared/diagnostics/server/HAMUR_E2241.ts"

/** A reply: bulk strings are bytes, simple strings text, RESP3 maps and sets flat arrays (as RESP2 sends them), and an error inside an array a `RedisError`. */
export type RespValue = string | number | bigint | boolean | null | Uint8Array | RedisError | RespValue[]

/** An error reply of the server (`-ERR …`, `!…`); `code` is its first word. */
export class RedisError extends Error {
  readonly code: string
  constructor(message: string) {
    super(message)
    this.name = "RedisError"
    this.code = message.split(" ", 1)[0]!
  }
}

/** A write the socket refused before sending any of its bytes, so its commands may go to another connection. */
export class UnsentWriteError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = "UnsentWriteError"
  }
}

/** Where a client connects: `redis://[[user]:password@]host[:port][/db]`, `rediss://` for TLS. */
export interface RedisTarget {
  host: string
  port: number
  tls: boolean
  username?: string
  password?: string
  db: number
}

function decodeCredential(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    throw new DiagnosticError(HAMUR_E2238, {})
  }
}

/** Reads a `redis://` or `rediss://` URL; user and password are percent-decoded, the path is the database number. */
export function parseRedisUrl(url: string): RedisTarget {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new DiagnosticError(HAMUR_E2239, { got: "an invalid URL" })
  }
  if (parsed.protocol !== "redis:" && parsed.protocol !== "rediss:")
    throw new DiagnosticError(HAMUR_E2239, { got: `"${parsed.protocol}"` })
  if (!parsed.hostname) throw new DiagnosticError(HAMUR_E2240, {})
  const path = parsed.pathname.replace(/^\/+|\/+$/g, "")
  if (path && !/^(0|[1-9][0-9]{0,4})$/.test(path)) throw new DiagnosticError(HAMUR_E2241, { path })
  return {
    host: parsed.hostname.replace(/^\[|\]$/g, ""),
    port: parsed.port ? Number(parsed.port) : 6379,
    tls: parsed.protocol === "rediss:",
    ...(parsed.username ? { username: decodeCredential(parsed.username) } : {}),
    ...(parsed.password ? { password: decodeCredential(parsed.password) } : {}),
    db: path ? Number(path) : 0,
  }
}

/** True when `parseRedisUrl` reads `url`. */
export function isRedisUrl(url: unknown): url is string {
  if (typeof url !== "string") return false
  try {
    parseRedisUrl(url)
    return true
  } catch {
    return false
  }
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

/** One command as a RESP array of bulk strings. */
export function encodeCommand(args: ReadonlyArray<string | Uint8Array>): Uint8Array {
  const parts = args.map((arg) => (typeof arg === "string" ? encoder.encode(arg) : arg))
  const heads = parts.map((part) => encoder.encode(`$${part.length}\r\n`))
  const head = encoder.encode(`*${parts.length}\r\n`)
  let size = head.length
  for (let i = 0; i < parts.length; i++) size += heads[i]!.length + parts[i]!.length + 2
  const out = new Uint8Array(size)
  out.set(head)
  let at = head.length
  for (let i = 0; i < parts.length; i++) {
    out.set(heads[i]!, at)
    at += heads[i]!.length
    out.set(parts[i]!, at)
    at += parts[i]!.length
    out[at++] = 13
    out[at++] = 10
  }
  return out
}

/** Redis's own `proto-max-bulk-len` default. */
export const MAX_BULK = 512 * 1024 * 1024
/** Redis's inline limit (`PROTO_INLINE_MAX_SIZE`), for a simple string, error, number or length line. */
export const MAX_LINE = 64 * 1024
/** The most elements a JavaScript array holds. */
export const MAX_ELEMENTS = 2 ** 32 - 1

const INCOMPLETE = Symbol("incomplete")

/** An aggregate being read: its items so far and how many are still to come. */
interface Frame {
  kind: "array" | "attribute" | "push"
  items: RespValue[]
  left: number
}

/**
 * Incremental RESP2/RESP3 parser: `push` bytes as they arrive, take whole replies with `next`. Each element is consumed once
 * it is whole and an aggregate's items are kept between calls, so a reply costs time linear in its size however it is cut.
 */
export class RespReader {
  private buffer = new Uint8Array(4096)
  private start = 0
  private end = 0
  /** The buffer must reach this index before the element at `start` can be whole. */
  private need = 0
  /** Where the search for the CRLF of the line at `start` goes on. */
  private scanned = 0
  private at = 0
  private readonly stack: Frame[] = []

  push(chunk: Uint8Array): void {
    if (this.end + chunk.length > this.buffer.length) {
      const used = this.end - this.start
      if (used + chunk.length <= this.buffer.length) this.buffer.copyWithin(0, this.start, this.end)
      else {
        const grown = new Uint8Array(Math.max(this.buffer.length * 2, used + chunk.length))
        grown.set(this.buffer.subarray(this.start, this.end))
        this.buffer = grown
      }
      this.need = Math.max(0, this.need - this.start)
      this.scanned = Math.max(0, this.scanned - this.start)
      this.end = used
      this.start = 0
    }
    this.buffer.set(chunk, this.end)
    this.end += chunk.length
  }

  /** The next whole reply, `undefined` until one has arrived; push messages come back as `{ push }`. */
  next(): { value: RespValue } | { push: RespValue } | undefined {
    for (;;) {
      if (this.end < this.need) return undefined
      this.at = this.start
      let element: { value: RespValue } | Frame
      try {
        element = this.element()
      } catch (error) {
        if (error === INCOMPLETE) return undefined
        throw error
      }
      this.start = this.at
      this.need = 0
      this.scanned = this.start
      if (this.start === this.end) {
        this.start = this.end = this.scanned = 0
        if (this.buffer.length > 65536) this.buffer = new Uint8Array(4096)
      }
      const done = "kind" in element ? this.open(element) : this.add(element.value)
      if (done) return done
    }
  }

  private open(frame: Frame): { value: RespValue } | { push: RespValue } | undefined {
    if (frame.left > 0) {
      this.stack.push(frame)
      return undefined
    }
    return this.finish(frame)
  }

  private finish(frame: Frame): { value: RespValue } | { push: RespValue } | undefined {
    if (frame.kind === "attribute") return undefined
    if (frame.kind === "push") return this.stack.length ? undefined : { push: frame.items }
    return this.add(frame.items)
  }

  /** Adds a whole value to the open aggregate; gives the reply when that completes the outermost one. */
  private add(value: RespValue): { value: RespValue } | { push: RespValue } | undefined {
    const top = this.stack.at(-1)
    if (!top) return { value }
    top.items.push(value)
    if (--top.left > 0) return undefined
    this.stack.pop()
    return this.finish(top)
  }

  private incomplete(need: number): never {
    this.need = need
    throw INCOMPLETE
  }

  private line(): string {
    const { buffer, end } = this
    for (let i = Math.max(this.at, this.scanned); i < end - 1; i++) {
      if (buffer[i] === 13 && buffer[i + 1] === 10) {
        if (i - this.at > MAX_LINE) break
        const text = decoder.decode(buffer.subarray(this.at, i))
        this.at = i + 2
        return text
      }
    }
    if (end - this.at > MAX_LINE) throw new Error(`redis protocol error: a line passes ${MAX_LINE} bytes`)
    this.scanned = Math.max(this.at, end - 1)
    return this.incomplete(end + 1)
  }

  /** A length line: -1 only where `nullable`, else 0 up to `max`. */
  private length(max: number, nullable: boolean): number {
    const text = this.line()
    if (!/^-?[0-9]{1,20}$/.test(text)) throw new Error(`redis protocol error: bad length "${text.slice(0, 20)}"`)
    const length = Number(text)
    if (length === -1 && nullable) return -1
    if (length < 0) throw new Error(`redis protocol error: length ${text} is negative`)
    if (length > max) throw new Error(`redis protocol error: length ${text} passes the limit of ${max}`)
    return length
  }

  private bytes(size: number): Uint8Array {
    if (this.at + size + 2 > this.end) return this.incomplete(this.at + size + 2)
    if (this.buffer[this.at + size] !== 13 || this.buffer[this.at + size + 1] !== 10)
      throw new Error("redis protocol error: a bulk string does not end in CRLF")
    const bytes = this.buffer.slice(this.at, this.at + size)
    this.at += size + 2
    return bytes
  }

  /** One element at `at`: a whole scalar, or the header of an aggregate as a frame. */
  private element(): { value: RespValue } | Frame {
    if (this.at >= this.end) return this.incomplete(this.at + 1)
    const type = this.buffer[this.at++]!
    switch (String.fromCharCode(type)) {
      case "+":
        return { value: this.line() }
      case "-":
        return { value: new RedisError(this.line()) }
      case ":":
        return { value: Number(this.line()) }
      case "$": {
        const size = this.length(MAX_BULK, true)
        return { value: size < 0 ? null : this.bytes(size) }
      }
      case "*": {
        const count = this.length(MAX_ELEMENTS, true)
        return count < 0 ? { value: null } : { kind: "array", items: [], left: count }
      }
      case "~":
        return { kind: "array", items: [], left: this.length(MAX_ELEMENTS, false) }
      case "%":
        return { kind: "array", items: [], left: this.length(MAX_ELEMENTS / 2, false) * 2 }
      case "|":
        return { kind: "attribute", items: [], left: this.length(MAX_ELEMENTS / 2, false) * 2 }
      case ">":
        return { kind: "push", items: [], left: this.length(MAX_ELEMENTS, false) }
      case "_":
        this.line()
        return { value: null }
      case "#":
        return { value: this.line() === "t" }
      case ",": {
        const text = this.line()
        return { value: text === "inf" ? Infinity : text === "-inf" ? -Infinity : Number(text) }
      }
      case "(":
        return { value: BigInt(this.line()) }
      case "!":
        return { value: new RedisError(decoder.decode(this.bytes(this.length(MAX_BULK, false)))) }
      case "=": {
        const size = this.length(MAX_BULK, false)
        if (size < 4) throw new Error(`redis protocol error: a verbatim string of ${size} bytes has no format`)
        return { value: this.bytes(size).slice(4) }
      }
      default:
        throw new Error(`redis protocol error: unexpected reply type byte 0x${type.toString(16).padStart(2, "0")}`)
    }
  }
}

/**
 * A connected byte stream. `write` sends `bytes` or throws when it sent none of them; a returned promise that rejects with
 * `UnsentWriteError` means the same, any other rejection a broken socket.
 */
export interface RespSocket {
  write(bytes: Uint8Array): void | Promise<void>
  close(): void
  /** Whether replies are awaited, for a runtime where an idle socket should not keep the process alive. */
  busy?(busy: boolean): void
}

/** Opens a socket to `target`; `data` gets every chunk in order and `closed` is called once when the socket ends. An abort of `signal` while it connects ends the attempt and its socket. */
export type RespConnect = (
  target: RedisTarget,
  events: { data(chunk: Uint8Array): void; closed(error?: Error): void },
  signal: AbortSignal,
) => Promise<RespSocket>

/** Connecting and the handshake together, as Bun's `connectionTimeout`. */
export const CONNECT_TIMEOUT = 10_000
/** The longest wait for the next reply while one is awaited. */
export const COMMAND_TIMEOUT = 30_000

export interface RespClientOptions {
  connectTimeout?: number
  commandTimeout?: number
  /** The request a socket belongs to (Workers): a socket is written only by the request that opened it. `undefined` shares one. */
  owner?: () => object | undefined
}

interface Command {
  bytes: Uint8Array
  resolve(value: RespValue): void
  reject(error: unknown): void
  /** Set once the command went to a second connection, or for a handshake command, which never moves. */
  moved?: true
}

interface Connection {
  owner: object | undefined
  socket?: RespSocket
  ready: boolean
  closed: boolean
  /** Replaced as its owner's connection while it still had replies to read. */
  detached: boolean
  /** Written, in the order replies come back. */
  sent: Command[]
  /** Not written yet: waiting for the handshake or the next flush. */
  queue: Command[]
  flushing: boolean
  reader: RespReader
  timer?: ReturnType<typeof setTimeout>
}

function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    signal.addEventListener("abort", () => reject(signal.reason), { once: true })
    promise.then(resolve, reject)
  })
}

/**
 * One connection per owner, opened at the first command; `HELLO 3` (with `AUTH`) then `SELECT` when the URL names a
 * database, bounded by `CONNECT_TIMEOUT`. Commands of one tick go out in one write and replies are matched in order; a connection
 * with no reply for `COMMAND_TIMEOUT` while one is awaited is destroyed. A dropped socket rejects every written command; commands
 * not yet written go to one new connection, once. A command after `close` rejects.
 */
export class RespClient {
  private shared: Connection | undefined
  private readonly owned = new WeakMap<object, Connection>()
  private readonly connections = new Set<Connection>()
  private closed = false
  private readonly name: string
  private readonly connectTimeout: number
  private readonly commandTimeout: number
  private readonly owner: () => object | undefined

  constructor(
    private readonly target: RedisTarget,
    private readonly connect: RespConnect,
    options: RespClientOptions = {},
  ) {
    this.name = `${target.host.includes(":") ? `[${target.host}]` : target.host}:${target.port}`
    this.connectTimeout = options.connectTimeout ?? CONNECT_TIMEOUT
    this.commandTimeout = options.commandTimeout ?? COMMAND_TIMEOUT
    this.owner = options.owner ?? (() => undefined)
  }

  send(command: string, args: ReadonlyArray<string | Uint8Array> = []): Promise<RespValue> {
    if (this.closed) return Promise.reject(new Error(`The redis connection to ${this.name} is closed`))
    return new Promise((resolve, reject) => {
      const connection = this.take()
      connection.queue.push({ bytes: encodeCommand([command, ...args]), resolve, reject })
      this.schedule(connection)
    })
  }

  async getBuffer(key: string): Promise<Uint8Array | null> {
    return (await this.send("GET", [key])) as Uint8Array | null
  }

  async set(key: string, value: Uint8Array, ...options: string[]): Promise<RespValue> {
    return this.send("SET", [key, value, ...options])
  }

  close(): void {
    if (this.closed) return
    this.closed = true
    const error = new Error(`The redis connection to ${this.name} is closed`)
    for (const connection of this.connections) this.end(connection, error, false)
  }

  private current(owner: object | undefined): Connection | undefined {
    return owner === undefined ? this.shared : this.owned.get(owner)
  }

  private forget(connection: Connection): void {
    if (this.current(connection.owner) !== connection) return
    if (connection.owner === undefined) this.shared = undefined
    else this.owned.delete(connection.owner)
  }

  private take(): Connection {
    const owner = this.owner()
    return this.current(owner) ?? this.open(owner)
  }

  private open(owner: object | undefined): Connection {
    if (owner !== undefined) {
      // an idle socket of another request is never written again; Workers ends it with that request
      for (const other of this.connections)
        if (other.owner !== undefined && other.owner !== owner && !other.sent.length && !other.queue.length)
          this.connections.delete(other)
    }
    const connection: Connection = {
      owner,
      ready: false,
      closed: false,
      detached: false,
      sent: [],
      queue: [],
      flushing: false,
      reader: new RespReader(),
    }
    if (owner === undefined) this.shared = connection
    else this.owned.set(owner, connection)
    this.connections.add(connection)
    void this.start(connection)
    return connection
  }

  private async start(connection: Connection): Promise<void> {
    const abort = new AbortController()
    const timer = setTimeout(
      () => abort.abort(new Error(`timed out after ${this.connectTimeout} ms`)),
      this.connectTimeout,
    )
    try {
      const events = {
        data: (chunk: Uint8Array) => this.receive(connection, chunk),
        closed: (error?: Error) =>
          this.end(
            connection,
            new Error(`The redis connection to ${this.name} closed${error ? `: ${error.message}` : ""}`),
            true,
          ),
      }
      const socket = await raceAbort(this.connect(this.target, events, abort.signal), abort.signal)
      if (connection.closed) return socket.close()
      connection.socket = socket
      await raceAbort(this.handshake(connection), abort.signal)
      if (connection.closed) return
      connection.ready = true
      this.schedule(connection)
    } catch (error) {
      abort.abort(error)
      this.end(
        connection,
        new Error(`The redis connection to ${this.name} failed: ${(error as Error)?.message ?? error}`, {
          cause: error,
        }),
        false,
      )
    } finally {
      clearTimeout(timer)
    }
  }

  private async handshake(connection: Connection): Promise<void> {
    const { username, password, db } = this.target
    const auth = username !== undefined || password !== undefined
    try {
      await this.direct(connection, ["HELLO", "3", ...(auth ? ["AUTH", username ?? "default", password ?? ""] : [])])
    } catch (error) {
      if (!(error instanceof RedisError) || !/^(NOPROTO|ERR unknown command)/i.test(error.message)) throw error
      if (password !== undefined) await this.direct(connection, ["AUTH", password])
    }
    if (db) await this.direct(connection, ["SELECT", String(db)])
  }

  /** A handshake command, written at once ahead of the queue. */
  private direct(connection: Connection, args: string[]): Promise<RespValue> {
    return new Promise((resolve, reject) =>
      this.write(connection, [{ bytes: encodeCommand(args), resolve, reject, moved: true }]),
    )
  }

  private schedule(connection: Connection): void {
    if (!connection.ready || connection.flushing) return
    connection.flushing = true
    void Promise.resolve().then(() => {
      connection.flushing = false
      if (connection.ready && !connection.closed && connection.queue.length)
        this.write(connection, connection.queue.splice(0))
    })
  }

  private write(connection: Connection, commands: Command[]): void {
    let size = 0
    for (const command of commands) size += command.bytes.length
    const bytes = new Uint8Array(size)
    let at = 0
    for (const command of commands) {
      bytes.set(command.bytes, at)
      at += command.bytes.length
    }
    connection.sent.push(...commands)
    this.arm(connection)
    let written: void | Promise<void>
    try {
      if (connection.owner !== this.owner()) throw new UnsentWriteError("the socket belongs to another request")
      connection.socket!.busy?.(true)
      written = connection.socket!.write(bytes)
    } catch (error) {
      connection.sent.length -= commands.length
      this.unwritten(connection, commands, error, false)
      return
    }
    written?.catch((error: unknown) => {
      if (error instanceof UnsentWriteError) this.unwritten(connection, commands, error, true)
      else
        this.end(
          connection,
          new Error(`The redis connection to ${this.name} closed: ${(error as Error)?.message ?? error}`, {
            cause: error,
          }),
          false,
        )
    })
  }

  /**
   * The socket sent none of `commands`: this connection takes no new command, and they, with what it had not written, go to a
   * new connection once. Refused late (`late`), the socket's order is no longer known, so it ends, rejecting what it had sent.
   */
  private unwritten(connection: Connection, commands: Command[], error: unknown, late: boolean): void {
    const failure = new Error(`The redis connection to ${this.name} closed: ${(error as Error)?.message ?? error}`, {
      cause: error,
    })
    if (late) {
      const refused = new Set(commands)
      connection.sent = connection.sent.filter((command) => !refused.has(command))
    }
    const unsent = [...commands, ...connection.queue.splice(0)]
    this.forget(connection)
    connection.detached = true
    if (late || !connection.sent.length) this.end(connection, failure, false)
    for (const command of unsent) {
      if (command.moved || this.closed) {
        command.reject(failure)
        continue
      }
      command.moved = true
      const next = this.take()
      next.queue.push(command)
      this.schedule(next)
    }
  }

  /** Destroys the connection when no reply comes for `commandTimeout` while one is awaited, so a late reply is never matched. */
  private arm(connection: Connection): void {
    if (connection.timer !== undefined || !connection.sent.length) return
    connection.timer = setTimeout(() => {
      connection.timer = undefined
      this.end(
        connection,
        new Error(`The redis connection to ${this.name} timed out: no reply in ${this.commandTimeout} ms`),
        false,
      )
    }, this.commandTimeout)
  }

  private receive(connection: Connection, chunk: Uint8Array): void {
    if (connection.closed) return
    connection.reader.push(chunk)
    let replied = false
    try {
      for (let reply = connection.reader.next(); reply; reply = connection.reader.next()) {
        if ("push" in reply) continue
        const command = connection.sent.shift()
        if (!command) throw new Error("redis protocol error: a reply arrived for no command")
        replied = true
        if (reply.value instanceof RedisError) command.reject(reply.value)
        else command.resolve(reply.value)
      }
    } catch (error) {
      this.end(connection, new Error(`The redis connection to ${this.name} closed: ${(error as Error).message}`), false)
      return
    }
    if (replied) {
      clearTimeout(connection.timer)
      connection.timer = undefined
      this.arm(connection)
    }
    if (!connection.sent.length) {
      connection.socket?.busy?.(false)
      if (connection.detached)
        this.end(connection, new Error(`The redis connection to ${this.name} was replaced`), false)
    }
  }

  /** Closes `connection` and rejects what it had sent; with `retry`, commands it never wrote go to a new connection once. */
  private end(connection: Connection, error: Error, retry: boolean): void {
    if (connection.closed) return
    connection.closed = true
    clearTimeout(connection.timer)
    this.connections.delete(connection)
    this.forget(connection)
    for (const command of connection.sent.splice(0)) command.reject(error)
    const unsent = connection.queue.splice(0)
    try {
      connection.socket?.close()
    } catch {}
    for (const command of unsent) {
      if (!retry || !connection.ready || command.moved || this.closed) {
        command.reject(error)
        continue
      }
      command.moved = true
      const next = this.take()
      next.queue.push(command)
      this.schedule(next)
    }
  }
}
