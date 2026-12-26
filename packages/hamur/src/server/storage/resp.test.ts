import { DiagnosticError } from "../../shared/diagnostics/index.ts"
import { describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { type AddressInfo, createServer } from "node:net"
import { nodeConnect, redisDriver, workersConnect, type WorkersConnect } from "./drivers/redis.ts"
import {
  encodeCommand,
  MAX_BULK,
  MAX_LINE,
  parseRedisUrl,
  RedisError,
  RespClient,
  RespReader,
  type RedisTarget,
  type RespConnect,
  type RespValue,
} from "./resp.ts"

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((size, part) => size + part.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}
const bulk = (bytes: Uint8Array | string) => {
  const body = typeof bytes === "string" ? encoder.encode(bytes) : bytes
  return concat([encoder.encode(`$${body.length}\r\n`), body, encoder.encode("\r\n")])
}

/** Mulberry32: the same offsets on every run of a seed. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Commands sent to the fake, read with a parser of the test's own (not `RespReader`). */
function parseCommands(buffer: Uint8Array): { commands: string[][]; rest: Uint8Array } {
  const commands: string[][] = []
  let at = 0
  const line = () => {
    const end = buffer.indexOf(13, at)
    if (end === -1 || end + 1 >= buffer.length) return undefined
    const value = decoder.decode(buffer.subarray(at, end))
    at = end + 2
    return value
  }
  for (;;) {
    const start = at
    const head = line()
    if (head === undefined) break
    const args: string[] = []
    let whole = true
    for (let i = 0; i < Number(head.slice(1)); i++) {
      const size = line()
      if (size === undefined || at + Number(size.slice(1)) + 2 > buffer.length) {
        whole = false
        break
      }
      args.push(decoder.decode(buffer.subarray(at, at + Number(size.slice(1)))))
      at += Number(size.slice(1)) + 2
    }
    if (!whole) {
      at = start
      break
    }
    commands.push(args)
  }
  return { commands, rest: buffer.slice(at) }
}

const HELLO_REPLY = concat([
  encoder.encode("%2\r\n"),
  bulk("server"),
  bulk("redis"),
  bulk("proto"),
  encoder.encode(":3\r\n"),
])

interface FakeOptions {
  /** Reply bytes of a command (HELLO, AUTH and SELECT are answered by the fake unless this gives bytes). */
  answer(args: string[]): Uint8Array | undefined
  seed?: number
  /** Closes the connection after this many reply bytes went out. */
  cutAfter?: number
  /** Interleaves RESP3 push messages between replies. */
  pushes?: boolean
}

/** An in-process server: replies leave in chunks cut at random offsets, after random pauses, so they split and coalesce. */
function fakeServer(options: FakeOptions) {
  const rng = random(options.seed ?? 1)
  const seen: string[][] = []
  const connects: RedisTarget[] = []
  let sockets = 0
  const connect: RespConnect = async (target, events) => {
    connects.push(target)
    sockets++
    let inbox: Uint8Array = new Uint8Array(0)
    let outbox: Uint8Array = new Uint8Array(0)
    let sent = 0
    let pumping = false
    let closed = false
    const end = () => {
      if (closed) return
      closed = true
      events.closed(new Error("reset by the fake"))
    }
    const pump = async () => {
      if (pumping) return
      pumping = true
      while (outbox.length && !closed) {
        await (rng() < 0.5 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, 0)))
        const size = rng() < 0.2 ? outbox.length : 1 + Math.floor(rng() * 40)
        let chunk = outbox.subarray(0, size)
        if (options.cutAfter !== undefined && sent + chunk.length >= options.cutAfter)
          chunk = chunk.subarray(0, options.cutAfter - sent)
        outbox = outbox.slice(chunk.length)
        sent += chunk.length
        if (chunk.length) events.data(chunk.slice())
        if (options.cutAfter !== undefined && sent >= options.cutAfter) end()
      }
      pumping = false
    }
    return {
      write(bytes) {
        if (closed) throw new Error("the fake socket is closed")
        const parsed = parseCommands(concat([inbox, bytes]))
        inbox = parsed.rest
        const replies: Uint8Array[] = []
        for (const args of parsed.commands) {
          seen.push(args)
          if (options.pushes && rng() < 0.3)
            replies.push(concat([encoder.encode(">2\r\n"), bulk("message"), bulk("noise")]))
          const reply = options.answer(args) ?? (args[0] === "HELLO" ? HELLO_REPLY : encoder.encode("+OK\r\n"))
          replies.push(reply)
        }
        outbox = concat([outbox, ...replies])
        void pump()
      },
      close() {
        closed = true
      },
    }
  }
  return { connect, seen, connects, sockets: () => sockets }
}

