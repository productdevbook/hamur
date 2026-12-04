import type { Socket } from "node:net"

/** One SMTP connection of a runtime, plain or over TLS. */
export interface SmtpSocket {
  /** The next bytes; undefined once the server ended the connection. */
  read(): Promise<Uint8Array | undefined>
  write(bytes: Uint8Array<ArrayBuffer>): Promise<void>
  /** The TLS socket over this connection, its certificate checked; bytes this socket still holds never reach it. */
  startTls(): Promise<SmtpSocket>
  /** Tears the connection down at once, whatever the server does. */
  close(): void
  /** Closes after the bytes written so far have left. */
  end(): void
  /** Whether bytes nobody asked for wait here, or the connection ended; absent where no connection is reused. */
  stale?(): boolean
  /** Whether the connection keeps the process running; absent where no connection outlives a send. */
  hold?(held: boolean): void
}

export type SmtpConnect = (target: { host: string; port: number }, signal: AbortSignal) => Promise<SmtpSocket>

/** More than any reply: a server that sends this much unread is cut off. */
const MAX_UNREAD = 65_536
/** How long a server may keep its side open after QUIT, in milliseconds. */
const QUIT_GRACE = 1000
const LOST_IN_HANDSHAKE = "the connection closed during the TLS handshake"

/** The bytes of a socket until they are read; `cutOff` closes it when more than `MAX_UNREAD` wait. */
function createInbox(cutOff: () => void) {
  const chunks: Uint8Array[] = []
  let unread = 0
  let ended = false
  let failure: Error | undefined
  let wake: (() => void) | undefined
  return {
    push(chunk: Uint8Array) {
      if (ended) return
      unread += chunk.length
      if (unread > MAX_UNREAD) {
        chunks.length = 0
        ended = true
        failure = new Error("the server sent more than an SMTP reply")
        cutOff()
      } else chunks.push(chunk)
      wake?.()
    },
    end(error?: Error) {
      ended = true
      failure ??= error
      wake?.()
    },
    async read(): Promise<Uint8Array | undefined> {
      while (!chunks.length && !ended) await new Promise<void>((resolve) => (wake = resolve))
      const chunk = chunks.shift()
      if (!chunk && failure) throw failure
      unread -= chunk?.length ?? 0
      return chunk
    },
    stale: () => ended || chunks.length > 0,
  }
}

/** `node:net` and `node:tls`, imported at first use so a Workers bundle never loads them. */
async function nodeModules() {
  const netSpecifier = "node:net"
  const tlsSpecifier = "node:tls"
  const [net, tls] = await Promise.all([import(netSpecifier), import(tlsSpecifier)])
  return { net: net as typeof import("node:net"), tls: tls as typeof import("node:tls") }
}

type NodeModules = Awaited<ReturnType<typeof nodeModules>>

function nodeSocket(socket: Socket, host: string, modules: NodeModules): SmtpSocket {
  const inbox = createInbox(() => socket.destroy())
  const onData = (chunk: Uint8Array) => inbox.push(chunk)
  socket.on("data", onData)
  socket.on("error", (error) => inbox.end(error))
  socket.on("end", () => inbox.end())
  socket.on("close", () => inbox.end())
  return {
    read: inbox.read,
    write: (bytes) =>
      new Promise((resolve, reject) => {
        socket.write(bytes, (error) => (error ? reject(error) : resolve()))
      }),
    startTls: () =>
      new Promise((resolve, reject) => {
        socket.off("data", onData)
        const secure = modules.tls.connect({
          socket,
          host,
          rejectUnauthorized: true,
          ...(modules.net.isIP(host) ? {} : { servername: host }),
        })
        secure.on("error", reject)
        secure.once("close", () => reject(new Error(LOST_IN_HANDSHAKE)))
        secure.once("secureConnect", () => resolve(nodeSocket(secure, host, modules)))
      }),
    close: () => void socket.destroy(),
    // A write resolves once the kernel has its bytes, which it sends after destroy too.
    end: () => void socket.destroy(),
    stale: inbox.stale,
    hold: (held) => void (held ? socket.ref() : socket.unref()),
  }
}

export const nodeConnect: SmtpConnect = async ({ host, port }, signal) => {
  const modules = await nodeModules()
  return new Promise((resolve, reject) => {
    const socket = modules.net.connect({ host, port })
    signal.addEventListener("abort", () => socket.destroy(), { once: true })
    socket.once("error", reject)
    socket.once("connect", () => {
      socket.setNoDelay(true)
      resolve(nodeSocket(socket, host, modules))
    })
  })
}

