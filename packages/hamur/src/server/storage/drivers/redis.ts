import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2176, HAMUR_E2178 } from "../../../shared/diagnostics/texts/server.ts"
import type { Socket } from "node:net"
import { requestStore } from "../../context.ts"
import { workersEnv } from "../cloudflare.ts"
import { leasedDriver, namedDriver, type StorageDriver } from "../index.ts"
import { underPrefix } from "../keys.ts"
import {
  COMMAND_TIMEOUT,
  parseRedisUrl,
  RespClient,
  UnsentWriteError,
  type RespConnect,
  type RespSocket,
} from "../resp.ts"

export interface RedisDriverOptions {
  /** Connection URL, `redis://[[user]:password@]host[:port][/db]` or `rediss://` for TLS; default `VALKEY_URL`, `REDIS_URL` (of `process.env`, on Workers of `env`) or `redis://localhost:6379`. */
  url?: string
  /** Prefix of every Redis key of the mount, e.g. `cache:` (default none). */
  base?: string
}

/** What the driver calls: `Bun.RedisClient` on bun, Hamur's `RespClient` elsewhere. Bulk replies are strings (Bun) or bytes (`RespClient`). */
export interface RedisLink {
  getBuffer(key: string): Promise<Uint8Array | null>
  set(key: string, value: Uint8Array, ...options: string[]): Promise<unknown>
  send(command: string, args: string[]): Promise<unknown>
  close(): void
}

/** Bun's socket idle timer also closes a quiet connection. Time only the wait for
 * the next command reply, as RespClient does. Closing rejects the whole pipeline. */
function bunLink(url: string | undefined, timeout: number, discard: () => void): RedisLink {
  const client: RedisLink = new Bun.RedisClient(url)
  let pending = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let expired: DOMException | undefined
  function arm() {
    timer = setTimeout(() => {
      expired = new DOMException(`The redis connection timed out: no reply in ${timeout} ms`, "TimeoutError")
      discard()
      client.close()
    }, timeout)
  }
  async function wait<T>(reply: Promise<T>): Promise<T> {
    if (++pending === 1) arm()
    try {
      return await reply
    } catch (error) {
      throw expired ?? error
    } finally {
      if (--pending === 0) clearTimeout(timer)
      else if (!expired) timer?.refresh()
    }
  }
  return {
    getBuffer: (key) => wait(client.getBuffer(key)),
    set: (key, value, ...options) => wait(client.set(key, value, ...options)),
    send: (command, args) => wait(client.send(command, args)),
    close() {
      clearTimeout(timer)
      timer = undefined
      client.close()
    },
  }
}

const MGET_KEYS = 1000
const GLOB = /[*?[\]\\]/g
/** Idle time before the first TCP keepalive probe, so a silent partition is found by the kernel too. */
const KEEPALIVE_DELAY = 30_000

const encoder = new TextEncoder()
/**
 * The range check, `INCRBY`, and `PEXPIREAT` when it created the key, in one script, so no other write comes between.
 * Answers nil for a value or a sum outside the safe integer range.
 */
const INCREMENT = `local current = redis.call("GET", KEYS[1])
local number = current and tonumber(current) or 0
local limit = 9007199254740991
if math.abs(number) > limit or math.abs(number + tonumber(ARGV[1])) > limit then return false end
local value = redis.call("INCRBY", KEYS[1], ARGV[1])
if not current and ARGV[2] then redis.call("PEXPIREAT", KEYS[1], ARGV[2]) end
return value`
const RELEASE = `if redis.call("GET", KEYS[1]) ~= ARGV[1] then return 0 end
return redis.call("DEL", KEYS[1])`
const decoder = new TextDecoder()
const text = (reply: unknown) => (typeof reply === "string" ? reply : decoder.decode(reply as Uint8Array))
const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** `node:net`, or `node:tls` for `rediss://`, imported at first use so a Workers bundle never loads them. */
export const nodeConnect: RespConnect = async (target, events, signal) => {
  const netSpecifier = "node:net"
  const tlsSpecifier = "node:tls"
  const net = (await import(netSpecifier)) as typeof import("node:net")
  const tls = target.tls ? ((await import(tlsSpecifier)) as typeof import("node:tls")) : undefined
  return new Promise<RespSocket>((resolve, reject) => {
    const socket: Socket = tls
      ? tls.connect({
          host: target.host,
          port: target.port,
          ...(net.isIP(target.host) ? {} : { servername: target.host }),
        })
      : net.connect({ host: target.host, port: target.port })
    socket.setNoDelay(true)
    socket.setKeepAlive(true, KEEPALIVE_DELAY)
    let opened = false
    let failure: Error | undefined
    signal.addEventListener("abort", () => socket.destroy(), { once: true })
    socket.on("error", (error) => {
      failure = error
      if (!opened) reject(error)
    })
    socket.on("close", () => {
      if (opened) events.closed(failure)
      else reject(failure ?? new Error("the socket closed while connecting"))
    })
    socket.on("data", (chunk: Uint8Array) => events.data(chunk))
    socket.once(tls ? "secureConnect" : "connect", () => {
      opened = true
      resolve({
        write(bytes) {
          if (socket.destroyed || !socket.writable) throw new UnsentWriteError("the socket is not writable")
          socket.write(bytes)
        },
        close: () => void socket.destroy(),
        busy: (busy) => void (busy ? socket.ref() : socket.unref()),
      })
    })
  })
}