const target = (extra: Partial<RedisTarget> = {}): RedisTarget => ({
  host: "127.0.0.1",
  port: 6379,
  tls: false,
  db: 0,
  ...extra,
})

/** What the fake answers for `GET <n>`: bytes holding CR LF and every byte value, an integer, an error, a null or a nested array. */
function expected(n: number): RespValue {
  switch (n % 5) {
    case 0:
      return Uint8Array.from({ length: (n % 37) + 2 }, (_, i) => (i === 0 ? 13 : i === 1 ? 10 : (n * 7 + i) % 256))
    case 1:
      return n
    case 2:
      return new RedisError(`ERR number ${n}`)
    case 3:
      return null
    default:
      return [encoder.encode(String(n)), n, [null, `ok ${n}`]]
  }
}
function reply(n: number): Uint8Array {
  const value = expected(n)
  if (value instanceof RedisError) return encoder.encode(`-${value.message}\r\n`)
  if (value instanceof Uint8Array) return bulk(value)
  if (value === null) return encoder.encode("_\r\n")
  if (typeof value === "number") return encoder.encode(`:${value}\r\n`)
  return concat([encoder.encode("*3\r\n"), bulk(String(n)), encoder.encode(`:${n}\r\n*2\r\n$-1\r\n+ok ${n}\r\n`)])
}
const numbered = (args: string[]) => (args[0] === "GET" ? reply(Number(args[1])) : undefined)
const settle = (promise: Promise<RespValue>) =>
  promise.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  )

describe("parseRedisUrl", () => {
  test("reads host, port, TLS, user, password and database", () => {
    expect(parseRedisUrl("redis://localhost")).toEqual({ host: "localhost", port: 6379, tls: false, db: 0 })
    expect(parseRedisUrl("rediss://ada:p%40ss%3Aw@cache.example.com:6380/3")).toEqual({
      host: "cache.example.com",
      port: 6380,
      tls: true,
      username: "ada",
      password: "p@ss:w",
      db: 3,
    })
    expect(parseRedisUrl("redis://:secret@[::1]:7000/")).toEqual({
      host: "::1",
      port: 7000,
      tls: false,
      password: "secret",
      db: 0,
    })
  })

  test("refuses another scheme, an invalid URL and a path that is not a database number", () => {
    expect(() => parseRedisUrl("http://localhost")).toThrow(
      'HAMUR_E2239 The redis storage driver needs a redis:// or rediss:// url (got "http:")',
    )
    expect(() => parseRedisUrl("not a url")).toThrow(
      "HAMUR_E2239 The redis storage driver needs a redis:// or rediss:// url (got an invalid URL)",
    )
    expect(() => parseRedisUrl("redis://localhost/cache")).toThrow(
      'HAMUR_E2241 The redis storage driver url path is a database number (got "/cache")',
    )
    expect(() => parseRedisUrl("redis://")).toThrow("HAMUR_E2240 The redis storage driver url has no host")
    const bad = (() => {
      try {
        parseRedisUrl("redis://user:p%25ss%zz@host")
      } catch (error) {
        return error as Error
      }
    })()
    expect(bad).toBeInstanceOf(DiagnosticError)
    expect(bad!.message).toBe(
      new DiagnosticError(
        "HAMUR_E2238",
        "The redis storage driver url has a bad percent escape in its user or password",
      ).message,
    )
  })
})