/** The handlers of one `Bun.Socket` and the `SmtpSocket` over it; after `startTls` the plain handlers see ciphertext, which they drop. */
function bunEnd(host: string, modules: NodeModules) {
  const inbox = createInbox(() => closing?.terminate())
  let socket: Bun.Socket<undefined> | undefined
  let closing: Bun.Socket<undefined> | undefined
  let upgraded = false
  let pending: { bytes: Uint8Array<ArrayBuffer>; resolve: () => void; reject: (error: Error) => void } | undefined

  const fail = (error = new Error("the connection is closed")) => {
    pending?.reject(error)
    pending = undefined
  }
  const flush = () => {
    const writing = pending
    if (!writing || !socket) return
    const sent = socket.write(writing.bytes)
    if (sent < 0) return fail()
    writing.bytes = writing.bytes.subarray(sent)
    if (writing.bytes.length) return
    pending = undefined
    writing.resolve()
  }
  const handlers = {
    data(_: Bun.Socket<undefined>, chunk: Uint8Array) {
      if (!upgraded) inbox.push(chunk)
    },
    drain: flush,
    end: () => inbox.end(),
    error(_: Bun.Socket<undefined>, error: Error) {
      inbox.end(error)
      fail(error)
    },
    close(_: Bun.Socket<undefined>, error?: Error) {
      inbox.end(error)
      fail(error)
    },
  }
  const attach = (opened: Bun.Socket<undefined>): SmtpSocket => {
    socket = closing = opened
    return {
      read: inbox.read,
      write: (bytes) =>
        new Promise((resolve, reject) => {
          pending = { bytes, resolve, reject }
          flush()
        }),
      startTls: () =>
        new Promise((resolve, reject) => {
          upgraded = true
          const next = bunEnd(host, modules)
          const [raw, secure] = opened.upgradeTLS<undefined>({
            tls: {
              requestCert: true,
              rejectUnauthorized: true,
              ...(modules.net.isIP(host) ? {} : { serverName: host }),
            },
            socket: {
              ...next.handlers,
              close(closed, error) {
                next.handlers.close(closed, error)
                reject(error ?? new Error(LOST_IN_HANDSHAKE))
              },
              // Bun leaves the host name of the certificate to the handler.
              handshake(shaken, success, error) {
                const problem = success
                  ? (error ?? modules.tls.checkServerIdentity(host, shaken.getPeerCertificate()))
                  : (error ?? new Error("the TLS handshake failed"))
                if (problem) {
                  reject(problem)
                  shaken.terminate()
                } else resolve(next.attach(shaken))
              },
            },
          })
          closing = secure
          raw.unref()
          secure.ref()
        }),
      close: () => void closing?.terminate(),
      end() {
        opened.end()
        opened.unref()
        setTimeout(() => opened.terminate(), QUIT_GRACE).unref()
      },
      stale: inbox.stale,
      hold: (held) => void (held ? opened.ref() : opened.unref()),
    }
  }
  return { handlers, attach }
}

export const bunConnect: SmtpConnect = async ({ host, port }, signal) => {
  const end = bunEnd(host, await nodeModules())
  const socket = await Bun.connect<undefined>({ hostname: host, port, socket: end.handlers })
  if (signal.aborted) {
    socket.terminate()
    throw signal.reason
  }
  return end.attach(socket)
}

interface WorkersSocket {
  readable: ReadableStream<Uint8Array>
  writable: WritableStream<Uint8Array>
  opened: Promise<unknown>
  closed: Promise<void>
  close(): Promise<void>
  startTls(): WorkersSocket
}

/** `connect` of `cloudflare:sockets`. */
export type WorkersConnect = (
  address: { hostname: string; port: number },
  options: { secureTransport: "starttls"; allowHalfOpen: boolean },
) => WorkersSocket

function workersSocket(socket: WorkersSocket): SmtpSocket {
  socket.opened.catch(() => {})
  socket.closed.catch(() => {})
  let reading: ReadableStreamDefaultReader<Uint8Array> | undefined
  let writing: WritableStreamDefaultWriter<Uint8Array> | undefined
  const end = () => void socket.close().catch(() => {})
  return {
    // Each call takes and releases the lock: startTls refuses locked streams.
    async read() {
      const reader = (reading = socket.readable.getReader())
      try {
        return (await reader.read()).value
      } finally {
        reader.releaseLock()
        reading = undefined
      }
    },
    async write(bytes) {
      const writer = (writing = socket.writable.getWriter())
      try {
        await writer.write(bytes)
      } finally {
        writer.releaseLock()
        writing = undefined
      }
    },
    startTls: async () => workersSocket(socket.startTls()),
    // `close()` alone waits for a write the server never takes.
    close() {
      void (writing ?? socket.writable).abort().catch(() => {})
      void (reading ?? socket.readable).cancel().catch(() => {})
      end()
    },
    end,
  }
}

export function workersConnect(connect: WorkersConnect): SmtpConnect {
  return async ({ host, port }, signal) => {
    const socket = connect({ hostname: host, port }, { secureTransport: "starttls", allowHalfOpen: false })
    const opened = workersSocket(socket)
    signal.addEventListener("abort", opened.close)
    try {
      await socket.opened
      return opened
    } catch (error) {
      opened.close()
      throw error
    } finally {
      signal.removeEventListener("abort", opened.close)
    }
  }
}

/** `Bun.connect` on bun, `cloudflare:sockets` where it can be imported (Workers), else `node:net`. */
export const platformConnect: SmtpConnect = async (target, signal) => {
  if (typeof Bun !== "undefined") return bunConnect(target, signal)
  const specifier = "cloudflare:sockets"
  const workers = (await import(specifier).catch(() => undefined)) as { connect: WorkersConnect } | undefined
  return (workers ? workersConnect(workers.connect) : nodeConnect)(target, signal)
}