/** `connect` of `cloudflare:sockets`. */
export type WorkersConnect = (
  address: { hostname: string; port: number },
  options: { secureTransport: "on" | "off"; allowHalfOpen: boolean },
) => {
  readable: ReadableStream<Uint8Array>
  writable: WritableStream<Uint8Array>
  opened?: Promise<unknown>
  close(): Promise<void>
}

/** workerd's refusal of an I/O object used by a request other than the one that made it. */
const CROSS_REQUEST = /different request/i

/** A Workers socket. A write that throws sent nothing; one that rejects with workerd's cross-request error sent nothing either. */
export function workersConnect(connect: WorkersConnect): RespConnect {
  return async (target, events, signal) => {
    const socket = connect(
      { hostname: target.host, port: target.port },
      { secureTransport: target.tls ? "on" : "off", allowHalfOpen: false },
    )
    signal.addEventListener("abort", () => void socket.close().catch(() => {}), { once: true })
    await socket.opened
    const writer = socket.writable.getWriter()
    const reader = socket.readable.getReader()
    void (async () => {
      try {
        for (let read = await reader.read(); !read.done; read = await reader.read()) events.data(read.value)
        events.closed()
      } catch (error) {
        events.closed(error as Error)
      }
    })()
    return {
      write(bytes) {
        let written: Promise<void>
        try {
          written = writer.write(bytes)
        } catch (error) {
          throw new UnsentWriteError(message(error), { cause: error })
        }
        return written.catch((error: unknown) => {
          throw CROSS_REQUEST.test(message(error)) ? new UnsentWriteError(message(error), { cause: error }) : error
        })
      },
      close: () => void socket.close().catch(() => {}),
    }
  }
}

interface Platform {
  connect: RespConnect
  /** The request a socket belongs to, on Workers: the event of the request context, or the store of a task run. */
  owner?: () => object | undefined
  env(): Promise<Record<string, unknown>>
}

const processEnv = async (): Promise<Record<string, unknown>> =>
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}

/** `cloudflare:sockets` where it can be imported (Workers), else `node:net`. */
async function platform(kind?: "node" | "cloudflare"): Promise<Platform> {
  const specifier = "cloudflare:sockets"
  if (kind === "node") return { connect: nodeConnect, env: processEnv }
  try {
    const { connect } = (await import(specifier)) as { connect: WorkersConnect }
    return {
      connect: workersConnect(connect),
      owner: () => {
        const store = requestStore()
        return store?.event ?? store
      },
      env: () => workersEnv("redis"),
    }
  } catch (error) {
    if (kind === "cloudflare") throw new DiagnosticError(HAMUR_E2176, {}, { cause: error })
    return { connect: nodeConnect, env: processEnv }
  }
}

/**
 * One string per key, expiry as `PXAT`, keys listed with `SCAN … MATCH`. The client is `Bun.RedisClient` on bun and Hamur's RESP
 * client elsewhere, over `node:net`/`node:tls` or `cloudflare:sockets`; `client` picks one (tests) or is a client itself.
 */