describe("RespReader", () => {
  const all = concat([
    encoder.encode(
      "+OK\r\n-ERR bad\r\n:-42\r\n$5\r\na\r\nbc\r\n$-1\r\n*-1\r\n*0\r\n_\r\n#t\r\n#f\r\n,1.5\r\n,inf\r\n(123456789012345678901234567890\r\n",
    ),
    encoder.encode(
      "!9\r\nSYNTAX no\r\n=8\r\ntxt:abcd\r\n%1\r\n+k\r\n:1\r\n~2\r\n:1\r\n:2\r\n|1\r\n+ttl\r\n:3\r\n+after attribute\r\n>2\r\n+pubsub\r\n+x\r\n:7\r\n",
    ),
  ])
  const values: RespValue[] = [
    "OK",
    new RedisError("ERR bad"),
    -42,
    encoder.encode("a\r\nbc"),
    null,
    null,
    [],
    null,
    true,
    false,
    1.5,
    Infinity,
    123456789012345678901234567890n,
    new RedisError("SYNTAX no"),
    encoder.encode("abcd"),
    ["k", 1],
    [1, 2],
    "after attribute",
    { push: ["pubsub", "x"] } as never,
    7,
  ]
  const read = (chunks: Uint8Array[]) => {
    const reader = new RespReader()
    const out: unknown[] = []
    for (const chunk of chunks) {
      reader.push(chunk)
      for (let next = reader.next(); next; next = reader.next())
        out.push("push" in next ? { push: next.push } : next.value)
    }
    return out
  }

  test("reads every RESP2 and RESP3 type, a push message apart", () => {
    expect(read([all])).toEqual(values)
  })

  test("gives the same replies however the bytes are cut", () => {
    for (let cut = 1; cut < all.length; cut++) expect(read([all.subarray(0, cut), all.subarray(cut)])).toEqual(values)
    expect(read([...all].map((byte) => Uint8Array.of(byte)))).toEqual(values)
  })

  test("a large bulk string in many chunks", () => {
    const value = Uint8Array.from({ length: 300_000 }, (_, i) => i % 251)
    const bytes = bulk(value)
    const chunks: Uint8Array[] = []
    for (let at = 0; at < bytes.length; at += 1000) chunks.push(bytes.subarray(at, at + 1000))
    expect(read(chunks)).toEqual([value])
  })

  test("an unknown type byte and a bulk string without CRLF are protocol errors", () => {
    expect(() => read([encoder.encode("?x\r\n")])).toThrow("redis protocol error: unexpected reply type byte 0x3f")
    expect(() => read([encoder.encode("$2\r\nabcd")])).toThrow(
      "redis protocol error: a bulk string does not end in CRLF",
    )
  })

  test("a negative length other than -1 where null is allowed, and a verbatim string without its format, are protocol errors", () => {
    expect(() => read([encoder.encode("$-7\r\n")])).toThrow("redis protocol error: length -7 is negative")
    expect(() => read([encoder.encode("*-2\r\n")])).toThrow("redis protocol error: length -2 is negative")
    expect(() => read([encoder.encode("%-1\r\n")])).toThrow("redis protocol error: length -1 is negative")
    expect(() => read([encoder.encode("!-1\r\n")])).toThrow("redis protocol error: length -1 is negative")
    expect(() => read([encoder.encode("=2\r\nab\r\n")])).toThrow(
      "redis protocol error: a verbatim string of 2 bytes has no format",
    )
  })

  test("bulk strings past 512 MB, lines past 64 KB and aggregates past 2^32 - 1 elements are refused before their bytes arrive", () => {
    expect(MAX_BULK).toBe(512 * 1024 * 1024)
    expect(() => read([encoder.encode(`$${MAX_BULK + 1}\r\n`)])).toThrow(
      `redis protocol error: length ${MAX_BULK + 1} passes the limit of ${MAX_BULK}`,
    )
    expect(read([encoder.encode(`$${MAX_BULK}\r\n`)])).toEqual([])
    expect(() => read([encoder.encode("*4294967296\r\n")])).toThrow(
      "redis protocol error: length 4294967296 passes the limit of 4294967295",
    )
    expect(() => read([encoder.encode("$99999999999999999999999\r\n")])).toThrow("redis protocol error: bad length")
    const long = new Uint8Array(MAX_LINE + 10).fill(97)
    long[0] = 43
    expect(() => read([long])).toThrow(`redis protocol error: a line passes ${MAX_LINE} bytes`)
    expect(() => read([long.subarray(0, 1000), long.subarray(1000)])).toThrow(
      `redis protocol error: a line passes ${MAX_LINE} bytes`,
    )
    expect(read([encoder.encode(`+${"a".repeat(1000)}`), encoder.encode("\r\n")])).toEqual(["a".repeat(1000)])
  })

  test("an 80 MB array reads with copying linear in its size, however it is cut", () => {
    const element = bulk(new Uint8Array(50_000).fill(7))
    const array = (count: number) =>
      concat([encoder.encode(`*${count}\r\n`), ...Array.from({ length: count }, () => element)])
    const small = array(400)
    const large = array(1600)
    // Bytes the reader copies, not seconds: a reader that parsed again from the start of the array on every chunk would copy about 16 times as much for four times the input, a linear one about 4 times.
    const copied = (bytes: Uint8Array, chunk: number) => {
      const proto = Uint8Array.prototype as unknown as Record<
        "set" | "copyWithin" | "slice",
        (...args: any[]) => unknown
      >
      const original = { set: proto.set, copyWithin: proto.copyWithin, slice: proto.slice }
      let total = 0
      proto.set = function (this: Uint8Array, source: ArrayLike<number>, ...rest: number[]) {
        total += source.length
        return original.set.call(this, source, ...rest)
      } as never
      proto.copyWithin = function (this: Uint8Array, target: number, start: number, end?: number) {
        total += Math.max(0, (end ?? this.length) - start)
        return original.copyWithin.call(this, target, start, end)
      } as never
      proto.slice = function (this: Uint8Array, start?: number, end?: number) {
        const result = original.slice.call(this, start, end) as Uint8Array
        total += result.length
        return result
      } as never
      let found: { value: RespValue } | { push: RespValue } | undefined
      try {
        const reader = new RespReader()
        for (let at = 0; at < bytes.length; at += chunk) {
          reader.push(bytes.subarray(at, at + chunk))
          found ??= reader.next()
        }
      } finally {
        for (const name of ["set", "copyWithin", "slice"] as const) delete proto[name]
      }
      expect((found as { value: Uint8Array[] }).value).toHaveLength(bytes === small ? 400 : 1600)
      return total
    }
    for (const chunk of [65536, 4093]) {
      const ratio = copied(large, chunk) / copied(small, chunk)
      expect(ratio).toBeGreaterThan(3)
      expect(ratio).toBeLessThan(6)
    }
  })

  test("encodeCommand writes bytes as they are", () => {
    expect(encodeCommand(["SET", "k", Uint8Array.of(0, 13, 10, 255)])).toEqual(
      concat([
        encoder.encode("*3\r\n$3\r\nSET\r\n$1\r\nk\r\n$4\r\n"),
        Uint8Array.of(0, 13, 10, 255),
        encoder.encode("\r\n"),
      ]),
    )
  })
})

