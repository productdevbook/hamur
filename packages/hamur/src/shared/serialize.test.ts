import { expect, test } from "bun:test"
import { HamurError, codedError, createError } from "../app/error.ts"
import {
  createPayloadTypes,
  KEEP_PAYLOAD_TYPES,
  parse,
  ReducedValue,
  reviveDeferred,
  setAmbientPayloadTypes,
  setTransport,
  stringify,
  takePending,
  type DeferredRead,
  type Transport,
} from "./serialize.ts"
import { deferredIds, markSettled, settledOf } from "./deferred.ts"

const roundTrip = <T>(value: T): T => parse(stringify(value)) as T

test('with parts, File, Blob and FormData become ["$F", index] and parse back from the parts; without, a File still throws', () => {
  const file = new File(["a"], "a.txt")
  const blob = new Blob(["b"])
  const form = new FormData()
  const parts = { files: [] as Array<Blob | FormData> }
  const text = stringify({ file, list: [blob, form], again: file }, "input", parts)
  expect(parts.files).toEqual([file, blob, form])
  expect(JSON.parse(text)).toEqual({
    file: ["$F", 0],
    list: [
      ["$F", 1],
      ["$F", 2],
    ],
    again: ["$R", 1],
  })
  const back = parse(text, parts.files) as { file: File; list: unknown[]; again: File }
  expect(back.file).toBe(file)
  expect(back.list[0]).toBe(blob)
  expect(back.list[1]).toBe(form)
  expect(back.again).toBe(file)
  expect(() => stringify({ file })).toThrow("Cannot serialize an instance of Blob at data.file")
  expect(() => parse(text)).toThrow('Unknown serializer tag "$F"')
  expect(() => parse('["$F", 3]', [])).toThrow("Missing file part f3")
})

test("JSON values round-trip as JSON", () => {
  const value = { a: null, b: true, c: 1.5, d: "x", e: [1, "two", [3]], f: { g: {} } }
  expect(roundTrip(value)).toEqual(value)
  expect(JSON.parse(stringify(value))).toEqual(value)
})

test("a missing read input uses the same wire tag as a nested undefined", () => {
  const types = createPayloadTypes()
  types.reducers.set("Everything", () => "claimed")
  const input = stringify(undefined, "input", undefined, types)
  expect(input).toBe('["$u"]')
  expect(stringify([undefined])).toBe(`[${input}]`)
})

test("undefined, NaN, Infinity and -0 survive in objects and arrays", () => {
  const out = roundTrip({ a: undefined, list: [undefined, NaN, Infinity, -Infinity, -0, 0] })
  expect("a" in out).toBe(true)
  expect(out.a).toBeUndefined()
  expect(out.list.length).toBe(6)
  expect(out.list[0]).toBeUndefined()
  expect(out.list[1]).toBeNaN()
  expect(out.list[2]).toBe(Infinity)
  expect(out.list[3]).toBe(-Infinity)
  expect(Object.is(out.list[4], -0)).toBe(true)
  expect(Object.is(out.list[5], 0)).toBe(true)
  expect(roundTrip(undefined)).toBeUndefined()
})

test("Date, RegExp, URL and BigInt round-trip", () => {
  const out = roundTrip({
    d: new Date(1700000000123),
    bad: new Date(NaN),
    r: /a+b/gi,
    u: new URL("https://x.dev/a?b=1#c"),
    n: 12345678901234567890n,
  })
  expect(out.d).toBeInstanceOf(Date)
  expect(out.d.getTime()).toBe(1700000000123)
  expect(out.bad.getTime()).toBeNaN()
  expect(out.r).toEqual(/a+b/gi)
  expect(out.u).toBeInstanceOf(URL)
  expect(out.u.href).toBe("https://x.dev/a?b=1#c")
  expect(out.n).toBe(12345678901234567890n)
})

test("Map and Set keep nested values", () => {
  const date = new Date(5)
  const out = roundTrip({
    m: new Map<unknown, unknown>([
      ["a", new Set([1, date])],
      [{ k: 1 }, new Map([[1n, [undefined]]])],
    ]),
    s: new Set([new Set(["x"])]),
  })
  const m = out.m as Map<unknown, unknown>
  expect([...(m.get("a") as Set<unknown>)][1]).toEqual(date)
  const [objKey] = [...m.keys()].filter((k) => typeof k === "object")
  expect(objKey).toEqual({ k: 1 })
  expect((m.get(objKey) as Map<bigint, unknown[]>).get(1n)).toEqual([undefined])
  expect([...[...out.s][0]!]).toEqual(["x"])
})

