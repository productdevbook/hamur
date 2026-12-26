/** The SCAN `MATCH` glob as a RegExp: `*`, `?` and `\` escapes. */
const globRegex = (pattern: string) =>
  new RegExp(
    `^${pattern.replace(/\\(.)|([*?])|([.+^${}()|[\]\\/])/g, (_, escaped, glob, special) => (escaped ? escaped.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : glob ? (glob === "*" ? "[\\s\\S]*" : "[\\s\\S]") : `\\${special}`))}$`,
  )

/** A RESP server (HELLO answers proto 3; replies are RESP2 types, valid in RESP3) for the commands the redis driver sends; expiry follows `now`, the server's clock: `Date.now()` unless given, so `setSystemTime` applies. */
export function fakeRedis(now: () => number = () => Date.now()) {
  /** Commands answered once with an error, as a dropped connection between two commands would leave them. */
  const failing = new Set<string>()
  const data = new Map<string, { value: Uint8Array; expires?: number }>()
  const commands: string[] = []
  const live = (key: string) => {
    const entry = data.get(key)
    if (entry?.expires !== undefined && entry.expires <= now()) data.delete(key)
    return data.get(key)
  }
  const encoder = new TextEncoder()
  const bulk = (value: Uint8Array | string | null): Uint8Array => {
    if (value === null) return encoder.encode("$-1\r\n")
    const bytes = typeof value === "string" ? encoder.encode(value) : value
    return new Uint8Array([...encoder.encode(`$${bytes.length}\r\n`), ...bytes, ...encoder.encode("\r\n")])
  }
  const array = (items: Uint8Array[]) =>
    new Uint8Array([...encoder.encode(`*${items.length}\r\n`), ...items.flatMap((item) => [...item])])
  const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes)
  const NOT_INTEGER = "ERR value is not an integer or out of range"
  const incrby = (key: string, by: string): bigint | undefined => {
    const entry = live(key)
    const current = entry ? text(entry.value) : "0"
    if (!/^-?\d+$/.test(current)) return undefined
    const next = BigInt(current) + BigInt(by)
    data.set(key, { value: encoder.encode(String(next)), expires: entry?.expires })
    return next
  }
  function run(args: Uint8Array[]): Uint8Array {
    const name = text(args[0]!).toUpperCase()
    const rest = args.slice(1)
    commands.push(name)
    if (failing.delete(name)) return encoder.encode(`-ERR ${name} refused by the test\r\n`)
    switch (name) {
      case "GET":
        return bulk(live(text(rest[0]!))?.value ?? null)
      case "SET": {
        const options = rest.slice(2).map((arg) => text(arg).toUpperCase())
        const [at, left] = ["PXAT", "PX"].map((name) => options[options.indexOf(name) + 1 || options.length])
        if (options.includes("NX") && live(text(rest[0]!))) return bulk(null)
        if (left !== undefined && !(Number(left) > 0))
          return encoder.encode("-ERR invalid expire time in 'set' command\r\n")
        data.set(text(rest[0]!), {
          value: rest[1]!.slice(),
          expires: at !== undefined ? Number(at) : left !== undefined ? now() + Number(left) : undefined,
        })
        return encoder.encode("+OK\r\n")
      }
      case "DEL":
        return encoder.encode(`:${rest.filter((key) => data.delete(text(key))).length}\r\n`)
      case "MGET":
        return array(rest.map((key) => bulk(live(text(key))?.value ?? null)))
      case "EXISTS":
        return encoder.encode(`:${rest.filter((key) => live(text(key))).length}\r\n`)
      case "SCAN": {
        const options = rest.slice(1).map(text)
        const match = options[options.findIndex((option) => option.toUpperCase() === "MATCH") + 1] ?? "*"
        const regex = globRegex(match)
        const keys = [...data.keys()].filter((key) => live(key) && regex.test(key))
        const start = Number(text(rest[0]!))
        const page = keys.slice(start, start + 2)
        const next = start + 2 >= keys.length ? "0" : String(start + 2)
        return array([bulk(next), array(page.map((key) => bulk(key)))])
      }
      case "INCRBY": {
        const next = incrby(text(rest[0]!), text(rest[1]!))
        return encoder.encode(next === undefined ? `-${NOT_INTEGER}\r\n` : `:${next}\r\n`)
      }
      case "EVAL": {
        const [script, , key, by, expires] = rest.map(text)
        const entry = live(key!)
        // the script that releases a lease: DEL when the key holds the value
        if (script!.includes('"DEL"'))
          return encoder.encode(`:${entry && text(entry.value) === by && data.delete(key!) ? 1 : 0}\r\n`)
        // the script of increment: the safe range check, INCRBY, then PEXPIREAT when INCRBY created the key
        const current = entry ? Number(text(entry.value)) : 0
        if (Math.abs(current) > Number.MAX_SAFE_INTEGER || Math.abs(current + Number(by)) > Number.MAX_SAFE_INTEGER)
          return bulk(null)
        const next = incrby(key!, by!)
        if (next === undefined) return encoder.encode(`-ERR Error running script: @user_script:2: ${NOT_INTEGER}\r\n`)
        if (!entry && expires !== undefined) data.get(key!)!.expires = Number(expires)
        return encoder.encode(`:${next}\r\n`)
      }
      case "PTTL": {
        const entry = live(text(rest[0]!))
        return encoder.encode(`:${!entry ? -2 : entry.expires === undefined ? -1 : entry.expires - now()}\r\n`)
      }
      case "HELLO":
        return new Uint8Array([
          ...encoder.encode("%3\r\n"),
          ...bulk("server"),
          ...bulk("redis"),
          ...bulk("version"),
          ...bulk("7.0.0"),
          ...bulk("proto"),
          ...encoder.encode(":3\r\n"),
        ])
      default:
        return encoder.encode("+OK\r\n")
    }
  }
  function parse(buffer: Uint8Array): { args: Uint8Array[]; used: number } | undefined {
    let at = 0
    const line = () => {
      const end = buffer.indexOf(13, at)
      if (end === -1 || end + 1 >= buffer.length) return undefined
      const value = text(buffer.subarray(at, end))
      at = end + 2
      return value
    }
    const head = line()
    if (head === undefined) return undefined
    const count = Number(head.slice(1))
    const args: Uint8Array[] = []
    for (let i = 0; i < count; i++) {
      const size = line()
      if (size === undefined) return undefined
      const length = Number(size.slice(1))
      if (at + length + 2 > buffer.length) return undefined
      args.push(buffer.slice(at, at + length))
      at += length + 2
    }
    return { args, used: at }
  }
  const buffers = new WeakMap<object, Uint8Array>()
  const server = Bun.listen({
    hostname: "127.0.0.1",
    port: 0,
    socket: {
      data(socket, chunk) {
        let buffer = new Uint8Array([...(buffers.get(socket) ?? []), ...chunk])
        for (let request = parse(buffer); request; request = parse(buffer)) {
          socket.write(run(request.args))
          buffer = buffer.slice(request.used)
        }
        buffers.set(socket, buffer)
      },
    },
  })
  return { url: `redis://127.0.0.1:${server.port}`, data, commands, failing, stop: () => server.stop(true) }
}