describe("RespClient", () => {
  test("replies match their commands under 1000 concurrent commands (three seeds), split and coalesced at random offsets, with pushes between", async () => {
    for (const seed of [1, 2, 3]) {
      const server = fakeServer({ answer: numbered, seed, pushes: true })
      const client = new RespClient(target(), server.connect)
      const order = Array.from({ length: 1000 }, (_, i) => i)
      const results = await Promise.all(order.map((n) => settle(client.send("GET", [String(n)]))))
      for (const n of order) {
        const want = expected(n)
        if (want instanceof RedisError) expect((results[n] as { error: Error }).error).toEqual(want)
        else expect(results[n]).toEqual({ value: want })
      }
      expect(server.sockets()).toBe(1)
      expect(server.seen.map((args) => args[0])).toEqual(["HELLO", ...order.map(() => "GET")])
      client.close()
    }
  })

  test("commands issued over many ticks keep their order", async () => {
    const server = fakeServer({ answer: numbered, seed: 9 })
    const client = new RespClient(target(), server.connect)
    const pending: Array<Promise<{ n: number; result: unknown }>> = []
    for (let n = 0; n < 500; n++) {
      pending.push(settle(client.send("GET", [String(n)])).then((result) => ({ n, result })))
      if (n % 7 === 0) await new Promise((resolve) => setTimeout(resolve, 0))
    }
    for (const { n, result } of await Promise.all(pending)) {
      const want = expected(n)
      expect(result).toEqual(want instanceof RedisError ? { error: want } : { value: want })
    }
    client.close()
  })

  test("a socket dropped mid-pipeline rejects every command whose reply did not arrive whole, and the next command reconnects", async () => {
    for (const seed of [4, 5, 6, 7]) {
      const cutAfter = HELLO_REPLY.length + 200 + seed * 37
      const server = fakeServer({ answer: numbered, seed, cutAfter })
      const client = new RespClient(target(), server.connect)
      const results = await Promise.all(Array.from({ length: 100 }, (_, n) => settle(client.send("GET", [String(n)]))))
      let whole = 0
      let bytes = HELLO_REPLY.length
      while (bytes + reply(whole).length <= cutAfter) bytes += reply(whole++).length
      results.forEach((result, n) => {
        const want = expected(n)
        if (n < whole) expect(result).toEqual(want instanceof RedisError ? { error: want } : { value: want })
        else
          expect((result as { error: Error }).error.message).toBe(
            "The redis connection to 127.0.0.1:6379 closed: reset by the fake",
          )
      })
      expect(whole).toBeGreaterThan(0)
      expect(whole).toBeLessThan(100)
      const fresh = fakeServer({ answer: numbered, seed })
      const again = new RespClient(target(), async (to, events, signal) =>
        server.sockets() === 1 ? fresh.connect(to, events, signal) : server.connect(to, events, signal),
      )
      expect(await again.send("GET", ["1"])).toBe(1)
      again.close()
    }
  })

  test("after a drop the client opens one new connection for the next command", async () => {
    let cut: (() => void) | undefined
    const server = fakeServer({ answer: numbered })
    const client = new RespClient(target(), async (to, events, signal) => {
      cut = () => events.closed()
      return server.connect(to, events, signal)
    })
    expect(await client.send("GET", ["1"])).toBe(1)
    cut!()
    expect(await Promise.all([client.send("GET", ["6"]), client.send("GET", ["11"])])).toEqual([6, 11])
    expect(server.sockets()).toBe(2)
    client.close()
  })

  test("a command the socket refused to write goes to one new connection; refused twice, it rejects", async () => {
    const server = fakeServer({ answer: numbered })
    let refuse = 1
    let opened = 0
    const client = new RespClient(target(), async (to, events, signal) => {
      const socket = await server.connect(to, events, signal)
      const index = opened++
      return {
        write(bytes) {
          if (index < refuse && !decoder.decode(bytes).includes("HELLO")) throw new Error("I/O of another request")
          socket.write(bytes)
        },
        close: () => socket.close(),
      }
    })
    expect(await Promise.all([client.send("GET", ["1"]), client.send("GET", ["6"])])).toEqual([1, 6])
    expect(opened).toBe(2)
    refuse = 4
    expect(await client.send("GET", ["1"]).catch((error: Error) => error.message)).toBe(
      "The redis connection to 127.0.0.1:6379 closed: I/O of another request",
    )
    expect(opened).toBe(3)
    client.close()
  })

  test("HELLO carries AUTH and SELECT follows when the URL names a database", async () => {
    const server = fakeServer({ answer: numbered })
    const client = new RespClient(parseRedisUrl("redis://ada:pw@127.0.0.1/2"), server.connect)
    expect(await client.send("GET", ["1"])).toBe(1)
    expect(server.seen).toEqual([
      ["HELLO", "3", "AUTH", "ada", "pw"],
      ["SELECT", "2"],
      ["GET", "1"],
    ])
    client.close()
    const anonymous = fakeServer({ answer: numbered })
    const other = new RespClient(parseRedisUrl("redis://:pw@127.0.0.1"), anonymous.connect)
    await other.send("GET", ["1"])
    expect(anonymous.seen[0]).toEqual(["HELLO", "3", "AUTH", "default", "pw"])
    other.close()
    const nopass = fakeServer({ answer: numbered })
    const user = new RespClient(parseRedisUrl("redis://ada@127.0.0.1"), nopass.connect)
    await user.send("GET", ["1"])
    expect(nopass.seen[0]).toEqual(["HELLO", "3", "AUTH", "ada", ""])
    user.close()
  })

  test("before Redis 6 the fallback AUTH sends the password alone", async () => {
    const server = fakeServer({
      answer: (args) =>
        args[0] === "HELLO"
          ? encoder.encode("-ERR unknown command `HELLO`, with args beginning with: `3`\r\n")
          : numbered(args),
    })
    const client = new RespClient(parseRedisUrl("redis://ada:pw@127.0.0.1"), server.connect)
    expect(await client.send("GET", ["1"])).toBe(1)
    expect(server.seen.slice(0, 2)).toEqual([
      ["HELLO", "3", "AUTH", "ada", "pw"],
      ["AUTH", "pw"],
    ])
    client.close()
  })

  test("a server without HELLO gets AUTH and stays on RESP2", async () => {
    const server = fakeServer({
      answer: (args) => (args[0] === "HELLO" ? encoder.encode("-ERR unknown command 'HELLO'\r\n") : numbered(args)),
    })
    const client = new RespClient(parseRedisUrl("redis://:pw@127.0.0.1/1"), server.connect)
    expect(await client.send("GET", ["1"])).toBe(1)
    expect(server.seen).toEqual([
      ["HELLO", "3", "AUTH", "default", "pw"],
      ["AUTH", "pw"],
      ["SELECT", "1"],
      ["GET", "1"],
    ])
    client.close()
  })

  test("a refused password rejects the waiting commands without the password in the message", async () => {
    const server = fakeServer({
      answer: (args) =>
        args[0] === "HELLO"
          ? encoder.encode("-WRONGPASS invalid username-password pair or user is disabled.\r\n")
          : numbered(args),
    })
    const client = new RespClient(parseRedisUrl("redis://ada:hunter2@127.0.0.1"), server.connect)
    const errors = await Promise.all(
      [client.send("GET", ["1"]), client.send("GET", ["2"])].map((sent) => sent.catch((error: Error) => error.message)),
    )
    expect(errors).toEqual(
      Array(2).fill(
        "The redis connection to 127.0.0.1:6379 failed: WRONGPASS invalid username-password pair or user is disabled.",
      ),
    )
    expect(errors.join()).not.toContain("hunter2")
  })

  test("a failed connect rejects the waiting commands, and a later command tries again", async () => {
    let attempts = 0
    const server = fakeServer({ answer: numbered })
    const client = new RespClient(target({ host: "::1" }), async (to, events, signal) => {
      if (attempts++ === 0) throw new Error("connect ECONNREFUSED")
      return server.connect(to, events, signal)
    })
    expect(await client.send("GET", ["1"]).catch((error: Error) => error.message)).toBe(
      "The redis connection to [::1]:6379 failed: connect ECONNREFUSED",
    )
    expect(await client.send("GET", ["1"])).toBe(1)
    client.close()
  })

  test("close rejects the commands in flight, and every command after it", async () => {
    const server = fakeServer({ answer: numbered })
    const client = new RespClient(target(), server.connect)
    expect(await client.send("GET", ["1"])).toBe(1)
    const inFlight = client.send("GET", ["6"])
    client.close()
    expect(await inFlight.catch((error: Error) => error.message)).toBe(
      "The redis connection to 127.0.0.1:6379 is closed",
    )
    expect(await client.send("GET", ["1"]).catch((error: Error) => error.message)).toBe(
      "The redis connection to 127.0.0.1:6379 is closed",
    )
    expect(server.sockets()).toBe(1)
  })

  test("a reply nobody asked for or an unknown type byte closes the connection and rejects what it had sent", async () => {
    const server = fakeServer({ answer: (args) => (args[1] === "bad" ? encoder.encode("?\r\n") : numbered(args)) })
    const client = new RespClient(target(), server.connect)
    const results = await Promise.all([
      settle(client.send("GET", ["1"])),
      settle(client.send("GET", ["bad"])),
      settle(client.send("GET", ["6"])),
    ])
    expect(results[0]).toEqual({ value: 1 })
    expect((results[1] as { error: Error }).error.message).toBe(
      "The redis connection to 127.0.0.1:6379 closed: redis protocol error: unexpected reply type byte 0x3f",
    )
    expect((results[2] as { error: Error }).error.message).toBe((results[1] as { error: Error }).error.message)
    expect(await client.send("GET", ["11"])).toBe(11)
    client.close()
  })
})