test("repeated and circular references keep identity", () => {
  const shared = { n: 1 }
  const list: unknown[] = [shared]
  const root: Record<string, unknown> = { a: shared, b: shared, list, again: list }
  root.self = root
  list.push(list)
  const m = new Map<unknown, unknown>()
  m.set("m", m)
  root.m = m
  const out = roundTrip(root) as any
  expect(out.a).toBe(out.b)
  expect(out.list[0]).toBe(out.a)
  expect(out.again).toBe(out.list)
  expect(out.list[1]).toBe(out.list)
  expect(out.self).toBe(out)
  expect(out.m.get("m")).toBe(out.m)
})

test("Error and HamurError keep name, message, status and data", () => {
  const e = roundTrip(new TypeError("boom"))
  expect(e).toBeInstanceOf(Error)
  expect(e.name).toBe("TypeError")
  expect(e.message).toBe("boom")

  const c = roundTrip(createError({ status: 404, message: "Missing", data: { id: new Date(1) } })) as Error & {
    status: number
    data: { id: Date }
  }
  expect(c.name).toBe("HamurError")
  expect(c.message).toBe("Missing")
  expect(c.status).toBe(404)
  expect(c.data.id.getTime()).toBe(1)
  expect(new HamurError().status).toBe(500)
})

test("a HamurError with fatal true round-trips with fatal; fatal false is not written", () => {
  const fatal = roundTrip(createError({ status: 404, message: "Missing", fatal: true })) as Error & { fatal?: boolean }
  expect(fatal.fatal).toBe(true)
  expect(stringify(createError({ status: 404 }))).not.toContain("fatal")
})

test("stack is dropped outside dev and kept when import.meta.dev is true", async () => {
  const err = new Error("x")
  expect(stringify(err)).not.toContain("stack")
  const out = roundTrip(err)
  expect(Object.hasOwn(out, "stack")).toBe(false)

  const dir = `${(await import("node:os")).tmpdir()}/hamur-serialize-${crypto.randomUUID()}`
  const source = await Bun.file(`${import.meta.dir}/stringify.ts`).text()
  await Bun.write(`${dir}/stringify.ts`, source.replaceAll("(import.meta as { dev?: boolean }).dev", "true"))
  for (const name of [
    "deferred.ts",
    "diagnostic-link.ts",
    "diagnostics/row.ts",
    "diagnostics/server/HAMUR_E2479.ts",
    "diagnostics/server/HAMUR_E2480.ts",
    "diagnostics/server/HAMUR_E2481.ts",
    "parse.ts",
    "payload-types.ts",
    "revive.ts",
    "serialize.ts",
    "transport.ts",
  ])
    await Bun.write(`${dir}/${name}`, Bun.file(`${import.meta.dir}/${name}`))
  const dev = await import(`${dir}/serialize.ts`)
  expect(dev.parse(dev.stringify(err)).stack).toBe(err.stack)
})

test("typed arrays and ArrayBuffer round-trip as base64", () => {
  const bytes = new Uint8Array([0, 1, 254, 255])
  const out = roundTrip({
    f: new Float64Array([1.5, -0, NaN]),
    u: bytes,
    sub: bytes.subarray(1, 3),
    buf: bytes.buffer,
    big: new BigInt64Array([-5n]),
  })
  expect([...out.f].map(String)).toEqual(["1.5", "0", "NaN"])
  expect(Object.is(out.f[1], -0)).toBe(true)
  expect(out.u).toEqual(bytes)
  expect([...out.sub]).toEqual([1, 254])
  expect(out.buf).toBeInstanceOf(ArrayBuffer)
  expect([...new Uint8Array(out.buf)]).toEqual([0, 1, 254, 255])
  expect(out.big[0]).toBe(-5n)
  expect(stringify(bytes)).toContain("AAH+/w==")
})

test("arrays and strings that look like tags stay what they are", () => {
  const value = { a: ["$D", 5], b: "$u", c: [["$N"]], d: ["$A"] }
  expect(roundTrip(value)).toEqual(value)
})

test("__proto__ keys stay own data", () => {
  const out = parse('{"__proto__":{"polluted":1}}') as Record<string, unknown>
  expect(({} as any).polluted).toBeUndefined()
  expect(Object.getPrototypeOf(out)).toBe(Object.prototype)
  expect(Object.hasOwn(roundTrip(out), "__proto__")).toBe(true)
})

