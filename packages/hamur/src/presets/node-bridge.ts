import { EventEmitter } from "node:events"
import { STATUS_CODES, type IncomingMessage, type OutgoingHttpHeaders, type ServerResponse } from "node:http"
import { Readable, Writable } from "node:stream"
import type { HamurEvent } from "../server/event.ts"
import type { NodeHandler } from "../server/node-handler.ts"

type HeaderValue = string | number | readonly string[]

const TOKEN = /^[\^`\-\w!#$%&'*+.|~]+$/
const BAD_VALUE = /[^\t\x20-\x7e\x80-\xff]/
const NO_BODY = /* @__PURE__ */ new Set([101, 204, 205, 304])
const encoder = /* @__PURE__ */ new TextEncoder()

function codeError<E extends Error>(error: E, code: string): E {
  return Object.assign(error, { code })
}

function checkName(name: unknown): string {
  if (typeof name !== "string" || !TOKEN.test(name))
    throw codeError(
      new TypeError(`Header name must be a valid HTTP token ["${String(name)}"]`),
      "ERR_INVALID_HTTP_TOKEN",
    )
  return name
}

function checkValue(name: string, value: unknown): void {
  if (value === undefined)
    throw codeError(new TypeError(`Invalid value "undefined" for header "${name}"`), "ERR_HTTP_INVALID_HEADER_VALUE")
  for (const one of Array.isArray(value) ? value : [value]) {
    if (BAD_VALUE.test(String(one)))
      throw codeError(new TypeError(`Invalid character in header content ["${name}"]`), "ERR_INVALID_CHAR")
  }
}

/** Makes `names` own properties of `target`, bound to it, so they survive a `setPrototypeOf` to an Express `app.request` or `app.response`. */
function pin(target: object, names: string[]): void {
  for (const name of names) {
    let proto = Object.getPrototypeOf(target)
    let found: PropertyDescriptor | undefined
    while (proto && proto !== Object.prototype && !(found = Object.getOwnPropertyDescriptor(proto, name)))
      proto = Object.getPrototypeOf(proto)
    const { value, get, set } = found ?? {}
    if (typeof value === "function")
      Object.defineProperty(target, name, { value: value.bind(target), writable: true, configurable: true })
    else if (get)
      Object.defineProperty(target, name, {
        get: () => get.call(target),
        ...(set ? { set: (next: unknown) => set.call(target, next) } : {}),
        configurable: true,
      })
  }
}

class NodeSocket extends EventEmitter {
  remoteAddress: string | undefined
  remotePort: number | undefined
  encrypted: true | undefined
  readable = true
  writable = true
  destroyed = false
  constructor(address: string | undefined, secure: boolean) {
    super()
    this.remoteAddress = address
    this.encrypted = secure ? true : undefined
  }
  destroy(): this {
    if (this.destroyed) return this
    this.destroyed = true
    this.readable = this.writable = false
    this.emit("close")
    return this
  }
  setTimeout(): this {
    return this
  }
  setNoDelay(): this {
    return this
  }
  setKeepAlive(): this {
    return this
  }
}

class NodeRequest extends Readable {
  method: string
  url: string
  headers: Record<string, string>
  rawHeaders: string[] = []
  httpVersion = "1.1"
  httpVersionMajor = 1
  httpVersionMinor = 1
  complete = false
  aborted = false
  trailers = {}
  rawTrailers: string[] = []
  socket: NodeSocket
  connection: NodeSocket
  res?: NodeResponse
  #body: () => ReadableStream<Uint8Array>
  #reader?: ReadableStreamDefaultReader<Uint8Array>

  constructor(event: HamurEvent, socket: NodeSocket, body: () => ReadableStream<Uint8Array>) {
    super()
    const url = new URL(event.url)
    this.method = event.request.method
    this.url = `${url.pathname}${url.search}`
    this.headers = {}
    for (const [name, value] of event.request.headers) {
      this.headers[name] = value
      this.rawHeaders.push(name, value)
    }
    if (!("host" in this.headers)) {
      this.headers.host = url.host
      this.rawHeaders.push("host", url.host)
    }
    this.socket = this.connection = socket
    this.#body = body
    pin(this, [
      "_read",
      "_destroy",
      "destroy",
      "setTimeout",
      "read",
      "pipe",
      "unpipe",
      "pause",
      "resume",
      "isPaused",
      "setEncoding",
      "unshift",
    ])
  }

  setTimeout(): this {
    return this
  }

  _read(): void {
    this.#reader ??= this.method === "GET" || this.method === "HEAD" ? undefined : this.#body().getReader()
    const reader = this.#reader
    if (!reader) {
      this.complete = true
      this.push(null)
      return
    }
    reader.read().then(
      ({ done, value }) => {
        if (!done) return void this.push(value)
        this.complete = true
        this.push(null)
      },
      (error) => this.destroy(error),
    )
  }

  _destroy(error: Error | null, callback: (error?: Error | null) => void): void {
    if (!this.complete) this.aborted = true
    void this.#reader?.cancel(error ?? undefined).catch(() => {})
    callback(error)
  }
}

class NodeResponse extends Writable {
  statusCode = 200
  statusMessage: string | undefined = undefined
  sendDate = false
  req: NodeRequest
  socket: NodeSocket
  connection: NodeSocket
  #headers = new Map<string, [string, HeaderValue]>()
  #head = false
  #controller?: ReadableStreamDefaultController<Uint8Array>
  #pending?: () => void
  #answered: (response: Response) => void
  #failed: (error: unknown) => void
  #method: string

  constructor(req: NodeRequest, answered: (response: Response) => void, failed: (error: unknown) => void) {
    super({ decodeStrings: false })
    this.req = req
    this.socket = this.connection = req.socket
    this.#answered = answered
    this.#failed = failed
    this.#method = req.method
    req.res = this
    pin(this, [
      "write",
      "end",
      "destroy",
      "cork",
      "uncork",
      "setDefaultEncoding",
      "_write",
      "_final",
      "_destroy",
      "writableEnded",
      "writableFinished",
      "writableLength",
      "writableHighWaterMark",
      "writableNeedDrain",
      "destroyed",
      "setHeader",
      "getHeader",
      "getHeaders",
      "getHeaderNames",
      "hasHeader",
      "removeHeader",
      "appendHeader",
      "writeHead",
      "flushHeaders",
      "setTimeout",
      "writeContinue",
      "writeProcessing",
      "writeEarlyHints",
      "addTrailers",
      "_implicitHeader",
    ])
    Object.defineProperties(this, {
      headersSent: { get: () => this.#head, configurable: true },
      finished: { get: () => this.writableEnded, configurable: true },
    })
  }

  setHeader(name: string, value: HeaderValue): this {
    this.#assertOpen()
    checkName(name)
    checkValue(name, value)
    this.#headers.set(name.toLowerCase(), [name, value])
    return this
  }

  appendHeader(name: string, value: string | readonly string[]): this {
    this.#assertOpen()
    checkName(name)
    checkValue(name, value)
    const held = this.#headers.get(name.toLowerCase())
    if (!held) return this.setHeader(name, value)
    const joined = [
      ...(Array.isArray(held[1]) ? held[1] : [String(held[1])]),
      ...(Array.isArray(value) ? value : [value as string]),
    ]
    this.#headers.set(name.toLowerCase(), [held[0], joined])
    return this
  }

  getHeader(name: string): HeaderValue | undefined {
    return this.#headers.get(String(name).toLowerCase())?.[1]
  }

  getHeaders(): OutgoingHttpHeaders {
    const all: OutgoingHttpHeaders = Object.create(null)
    for (const [key, [, value]] of this.#headers) all[key] = value as string | string[]
    return all
  }

  getHeaderNames(): string[] {
    return [...this.#headers.keys()]
  }

  hasHeader(name: string): boolean {
    return this.#headers.has(String(name).toLowerCase())
  }

  removeHeader(name: string): void {
    this.#assertOpen()
    this.#headers.delete(String(name).toLowerCase())
  }

  writeHead(status: number, ...rest: unknown[]): this {
    this.#assertOpen()
    if (!Number.isInteger(status) || status < 100 || status > 999)
      throw codeError(new RangeError(`Invalid status code: ${status}`), "ERR_HTTP_INVALID_STATUS_CODE")
    const [message, extra] = typeof rest[0] === "string" ? [rest[0], rest[1]] : [undefined, rest[0]]
    if (message !== undefined) this.statusMessage = message
    if (Array.isArray(extra)) {
      for (let index = 0; index < extra.length; index += 2)
        this.setHeader(extra[index] as string, extra[index + 1] as string)
    } else if (extra && typeof extra === "object") {
      for (const [name, value] of Object.entries(extra)) this.setHeader(name, value as HeaderValue)
    }
    this.statusCode = status
    this.#head = true
    return this
  }

  _implicitHeader(): void {
    this.writeHead(this.statusCode)
  }

  flushHeaders(): void {
    if (!this.#head) this._implicitHeader()
    this.#open()
  }

  setTimeout(): this {
    return this
  }

  writeContinue(): void {}

  writeProcessing(): void {}

  writeEarlyHints(): void {}

  addTrailers(): void {}

  _write(chunk: string | Uint8Array, encoding: BufferEncoding, callback: (error?: Error | null) => void): void {
    if (!this.#head) this._implicitHeader()
    const controller = this.#open()
    if (!controller) return callback()
    controller.enqueue(
      typeof chunk === "string"
        ? /^utf-?8$/i.test(encoding)
          ? encoder.encode(chunk)
          : Buffer.from(chunk, encoding)
        : chunk,
    )
    if ((controller.desiredSize ?? 1) > 0) callback()
    else this.#pending = callback
  }

  end(...args: unknown[]): this {
    if (!this.#head) this._implicitHeader()
    return (super.end as (...rest: unknown[]) => this).apply(this, args)
  }

  _final(callback: (error?: Error | null) => void): void {
    if (!this.#head) this._implicitHeader()
    const controller = this.#open()
    try {
      controller?.close()
    } catch {}
    callback()
  }

  _destroy(error: Error | null, callback: (error?: Error | null) => void): void {
    this.#open()
    if (!this.writableFinished && !this.#closed) {
      this.#closed = true
      try {
        this.#controller?.error(error ?? new Error("The response was destroyed"))
      } catch {}
    }
    this.#pending?.()
    this.#pending = undefined
    callback(error)
  }

  #closed = false
  #opened = false

  #open(): ReadableStreamDefaultController<Uint8Array> | undefined {
    if (this.#opened) return this.#controller
    this.#opened = true
    const status = this.statusCode
    const headers = new Headers()
    for (const [name, value] of this.#headers.values()) {
      if (name.toLowerCase() === "transfer-encoding") continue
      if (Array.isArray(value)) for (const one of value) headers.append(name, one)
      else headers.set(name, String(value))
    }
    const hollow = NO_BODY.has(status) || this.#method === "HEAD"
    const init = { status, statusText: this.statusMessage ?? STATUS_CODES[status] ?? "", headers }
    try {
      if (hollow) {
        this.#answered(new Response(null, init))
        return undefined
      }
      return this.#stream(init)
    } catch (error) {
      this.#failed(error)
      return undefined
    }
  }

  #stream(init: ResponseInit): ReadableStreamDefaultController<Uint8Array> | undefined {
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => void (this.#controller = controller),
      pull: () => {
        // The callback can synchronously queue the next write.
        const pending = this.#pending
        this.#pending = undefined
        pending?.()
      },
      cancel: () => {
        this.#closed = true
        this.destroy()
      },
    })
    this.#answered(new Response(body, init))
    return this.#controller
  }

  #assertOpen(): void {
    if (this.#head)
      throw codeError(new Error("Cannot set headers after they are sent to the client"), "ERR_HTTP_HEADERS_SENT")
  }
}

/** Runs `handler` on a request and a response made from `event`; the answer is the `Response` at the first write or `end`, its body the later writes, and `undefined` where `next()` was called. */
export function runNodeHandler(
  event: HamurEvent,
  handler: NodeHandler,
  { address, body }: { address: string | undefined; body: () => ReadableStream<Uint8Array> },
): Promise<Response | undefined> {
  const { request } = event
  const secure = new URL(event.url).protocol === "https:"
  const socket = new NodeSocket(address, secure)
  const req = new NodeRequest(event, socket, body)
  return new Promise<Response | undefined>((resolve, reject) => {
    let settled = false
    const answer = (response: Response) => {
      if (settled) return
      settled = true
      resolve(response)
    }
    const fail = (error: unknown) => {
      if (!settled) {
        settled = true
        reject(error)
      } else {
        event.log.child({ name: "hamur" }).error(error)
        if (!res.destroyed) res.destroy(error instanceof Error ? error : new Error(String(error)))
      }
    }
    const res: NodeResponse = new NodeResponse(req, answer, fail)
    req.on("error", fail)
    res.on("error", () => {})
    const next = (error?: unknown) => {
      if (settled) return
      settled = true
      if (error === undefined || error === null) resolve(undefined)
      else reject(error)
    }
    const abort = () => {
      if (!settled) {
        settled = true
        reject(request.signal.reason)
      }
      req.destroy()
      res.destroy()
      socket.destroy()
    }
    if (request.signal.aborted) return abort()
    request.signal.addEventListener("abort", abort, { once: true })
    res.on("close", () => request.signal.removeEventListener("abort", abort))
    try {
      Promise.resolve(handler(req as unknown as IncomingMessage, res as unknown as ServerResponse, next)).catch(fail)
    } catch (error) {
      fail(error)
    }
  })
}