/** A TCP server that accepts and answers HELLO only on its first `hellos` connections (0: never answers anything). */
async function silentServer(hellos: number) {
  const closed: number[] = []
  let accepted = 0
  const server = createServer((socket) => {
    const index = accepted++
    socket.on("data", (chunk) => {
      if (index < hellos && chunk.toString("latin1").includes("HELLO")) socket.write(HELLO_REPLY)
    })
    socket.on("close", () => closed.push(index))
    socket.on("error", () => {})
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const port = (server.address() as AddressInfo).port
  return { port, closed, accepted: () => accepted, stop: () => new Promise((resolve) => server.close(resolve)) }
}

test("Bun storage discards a silent Redis pipeline, without replay or timing out a quiet connection", async () => {
  const commands: string[][] = []
  let connections = 0
  const server = createServer((socket) => {
    const first = ++connections === 1
    let inbox: Uint8Array = new Uint8Array()
    socket.on("error", () => {})
    socket.on("data", (chunk: Uint8Array) => {
      const parsed = parseCommands(concat([inbox, chunk]))
      inbox = parsed.rest
      for (const command of parsed.commands) {
        if (command[0] === "HELLO") socket.write(HELLO_REPLY)
        else {
          commands.push(command)
          if (!first) socket.write(bulk("fresh"))
        }
      }
    })
  })
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready))
  const url = `redis://127.0.0.1:${(server.address() as AddressInfo).port}`
  const driver = redisDriver({ url }, "bun", 200)
  try {
    const results = await Promise.allSettled([
      driver.getItem("a"),
      driver.setItem("b", encoder.encode("v")),
      driver.increment!("c", 1),
    ])
    for (const result of results)
      expect(result).toMatchObject({
        status: "rejected",
        reason: { name: "TimeoutError", message: expect.stringContaining("200 ms") },
      })
    expect(await driver.getItem("d")).toEqual(encoder.encode("fresh"))
    await Bun.sleep(300)
    expect(await driver.getItem("e")).toEqual(encoder.encode("fresh"))
    expect(connections).toBe(2)
    expect(commands).toEqual([
      ["GET", "a"],
      ["SET", "b", "v"],
      ["EVAL", expect.stringContaining("INCRBY"), "1", "c", "1"],
      ["GET", "d"],
      ["GET", "e"],
    ])
  } finally {
    await driver.dispose()
    server.close()
  }
})