test("unsupported values throw naming the path", () => {
  class Author {
    save() {}
  }
  expect(() => stringify({ post: { author: { save() {} } } })).toThrow("data.post.author.save")
  expect(() => stringify({ list: [1, Symbol("s")] })).toThrow("data.list[1]")
  expect(() => stringify({ post: { author: new Author() } })).toThrow("data.post.author")
  expect(() => stringify({ "a-b": new Map([[1, () => {}]]) })).toThrow('data["a-b"].<map entry 0>')
  expect(() => stringify(() => {}, "payload")).toThrow("payload")
})

test("output is script-safe and a hostile string survives embedding", () => {
  const evil = "</script><script>alert(1)</script>"
  const text = stringify({ evil, sep: "a\u2028b\u2029c", list: [evil] })
  expect(text).not.toContain("<")
  expect(text).not.toContain("\u2028")
  expect(text).not.toContain("\u2029")
  const html = `<!doctype html><script type="application/json" id="p">${text}</script>`
  const body = html.slice(html.indexOf(">", html.indexOf("<script")) + 1, html.indexOf("</script>"))
  expect(body).toBe(text)
  expect(parse(body)).toEqual({ evil, sep: "a\u2028b\u2029c", list: [evil] })
})

test("a 1 MB payload stringifies and parses within 15x of JSON in the same process", () => {
  const rows = Array.from({ length: 2500 }, (_, i) => ({
    id: i,
    title: `Post number ${i} with some text to fill the row`,
    tags: ["alpha", "beta", "gamma"],
    score: i / 7,
    at: new Date(1700000000000 + i),
    flags: { a: true, b: null, c: undefined },
    body: "lorem ipsum dolor sit amet ".repeat(8),
  }))
  // A wall-clock limit fails on a loaded machine; JSON measured next to the serializer shares the load.
  const best = { stringify: Infinity, parse: Infinity, jsonStringify: Infinity, jsonParse: Infinity }
  const time = (key: keyof typeof best, fn: () => unknown) => {
    const t0 = performance.now()
    fn()
    best[key] = Math.min(best[key], performance.now() - t0)
  }
  let text = stringify(rows)
  const plain = JSON.stringify(rows)
  for (let run = 0; run < 7; run++) {
    time("jsonStringify", () => JSON.stringify(rows))
    time("stringify", () => (text = stringify(rows)))
    time("jsonParse", () => JSON.parse(plain))
    time("parse", () => parse(text))
  }
  const stringifyRatio = best.stringify / best.jsonStringify
  const parseRatio = best.parse / best.jsonParse
  console.log(
    `1 MB payload: ${(text.length / 1024 / 1024).toFixed(2)} MB, stringify ${best.stringify.toFixed(1)} ms (${stringifyRatio.toFixed(1)}x JSON), parse ${best.parse.toFixed(1)} ms (${parseRatio.toFixed(1)}x JSON), best of 7`,
  )
  expect(text.length).toBeGreaterThan(1024 * 1024 * 0.9)
  expect(stringifyRatio).toBeLessThan(15)
  expect(parseRatio).toBeLessThan(15)
})

test("statusText of a HamurError round-trips", () => {
  const out = roundTrip(createError({ status: 404, statusText: "Gone", message: "Missing" })) as Error & {
    statusText?: string
  }
  expect(out.statusText).toBe("Gone")
  expect(out.message).toBe("Missing")
})

class Money {
  constructor(
    readonly cents: number,
    readonly currency: string,
  ) {}
}

const moneyTransport: Transport = {
  Money: {
    encode: (value) => value instanceof Money && { c: value.cents, a: value.currency },
    decode: (data: { c: number; a: string }) => new Money(data.c, data.a),
  },
}

function withTransport(run: () => void, transport: Transport = moneyTransport): void {
  setTransport([["app/transport.ts", transport]])
  try {
    run()
  } finally {
    setTransport([])
  }
}

test('a Money reduced to { c, a } is written ["$P", "Money", data] and revived as an instance of Money', () => {
  withTransport(() => {
    const text = stringify({ price: new Money(1250, "EUR") })
    expect(JSON.parse(text)).toEqual({ price: ["$P", "Money", { c: 1250, a: "EUR" }] })
    const { price } = parse(text) as { price: Money }
    expect(price).toBeInstanceOf(Money)
    expect([price.cents, price.currency]).toEqual([1250, "EUR"])
  })
})