export function redisDriver(
  options: RedisDriverOptions = {},
  client?: RedisLink | "bun" | "node" | "cloudflare",
  commandTimeout = COMMAND_TIMEOUT,
): StorageDriver & { dispose(): Promise<void> } {
  const base = options.base ?? ""
  const kind = client ?? (typeof Bun === "undefined" ? undefined : "bun")
  let redis: RedisLink | undefined = typeof client === "object" ? client : undefined
  let linking: Promise<RedisLink> | undefined
  let disposed = false
  const link = async (): Promise<RedisLink> => {
    if (kind === "bun")
      return bunLink(options.url, commandTimeout, () => {
        redis = undefined
        linking = undefined
      })
    const { connect, owner, env } = await platform(kind as "node" | "cloudflare" | undefined)
    let url = options.url
    if (url === undefined) {
      const vars = await env()
      url = String(vars.VALKEY_URL || vars.REDIS_URL || "redis://localhost:6379")
    }
    return new RespClient(parseRedisUrl(url), connect, { owner, commandTimeout })
  }
  const connection = async (): Promise<RedisLink> => {
    if (disposed) throw new DiagnosticError(HAMUR_E2178, { driver: "redis" })
    if (redis) return redis
    linking ??= link().then(
      (made) => {
        if (disposed) made.close()
        return (redis = made)
      },
      (error: unknown) => {
        linking = undefined
        throw error
      },
    )
    return linking
  }
  const full = (key: string) => `${base}${key}`
  const del = async (keys: string[]) => (await connection()).send("DEL", keys)

  async function keysUnder(prefix: string): Promise<string[]> {
    const pattern = `${(base + prefix).replace(GLOB, "\\$&")}*`
    const found = new Set<string>()
    let cursor = "0"
    do {
      const [next, keys] = (await (await connection()).send("SCAN", [cursor, "MATCH", pattern, "COUNT", "1000"])) as [
        unknown,
        unknown[],
      ]
      for (const key of keys) {
        const own = text(key).slice(base.length)
        if (underPrefix(own, prefix)) found.add(own)
      }
      cursor = text(next)
    } while (cursor !== "0")
    return [...found].sort()
  }

  async function put(key: string, value: Uint8Array, expires?: number): Promise<void> {
    if (expires === undefined) await (await connection()).set(full(key), value)
    else if (expires <= Date.now()) await del([full(key)])
    else await (await connection()).set(full(key), value, "PXAT", String(expires))
  }

  const pttl = async (key: string) => Number(await (await connection()).send("PTTL", [full(key)]))

  /** One `MGET`. Bun answers it with strings, so a value that is not valid UTF-8 (it shows U+FFFD) is read again as bytes; a client that answers with bytes is used as it is. */
  async function mget(keys: string[]): Promise<Array<Uint8Array | undefined>> {
    const redis = await connection()
    const replies = (await redis.send("MGET", keys.map(full))) as Array<string | Uint8Array | null>
    return Promise.all(
      replies.map((reply, i) => {
        if (reply === null) return undefined
        if (typeof reply !== "string") return new Uint8Array(reply)
        return reply.includes("�")
          ? redis.getBuffer(full(keys[i]!)).then((bytes) => bytes ?? undefined)
          : encoder.encode(reply)
      }),
    )
  }

  const driver: StorageDriver & { dispose(): Promise<void> } = namedDriver("redis", {
    async getItem(key) {
      return (await (await connection()).getBuffer(full(key))) ?? undefined
    },
    setItem: put,
    async getItems(keys) {
      const found: Array<Uint8Array | undefined> = []
      for (let i = 0; i < keys.length; i += MGET_KEYS) found.push(...(await mget(keys.slice(i, i + MGET_KEYS))))
      return found
    },
    async setItems(items) {
      await Promise.all(
        items.map((item) =>
          item.value === undefined ? del([full(item.key)]) : put(item.key, item.value, item.expires),
        ),
      )
    },
    async hasItem(key) {
      return (await pttl(key)) !== -2
    },
    async removeItem(key) {
      await del([full(key)])
    },
    getKeys: keysUnder,
    async clear(prefix) {
      const keys = await keysUnder(prefix)
      for (let i = 0; i < keys.length; i += 500) await del(keys.slice(i, i + 500).map(full))
    },
    async getMeta(key) {
      const left = await pttl(key)
      if (left === -2) return undefined
      return left < 0 ? {} : { expires: Date.now() + left }
    },
    async increment(key, by, expires) {
      try {
        const redis = await connection()
        const at = expires === undefined ? [] : [String(expires)]
        const reply = await redis.send("EVAL", [INCREMENT, "1", full(key), String(by), ...at])
        return reply === null ? undefined : Number(reply)
      } catch (error) {
        if (/not an integer|overflow/i.test((error as Error)?.message ?? "")) return undefined
        throw error
      }
    },
    async dispose() {
      disposed = true
      redis?.close()
    },
  })
  return leasedDriver(driver, {
    shared: true,
    async acquire(key, holder, expires) {
      const redis = await connection()
      // The time left, not `PXAT`: the lease then ends no earlier than `expires` here, whatever the server's clock says.
      const left = expires - Date.now()
      return left > 0 && (await redis.send("SET", [full(key), holder, "NX", "PX", String(left)])) !== null
    },
    async release(key, holder) {
      return Number(await (await connection()).send("EVAL", [RELEASE, "1", full(key), holder])) === 1
    },
  })
}

export default redisDriver