describe("RespClient timeouts", () => {
  test("a server that accepts and never answers fails the handshake after the connect timeout, and the socket is destroyed", async () => {
    const server = await silentServer(0)
    const client = new RespClient(target({ port: server.port }), nodeConnect, { connectTimeout: 100 })
    expect(await client.send("GET", ["1"]).catch((error: Error) => error.message)).toBe(
      `The redis connection to 127.0.0.1:${server.port} failed: timed out after 100 ms`,
    )
    while (!server.closed.length) await new Promise((resolve) => setTimeout(resolve, 5))
    expect(server.closed).toEqual([0])
    client.close()
    await server.stop()
  })

  test("no reply within the command timeout destroys the connection, and the next command gets a new one", async () => {
    const server = await silentServer(2)
    const client = new RespClient(target({ port: server.port }), nodeConnect, { commandTimeout: 100 })
    const message = `The redis connection to 127.0.0.1:${server.port} timed out: no reply in 100 ms`
    expect(
      await Promise.all(
        [client.send("GET", ["1"]), client.send("GET", ["2"])].map((sent) =>
          sent.catch((error: Error) => error.message),
        ),
      ),
    ).toEqual([message, message])
    while (!server.closed.length) await new Promise((resolve) => setTimeout(resolve, 5))
    expect(server.closed).toEqual([0])
    expect(await client.send("GET", ["3"]).catch((error: Error) => error.message)).toBe(message)
    expect(server.accepted()).toBe(2)
    client.close()
    await server.stop()
  })

  test("a connect that loses to the timeout is aborted, so its socket is cleaned up", async () => {
    let signal: AbortSignal | undefined
    const client = new RespClient(
      target(),
      (_, __, abort) => {
        signal = abort
        return new Promise(() => {})
      },
      { connectTimeout: 50 },
    )
    expect(await client.send("GET", ["1"]).catch((error: Error) => error.message)).toBe(
      "The redis connection to 127.0.0.1:6379 failed: timed out after 50 ms",
    )
    expect(signal!.aborted).toBe(true)
    client.close()
  })

  test("a reply past the bulk limit destroys the connection and rejects what it had sent", async () => {
    const server = fakeServer({
      answer: (args) => (args[1] === "huge" ? encoder.encode(`$${MAX_BULK + 1}\r\n`) : numbered(args)),
    })
    let closes = 0
    const client = new RespClient(target(), async (to, events, signal) => {
      const socket = await server.connect(to, events, signal)
      return { write: (bytes) => socket.write(bytes), close: () => void closes++ }
    })
    const results = await Promise.all([settle(client.send("GET", ["huge"])), settle(client.send("GET", ["1"]))])
    expect(results.map((result) => (result as { error: Error }).error.message)).toEqual(
      Array(2).fill(
        `The redis connection to 127.0.0.1:6379 closed: redis protocol error: length ${MAX_BULK + 1} passes the limit of ${MAX_BULK}`,
      ),
    )
    expect(closes).toBe(1)
    client.close()
  })
})