test("plugin registrations reduce and revive, and the data keeps nested built-in and transport types", () => {
  class Range {
    constructor(
      readonly from: Money,
      readonly at: Date,
    ) {}
  }
  const types = createPayloadTypes()
  types.reducers.set("Range", (value) => value instanceof Range && { from: value.from, at: value.at })
  types.revivers.set("Range", (data: { from: Money; at: Date }) => new Range(data.from, data.at))
  withTransport(() => {
    const out = parse(
      stringify({ r: new Range(new Money(1, "TRY"), new Date(7)) }, "data", undefined, types),
      undefined,
      types,
    ) as { r: Range }
    expect(out.r).toBeInstanceOf(Range)
    expect(out.r.from).toBeInstanceOf(Money)
    expect(out.r.at).toEqual(new Date(7))
  })
  expect(() => stringify({ r: new Range(new Money(1, "TRY"), new Date(7)) })).toThrow(
    "Cannot serialize an instance of Range at data.r",
  )
})

test("shared references to a custom value keep identity; a cycle through its own data throws naming the type", () => {
  withTransport(() => {
    const price = new Money(5, "USD")
    const shared = { n: 1 }
    const root: Record<string, unknown> = { a: price, b: price, list: [price, shared], shared }
    root.self = root
    const out = parse(stringify(root)) as Record<string, any>
    expect(out.a).toBeInstanceOf(Money)
    expect(out.b).toBe(out.a)
    expect(out.list[0]).toBe(out.a)
    expect(out.list[1]).toBe(out.shared)
    expect(out.self).toBe(out)
  })
  class Node {
    next?: Node
  }
  const loop = new Node()
  loop.next = loop
  withTransport(
    () =>
      expect(() => stringify({ loop })).toThrow(
        'Cannot serialize a reference to the payload type "Node" value inside its own data at data.loop.<payload Node>.next',
      ),
    {
      Node: {
        encode: (value) => value instanceof Node && { next: value.next },
        decode: (data) => Object.assign(new Node(), data),
      },
    },
  )
})

test("reducers run before the built-in encodings, transport first, then plugin reducers in registration order", () => {
  const types = createPayloadTypes()
  const calls: string[] = []
  types.reducers.set("First", (value) => (calls.push("First"), value instanceof Date && "first"))
  types.reducers.set("Second", (value) => (calls.push("Second"), value instanceof Date && "second"))
  withTransport(
    () => {
      expect(JSON.parse(stringify({ d: new Date(1), m: new Map([[1, 2]]) }, "data", undefined, types))).toEqual({
        d: ["$P", "Day", 1],
        m: ["$M", 1, 2],
      })
      calls.length = 0
      expect(JSON.parse(stringify([new Date(2)], "data", undefined, types))).toEqual([["$P", "First", "first"]])
      expect(calls).toEqual(["First", "Second", "First"])
    },
    {
      Day: { encode: (value) => value instanceof Date && value.getTime() === 1 && 1, decode: (data) => new Date(data) },
    },
  )
})

test("a reducer that throws names the type and path; non-serializable reducer output names the path through the type", () => {
  withTransport(
    () =>
      expect(() => stringify({ price: new Money(1, "X") })).toThrow(
        'payload type "Money" could not reduce the value at data.price: nope',
      ),
    {
      Money: {
        encode: (value) => {
          if (value instanceof Money) throw new Error("nope")
          return false
        },
        decode: (data) => data,
      },
    },
  )
  withTransport(
    () =>
      expect(() => stringify({ price: new Money(1, "X") })).toThrow(
        "Cannot serialize a function at data.price.<payload Money>.fn",
      ),
    { Money: { encode: (value) => value instanceof Money && { fn: () => {} }, decode: (data) => data } },
  )
})

test("a name with no reviver stays plain data and is reported; names are never looked up on a prototype", () => {
  const missing: string[] = []
  const types = { ...createPayloadTypes(), onMissing: (name: string) => void missing.push(name) }
  const text = JSON.stringify({
    a: ["$P", "Money", { c: 1 }],
    b: ["$P", "__proto__", { x: 1 }],
    c: ["$P", "constructor", 2],
    d: ["$P", "toString", [3]],
    e: ["$P", "hasOwnProperty", null],
  })
  const out = parse(text, undefined, types) as Record<string, unknown>
  expect(out).toEqual({ a: { c: 1 }, b: { x: 1 }, c: 2, d: [3], e: null })
  expect(Object.getPrototypeOf(out.b)).toBe(Object.prototype)
  expect(missing).toEqual(["Money", "__proto__", "constructor", "toString", "hasOwnProperty"])
  expect(() => parse('["$P", "x y", 1]')).toThrow('payload type name "x y" must match /^[A-Za-z_$][\\w$]*$/')
  expect(() => parse('["$P", 5, 1]')).toThrow("payload type name 5 must match")
})