/**
 * `connect` of a fake `cloudflare:sockets` where, as in workerd, a socket belongs to the request (an `AsyncLocalStorage` store)
 * that opened it: a write from another request throws (`throw`) or rejects (`reject`) with workerd's error and sends nothing.
 */
function workersFake(mode: "throw" | "reject", requests: AsyncLocalStorage<object>) {
  const owners: Array<object | undefined> = []
  let refused = 0
  const connect: WorkersConnect = () => {
    const owner = requests.getStore()
    owners.push(owner)
    let output: ReadableStreamDefaultController<Uint8Array>
    let inbox: Uint8Array = new Uint8Array(0)
    const readable = new ReadableStream<Uint8Array>({ start: (controller) => void (output = controller) })
    const writer = {
      write(bytes: Uint8Array): Promise<void> {
        if (requests.getStore() !== owner) {
          refused++
          const error = new Error(
            "Cannot perform I/O on behalf of a different request. I/O objects (such as streams, request/response bodies, and others) created in the context of one request handler cannot be accessed from a different request's handler.",
          )
          if (mode === "throw") throw error
          return Promise.reject(error)
        }
        const parsed = parseCommands(concat([inbox, bytes]))
        inbox = parsed.rest
        const replies = parsed.commands.map(
          (args) => numbered(args) ?? (args[0] === "HELLO" ? HELLO_REPLY : encoder.encode("+OK\r\n")),
        )
        setTimeout(() => output.enqueue(concat(replies)), 1)
        return Promise.resolve()
      },
    }
    return {
      readable,
      writable: { getWriter: () => writer } as never,
      opened: Promise.resolve(),
      close: async () => {},
    }
  }
  return { connect, owners, refused: () => refused }
}