test("reducer output holding </script> or <!-- stays escaped in the inline payload", () => {
  withTransport(() => {
    const hostile = "</script><script>alert(1)</script><!--"
    const text = stringify({ price: new Money(1, hostile) })
    expect(text).not.toContain("<")
    const html = `<script type="application/json" id="p">${text}</script>`
    const body = html.slice(html.indexOf(">") + 1, html.indexOf("</script>"))
    expect((parse(body) as { price: Money }).price.currency).toBe(hostile)
  })
})

test("transport names must match the identifier pattern, a key in two files throws, and keep mode passes values through", () => {
  expect(() => setTransport([["app/transport.ts", { "x y": moneyTransport.Money! }]])).toThrow(
    'payload type name "x y" must match /^[A-Za-z_$][\\w$]*$/',
  )
  expect(() =>
    setTransport([
      ["app/transport.ts", moneyTransport],
      ["layers/base/app/transport.ts", moneyTransport],
    ]),
  ).toThrow('transport "Money" is defined in app/transport.ts and layers/base/app/transport.ts')
  setTransport([])
  const wire = { a: ["$P", "Money", { c: 1, a: "EUR" }], again: ["$R", 1] }
  const kept = parse(JSON.stringify(wire), undefined, KEEP_PAYLOAD_TYPES) as { a: ReducedValue; again: unknown }
  expect(kept.a).toBeInstanceOf(ReducedValue)
  expect(kept.again).toBe(kept.a)
  expect(JSON.parse(stringify(kept))).toEqual(wire)
})

test("the client's plugin reducers never reach what it sends: stringify without types uses #hamur/transport only", () => {
  class Tag {
    constructor(readonly label: string) {}
  }
  const client = createPayloadTypes()
  client.reducers.set("Tag", (value) => value instanceof Tag && value.label)
  setAmbientPayloadTypes(client)
  try {
    expect(() => stringify({ tag: new Tag("x") }, "input")).toThrow("Cannot serialize an instance of Tag at input.tag")
    withTransport(() =>
      expect(JSON.parse(stringify({ price: new Money(1, "EUR") }, "input"))).toEqual({
        price: ["$P", "Money", { c: 1, a: "EUR" }],
      }),
    )
  } finally {
    setAmbientPayloadTypes(undefined)
  }
})

test("an onMissing that throws fails the parse, so a server can refuse a type it cannot revive", () => {
  const strict = {
    ...createPayloadTypes(),
    onMissing: (name: string) => {
      throw new Error(`no ${name}`)
    },
  }
  expect(() => parse('{"tag":["$P","Tag","x"]}', undefined, strict)).toThrow("no Tag")
})

test('a reference must be an index of a value already read: ["$R", "__proto__"] and friends throw', () => {
  for (const id of ['"__proto__"', '"constructor"', '"length"', "-1", "1.5", "5", "null"]) {
    expect(() => parse(`[["$R", ${id}]]`)).toThrow(new TypeError(`Invalid serializer reference ${id}`))
  }
  expect(() => parse('[["$R"]]')).toThrow(new TypeError("Invalid serializer reference undefined"))
  const out = parse('{"a":{"n":1},"b":["$R",1]}') as { a: unknown; b: unknown }
  expect(out.b).toBe(out.a)
})

const settled = <T>(promise: Promise<T>, value: T) => (markSettled(promise, { status: "fulfilled", value }), promise)

test('a listed promise is ["$Q", id] while pending and ["$Q", id, 0 | 1, …] once marked; each settled value has its own references', async () => {
  const pending = new Promise<number>(() => {})
  const shared = { n: 1 }
  const fulfilled = settled(Promise.resolve([shared, shared]), [shared, shared])
  const failure = Promise.reject(createError({ status: 404, message: "gone" }))
  failure.catch(() => {})
  markSettled(failure, { status: "rejected", reason: createError({ status: 404, message: "gone" }) })
  const data = { page: { fast: 1, slow: pending, list: fulfilled, bad: failure, at: shared } }
  const sink = { ids: deferredIds(data), pending: [] as number[] }
  const text = stringify({ data }, "payload", undefined, undefined, undefined, sink)
  const tree = JSON.parse(text)
  expect(tree.data.page.slow).toEqual(["$Q", 0])
  expect(tree.data.page.list).toEqual(["$Q", 1, 0, [{ n: 1 }, ["$R", 1]]])
  expect(tree.data.page.bad[0]).toBe("$Q")
  expect(tree.data.page.bad.slice(1, 3)).toEqual([2, 1])
  expect(tree.data.page.bad[3][0]).toBe("$E")
  expect(tree.data.page.at).toEqual({ n: 1 })
  expect(sink.pending).toEqual([0])

  const settles: DeferredRead = new Map()
  const back = parse(text, undefined, undefined, settles) as { data: { page: Record<string, Promise<unknown>> } }
  const page = back.data.page
  for (const key of ["slow", "list", "bad"]) expect(page[key]).toBeInstanceOf(Promise)
  expect(settledOf(page.slow!)).toBeUndefined()
  expect(settledOf(page.list!)).toEqual({ status: "fulfilled", value: [{ n: 1 }, { n: 1 }] })
  const [first, second] = (await page.list) as object[]
  expect(first).toBe(second!)
  expect(settledOf(page.bad!)?.status).toBe("rejected")
  expect(await page.bad!.catch((error: { status: number; message: string }) => [error.status, error.message])).toEqual([
    404,
    "gone",
  ])
  expect([...settles.keys()]).toEqual([0])
  settles.get(0)!({ status: "fulfilled", value: 2 })
  expect(await page.slow).toBe(2)
  expect(settledOf(page.slow!)).toEqual({ status: "fulfilled", value: 2 })
})

test("a pending promise taken over is settled by its taker alone, and one that settled cannot be taken", async () => {
  const settles: DeferredRead = new Map()
  const promise = parse(JSON.stringify(["$Q", 0]), undefined, undefined, settles) as Promise<unknown>
  const given: unknown[] = []
  const settle = takePending(promise, (settled) => given.push(settled))!
  settles.get(0)!({ status: "fulfilled", value: "of the document" })
  expect(given).toEqual([{ status: "fulfilled", value: "of the document" }])
  expect(settledOf(promise)).toBeUndefined()
  settle({ status: "fulfilled", value: "newer" })
  expect(await promise).toBe("newer")
  settles.delete(0)
  expect(takePending(promise, () => {})).toBeUndefined()
  expect(takePending(Promise.resolve(1), () => {})).toBeUndefined()
})

test("a promise the sink does not list, nested or without a sink, throws naming its path", () => {
  const nested = { page: { a: { b: Promise.resolve(1) } } }
  expect(() =>
    stringify({ data: nested }, "payload", undefined, undefined, undefined, { ids: deferredIds(nested) }),
  ).toThrow("Cannot serialize a Promise at payload.data.page.a.b")
  expect(() => stringify({ list: [Promise.resolve(1)] })).toThrow("Cannot serialize a Promise at data.list[0]")
  expect(() => parse(JSON.stringify(["$Q", 0]))).toThrow("Pending deferred value 0 outside a page payload")
  expect(() => parse(JSON.stringify(["$Q", -1, 0, 1]))).toThrow("Invalid deferred value id -1")
  expect(() => parse(JSON.stringify(["$Q", 0, 2, 1]))).toThrow("Invalid deferred value state 2")
})

test("a settled value refused by the serializer throws with the path of its promise", () => {
  const data = { page: { fn: settled(Promise.resolve({ f: () => 1 }), { f: () => 1 }) } }
  expect(() => stringify({ data }, "payload", undefined, undefined, undefined, { ids: deferredIds(data) })).toThrow(
    "Cannot serialize a function at payload.data.page.fn.f",
  )
})

test("in a defer parse a settled value that is a placeholder is fulfilled by reviveDeferred with the revived value", async () => {
  const types = { ...createPayloadTypes(), defer: true }
  const back = parse(JSON.stringify({ v: ["$Q", 0, 0, ["$P", "Tag", "x"]] }), undefined, types) as {
    v: Promise<unknown>
  }
  expect(settledOf(back.v)?.status).toBe("fulfilled")
  expect((settledOf(back.v) as { value: unknown }).value).toBeInstanceOf(ReducedValue)
  types.revivers.set("Tag", (data: string) => ({ tag: data }))
  reviveDeferred(back, types)
  expect(settledOf(back.v)).toEqual({ status: "fulfilled", value: { tag: "x" } })
  expect(await back.v).toEqual({ tag: "x" })
})

test("keep mode reads a settled value and writes it back unchanged", () => {
  const text = JSON.stringify({ data: { page: { v: ["$Q", 0, 0, ["$P", "Money", { c: 1 }]] } } })
  const back = parse(text, undefined, KEEP_PAYLOAD_TYPES) as { data: Record<string, unknown> }
  expect(stringify(back, "payload", undefined, undefined, undefined, { ids: deferredIds(back.data) })).toBe(text)
})