describe("RespClient on Workers sockets", () => {
  const requests = new AsyncLocalStorage<object>()
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
  const request = (client: RespClient, numbers: number[]) =>
    requests.run({}, async () => {
      const results: unknown[] = []
      for (const n of numbers) {
        results.push(await settle(client.send("GET", [String(n)])))
        await tick()
      }
      return results
    })
  const want = (numbers: number[]) =>
    numbers.map((n) => (expected(n) instanceof RedisError ? { error: expected(n) } : { value: expected(n) }))

  for (const mode of ["throw", "reject"] as const) {
    test(`with the request as owner, overlapping requests each write only their own socket (workerd ${mode}s)`, async () => {
      const fake = workersFake(mode, requests)
      const client = new RespClient(target(), workersConnect(fake.connect), { owner: () => requests.getStore() })
      const a = [1, 6, 11, 16, 21]
      const b = [4, 9, 14, 19, 24]
      const c = [3, 8, 13]
      expect(await Promise.all([request(client, a), request(client, b), request(client, c)])).toEqual([
        want(a),
        want(b),
        want(c),
      ])
      expect(fake.refused()).toBe(0)
      expect(fake.owners).toHaveLength(3)
      expect(new Set(fake.owners).size).toBe(3)
      client.close()
    })

    test(`without an owner, a socket another request opened refuses the write and the command goes to a new socket (workerd ${mode}s)`, async () => {
      const fake = workersFake(mode, requests)
      const client = new RespClient(target(), workersConnect(fake.connect))
      expect(await request(client, [1, 6])).toEqual(want([1, 6]))
      expect(await request(client, [11, 4])).toEqual(want([11, 4]))
      expect(await request(client, [16])).toEqual(want([16]))
      expect(fake.refused()).toBe(2)
      expect(fake.owners).toHaveLength(3)
      client.close()
    })
  }
})