test("a HamurError's code round-trips through the payload; another error's code does not", () => {
  const [revived, other] = parse(
    stringify([
      codedError("HAMUR_E3015", { status: 400, message: "blocked" }),
      Object.assign(new Error("x"), { code: "HAMUR_E3015" }),
    ]),
  ) as [Error & { code?: string }, Error & { code?: string }]
  expect([revived.name, revived.code]).toEqual(["HamurError", "HAMUR_E3015"])
  expect(other.code).toBeUndefined()
})

const viaSlowPath = (value: unknown) => stringify(value, "data", { files: [] })

function plainTree(seed: number, depth: number): unknown {
  const pick = (n: number) => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return seed % n
  }
  const leaves = [
    "",
    "a",
    "<",
    "</script>",
    "<!--",
    "a\u2028b",
    "\u2029",
    "é😀",
    "\ud800",
    "$notATag",
    0,
    1,
    -1,
    1e21,
    1e-7,
    0.1,
    Number.MAX_SAFE_INTEGER,
    true,
    false,
    null,
  ]
  const make = (d: number): unknown => {
    const kind = d <= 0 ? 0 : pick(3)
    if (kind === 0) return leaves[pick(leaves.length)]
    const size = pick(4)
    if (kind === 1) return Array.from({ length: size }, () => make(d - 1))
    const out: Record<string, unknown> = {}
    for (let i = 0; i < size; i++)
      out[["k", "<k>", "a b", "\u2028", "1", "$x", "constructor"][pick(7)]! + i] = make(d - 1)
    return out
  }
  return make(depth)
}

test("a plain tree gives the same text by the fast path and the slow path", () => {
  const trees: unknown[] = [
    {},
    [],
    [[], {}, [[]]],
    "</script><script>alert(1)</script>",
    "\u2028\u2029",
    1e21,
    { n: 1e21, list: [1e21, 1e-7] },
    {
      rows: Array.from({ length: 50 }, (_, i) => ({
        id: i,
        name: `row <${i}>`,
        tags: ["a", "</script>"],
        on: i % 2 === 0,
      })),
    },
    Object.assign(Object.create(null), { a: 1, b: [Object.create(null)] }),
    JSON.parse('{"__proto__":{"x":1},"a":[1]}'),
    { "</script>": "\u2028", "\u2029": ["<"] },
  ]
  for (let seed = 1; seed <= 200; seed++) trees.push(plainTree(seed, 1 + (seed % 5)))
  for (const tree of trees) {
    const text = stringify(tree)
    expect(text).toBe(viaSlowPath(tree))
    expect(text).not.toMatch(/[<\u2028\u2029]/)
    expect(parse(text)).toEqual(tree as object)
  }
})

test("hostile plain data round-trips: prototype keys stay own data and nothing breaks out of a script body", () => {
  const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"s":"</script><!--"}')
  const text = stringify(hostile)
  expect(text).toBe(viaSlowPath(hostile))
  expect(text).not.toContain("</script>")
  const back = parse(text) as Record<string, unknown>
  expect(Object.keys(back)).toEqual(["__proto__", "constructor", "s"])
  expect(Object.getPrototypeOf(back)).toBe(Object.prototype)
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  expect(back.s).toBe("</script><!--")
})

test("a value JSON cannot hold is tagged, as before the fast path", () => {
  class Point {
    x = 1
  }
  const symbolKeyed = { [Symbol("k")]: 1, a: 1 }
  const sparse = [1, 2, 3]
  delete sparse[1]
  const shared = { n: 1 }
  const cases: Array<[unknown, unknown]> = [
    [new Date(5), ["$D", 5]],
    [new Map([[1, 2]]), ["$M", 1, 2]],
    [10n, ["$B", "10"]],
    [new Uint8Array([1, 2]), ["$T", "Uint8Array", "AQI="]],
    [{ a: undefined }, { a: ["$u"] }],
    [sparse, [1, ["$u"], 3]],
    [
      [-0, NaN, Infinity],
      [["$z"], ["$N"], ["$I"]],
    ],
    [
      ["$A", 1],
      ["$A", "$A", 1],
    ],
    [
      [shared, shared],
      [{ n: 1 }, ["$R", 1]],
    ],
    [symbolKeyed, { a: 1 }],
    [{ toJSON: undefined }, { toJSON: ["$u"] }],
  ]
  for (const [value, tree] of cases) expect(JSON.parse(stringify(value))).toEqual(tree as object)
  expect(() => stringify(new Point())).toThrow("Cannot serialize an instance of Point at data")
  expect(() => stringify({ p: Promise.resolve(1) })).toThrow("Cannot serialize a Promise at data.p")
  expect(() => stringify({ a: Object.setPrototypeOf(new Uint8Array([1, 2]), Object.prototype) })).toThrow(
    "Cannot serialize a view at data.a",
  )
  const cycle: Record<string, unknown> = { a: 1 }
  cycle.self = cycle
  expect(JSON.parse(stringify(cycle))).toEqual({ a: 1, self: ["$R", 0] })
  const back = parse(stringify(cycle)) as Record<string, unknown>
  expect(back.self).toBe(back)
})

test("with taint a plain tree still runs its checks, and a custom reducer still claims its objects", () => {
  const met: Array<object | string> = []
  stringify({ a: "x", b: [{ c: "y" }] }, "data", undefined, undefined, (v) => void met.push(v))
  expect(met).toContain("x")
  expect(met).toContain("y")
  expect(met).toContain("c")
  expect(() =>
    stringify({ secret: "s3" }, "data", undefined, undefined, (v) => {
      if (v === "s3") throw new Error("tainted")
    }),
  ).toThrow("tainted")

  const types = createPayloadTypes()
  types.reducers.set("Box", (v) => (v as { box?: unknown }).box !== undefined && (v as { box: unknown }).box)
  expect(JSON.parse(stringify({ a: { box: 1 } }, "data", undefined, types))).toEqual({ a: ["$P", "Box", 1] })
})

test("a deferred writer streams around plain data", () => {
  const pending = new Promise<number>(() => {})
  const data = { page: { rows: [{ id: 1 }], later: pending } }
  const sink = { ids: deferredIds(data), pending: [] as number[] }
  const text = stringify(data, "payload", undefined, undefined, undefined, sink)
  expect(JSON.parse(text)).toEqual({ page: { rows: [{ id: 1 }], later: ["$Q", 0] } })
  expect(sink.pending).toEqual([0])
  const plain = { page: { rows: [{ id: 1 }] } }
  expect(stringify(plain, "payload", undefined, undefined, undefined, { ids: deferredIds(plain) })).toBe(
    viaSlowPath(plain),
  )
})

test("a payload type name that is not an identifier, a transport entry without encode and decode, and a value no type reduces throw a coded error", () => {
  expect(() => setTransport([["app/transport.ts", { "not valid": moneyTransport.Money! }]])).toThrow(
    /^HAMUR_E2479 payload type name "not valid" must match/,
  )
  expect(() => setTransport([["app/transport.ts", { Money: {} as never }]])).toThrow(
    /^HAMUR_E2480 transport "Money" in app\/transport.ts needs encode and decode functions/,
  )
  expect(() => stringify({ run() {} })).toThrow(/^HAMUR_E2481 Cannot serialize a function at data.run/)
})

test("deferred plugin values keep their identity as Map keys and in error data", () => {
  const types = { ...createPayloadTypes(), defer: true }
  types.reducers.set("Money", moneyTransport.Money!.encode)
  const price = new Money(5, "USD")
  const offers = new Map<unknown, unknown>([
    [price, "sale"],
    ["regular", price],
  ])
  const error = Object.assign(new Error("sold out"), { data: price })
  const payload = { price, offers, error }
  const back = parse(stringify(payload, "data", undefined, types), undefined, types) as typeof payload
  const map = back.offers
  types.revivers.set("Money", moneyTransport.Money!.decode)
  reviveDeferred(back, types)
  expect(back.price).toBeInstanceOf(Money)
  expect(back.offers).toBe(map)
  expect(map.get(back.price)).toBe("sale")
  expect([...map.keys()]).toEqual([back.price, "regular"])
  expect(map.get("regular")).toBe(back.price)
  expect(back.error.data).toBe(back.price)
})

test("a checked mixed graph visits keys before getters and numbers references before reduction", () => {
  const order: string[] = []
  const shared = {
    get name() {
      order.push("get")
      return "name value"
    },
  }
  const types = createPayloadTypes()
  types.reducers.set("Observe", (value) => {
    if (value === shared) order.push("reduce")
    return false
  })
  const check = (v: object | string, path: () => string) => {
    if (v === shared || typeof v === "string") order.push(String(v === shared ? "shared" : v) + " " + path())
  }
  const graph = { a: shared, b: new Map([[1, shared]]), c: undefined }
  expect(JSON.parse(stringify(graph, "root", undefined, types, check))).toEqual({
    a: { name: "name value" },
    b: ["$M", 1, ["$R", 1]],
    c: ["$u"],
  })
  expect(order).toEqual([
    "a root",
    "shared root.a",
    "reduce",
    "name root.a",
    "get",
    "name value root.a.name",
    "b root",
    "c root",
    "get",
  ])
})
