import { expect, test } from "bun:test"
import { redirect } from "../app/redirect.ts"
import type { NotSerializable } from "../app/serialized.ts"
import type { Handler } from "../app/server-function.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { createEvent } from "../server/event.ts"
import { defineHandler } from "./function.ts"
import { toRecord } from "../shared/entries.ts"
import { checkJsonValue, queryOf, routeReader, type JsonSafe, type RouteParams } from "./function-route.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <T extends true>(): T | void => {}

const schema = <T>(): StandardSchemaV1<unknown, T> => ({
  "~standard": { version: 1, vendor: "test", validate: (value) => ({ value: value as T }) },
})

class Row {
  id = 1
  save(): void {}
}

class Money {
  cents = 1
  toJSON(): number {
    return this.cents
  }
}

test("RouteParams reads every route parameter form", () => {
  same<Equal<RouteParams<"/v1/posts">, never>>()
  same<Equal<RouteParams<string>, never>>()
  same<Equal<RouteParams<"/v1/posts/:id">, "id">>()
  same<Equal<RouteParams<"/v1/:org_id/posts/:id?">, "org_id" | "id">>()
  same<Equal<RouteParams<"/sitemap-:id.xml">, "id">>()
  same<Equal<RouteParams<"/files/**:rest">, "rest">>()
  same<Equal<RouteParams<"/files/**:rest?">, "rest">>()
  same<Equal<[RouteParams<"/v1/posts">] extends [never] ? true : false, true>>()
})

test("JsonSafe keeps what the route's check passes and names what it refuses", () => {
  same<
    Equal<
      JsonSafe<{ id: number; at: Date; link: URL; price: Money; tags?: string[] }>,
      { id: number; at: Date; link: URL; price: Money; tags?: string[] }
    >
  >()
  same<Equal<JsonSafe<string | null | undefined>, string | null | undefined>>()
  same<Equal<JsonSafe<Response | { id: number }>, Response | { id: number }>>()
  same<Equal<JsonSafe<ReadableStream<{ id: number }>>, ReadableStream<{ id: number }>>>()
  same<Equal<JsonSafe<unknown[]>, unknown[]>>()
  same<Equal<JsonSafe<any>, any>>()
  // @ts-expect-error a Map is refused
  same<Equal<JsonSafe<{ tags: Map<string, number> }>, { tags: Map<string, number> }>>()
  // @ts-expect-error a chunk is checked
  same<Equal<JsonSafe<AsyncIterable<bigint>>, AsyncIterable<bigint>>>()
  // @ts-expect-error JSON would turn the item into null
  same<Equal<JsonSafe<Array<string | undefined>>, Array<string | undefined>>>()
  interface Tree {
    children: Tree[]
    label: string
  }
  same<Equal<JsonSafe<Tree>, Tree>>()
})

test("JsonSafe passes an object with name and message and refuses an Error", () => {
  type Entry = { id: number; name: string; message: string }
  same<Equal<JsonSafe<{ entry: Entry }>, { entry: Entry }>>()
  // @ts-expect-error an Error is refused
  same<Equal<JsonSafe<{ error: Error }>, { error: Error }>>()
  class QuotaError extends Error {
    limit = 1
  }
  // @ts-expect-error a subclass of Error is refused
  same<Equal<JsonSafe<{ error: QuotaError }>, { error: QuotaError }>>()
})

test("the run-time check names where the refused value stands", () => {
  const at = (value: unknown) => {
    try {
      checkJsonValue(value, "output", "GET /x")
    } catch (error) {
      return /returned (.*), which JSON/.exec((error as Error).message)![1]
    }
  }
  const cycle: Record<string, unknown> = { ok: [1] }
  cycle.list = [0, { back: cycle }]
  const shared = { n: 1 }
  expect(at(undefined)).toBe("undefined at output")
  expect(at({ a: [{ b: 1 }, { b: [2, 3n] }] })).toBe("a bigint at output.a[1].b[1]")
  expect(at({ first: { deep: [1] }, rows: [new Map()] })).toBe("an instance of Map at output.rows[0]")
  expect(at([[], [Number.NaN]])).toBe("NaN at output[1][0]")
  expect(at(cycle)).toBe("a cycle at output.list[1].back")
  expect(at({ when: { toJSON: () => ({ at: [() => 1] }) } })).toBe("a function at output.when.at[0]")
  expect(at({ left: shared, right: [shared, shared], gone: undefined })).toBeUndefined()

  const seen: string[] = []
  checkJsonValue(
    { a: ["x", { b: "y" }] },
    "output",
    "GET /x",
    (value, path) => void seen.push(`${path()} ${typeof value}`),
  )
  expect(seen).toEqual([
    "output object",
    "output string",
    "output.a object",
    "output.a[0] string",
    "output.a[1] object",
    "output.a[1] string",
    "output.a[1].b string",
  ])
})

test("the JSON check forgets finished branches and finds cycles back to shallow and deep ancestors", () => {
  const end: unknown[] = []
  const middle = [end]
  let root: unknown[] = [middle, middle]
  for (let i = 0; i < 24; i++) root = [root]
  const check = () => checkJsonValue(root, "output", "GET /tree")
  check()
  for (const parent of [root, middle]) {
    end.push(parent)
    expect(check).toThrow(`a cycle at output${"[0]".repeat(27)}`)
    end.pop()
    check()
  }
})

test("the JSON check visits getters, keys, toJSON and values in order on every occurrence", () => {
  const seen: string[] = []
  const shared = {
    get value() {
      seen.push("get")
      return {
        toJSON() {
          seen.push("toJSON")
          return "ok"
        },
      }
    },
  }
  checkJsonValue([shared, shared], "output", "GET /tree", (value, path) => {
    if (typeof value === "string") seen.push(`${value} at ${path()}`)
  })
  expect(seen).toEqual([
    "get",
    "value at output[0]",
    "toJSON",
    "ok at output[0].value",
    "get",
    "value at output[1]",
    "toJSON",
    "ok at output[1].value",
  ])
})

test("a route parameter missing from input refuses the definition", () => {
  const refused = defineHandler({
    method: "GET",
    route: "/v1/posts/:id",
    input: schema<{ include?: string }>(),
    handler: () => ({ ok: true }),
  })
  same<Equal<typeof refused.refused, 'route "/v1/posts/:id" has parameter "id", which input does not declare'>>()
  // @ts-expect-error the definition is the message, not a handler
  void (() => refused({}))
  const annotated = defineHandler({ route: "/v1/posts/:id", handler: (input: { title: string }) => input.title })
  // @ts-expect-error the handler's own type is its input
  void (() => annotated({ title: "x" }))
})

test("a handler a route's JSON cannot carry refuses the definition", () => {
  const map = defineHandler({ method: "GET", route: "/v1/a", handler: () => new Map<string, number>() })
  same<
    Equal<typeof map.refused, "returned an instance of Map, which JSON cannot carry; return plain data on a route">
  >()
  const big = defineHandler({ method: "GET", route: "/v1/b", handler: async () => ({ total: 1n }) })
  same<Equal<typeof big.refused, "returned a bigint, which JSON cannot carry; return plain data on a route">>()
  const row = defineHandler({ method: "GET", route: "/v1/c", handler: () => new Row() })
  same<Equal<typeof row.refused, "returned a function, which JSON cannot carry; return plain data on a route">>()
  // @ts-expect-error not callable
  void (() => map())
  // @ts-expect-error not callable
  void (() => big())
  // @ts-expect-error not callable
  void (() => row())
})

test("every definition a route allows stays a handler", () => {
  const noParam = defineHandler({ method: "GET", route: "/v1/posts", handler: () => [{ id: 1 }] })
  same<Equal<typeof noParam, Handler<unknown, { id: number }[], unknown, { id: number }[]>>>()
  const typed = defineHandler({
    method: "GET",
    route: "/v1/posts/:id",
    input: schema<{ id: number }>(),
    output: schema<{ id: number; title: string }>(),
    handler: ({ id }) => ({ id, title: "x" }),
  })
  same<
    Equal<typeof typed, Handler<{ id: number }, { id: number; title: string }, unknown, { id: number; title: string }>>
  >()
  const untyped = defineHandler({ method: "GET", route: "/v1/posts/:id", handler: () => ({ at: new Date() }) })
  same<Equal<typeof untyped, Handler<unknown, { at: Date }, unknown, { at: Date }>>>()
  const raw = defineHandler({ method: "*", route: "/hook/:id", raw: true, handler: () => new Map<string, number>() })
  same<Equal<typeof raw, Handler<unknown, Map<string, number>, unknown, Map<string, number>>>>()
  const answers = defineHandler({
    method: "POST",
    route: "/v1/go",
    handler: () => (Math.random() > 0.5 ? redirect("/") : new Response()),
  })
  expect(typeof answers).toBe("function")
  const internal = defineHandler({ handler: () => new Map([[1n, new Row()]]) })
  same<
    Equal<
      typeof internal,
      Handler<
        unknown,
        Map<
          bigint,
          {
            id: number
            save: NotSerializable<"not serializable: data.<map value>.save is a function; the payload cannot carry it">
          }
        >,
        unknown,
        Map<bigint, Row>
      >
    >
  >()
  const named = defineHandler<{ id: string }, { id: string }>({ route: "/v1/x/:id", handler: (input) => input })
  same<Equal<typeof named, Handler<{ id: string }, { id: string }, unknown, { id: string }>>>()
})

const sentTo = (url: string, body?: string, type = "application/json") =>
  createEvent(
    new Request(`http://localhost${url}`, {
      ...(body === undefined ? {} : { method: "POST", body, headers: { "content-type": type } }),
    }),
  )

test("the input of a request without a body is read without a promise", () => {
  const read = routeReader("/v1/x/:id", false)
  const { input, source } = read(sentTo("/v1/x/7?tag=a&tag=b&__proto__=c#d?e=f"), { id: "7" }) as Awaited<
    ReturnType<typeof read>
  >
  expect(input).toEqual(JSON.parse('{ "id": "7", "tag": ["a", "b"], "__proto__": "c" }'))
  expect(Object.getPrototypeOf(input)).toBe(Object.prototype)
  expect(["id", "tag", "other", "toString"].map(source)).toEqual(["params", "query", "query", "query"])
})

test("the body joins the path and the query, and a name in two of them holds one value", async () => {
  const read = routeReader("/v1/x/:id", false)
  const asked = async (query: string, body: string, params: Record<string, string> = { id: "7" }) =>
    await read(sentTo(`/v1/x/7${query}`, body), params)
  const { input, source } = await asked("?tag=a", '{ "tag": "a", "id": 7, "n": 1, "__proto__": { "x": 1 } }')
  expect(Object.keys(input as object).toSorted()).toEqual(["__proto__", "id", "n", "tag"])
  expect(Object.getPrototypeOf(input)).toBe(Object.prototype)
  expect(input).toMatchObject({ id: "7", tag: "a", n: 1 })
  expect(["id", "tag", "n"].map(source)).toEqual(["params", "query", "body"])
  await expect(asked("?tag=a", '{ "tag": "b" }')).rejects.toMatchObject({
    status: 400,
    message: 'Input "tag" differs between query and body',
  })
  await expect(asked("?id=8", "{}")).rejects.toMatchObject({
    status: 400,
    message: 'Input "id" differs between path and query',
  })
  await expect(asked("", "[1]")).rejects.toMatchObject({
    status: 400,
    message: "The body must be a JSON object: this route also takes input from its path or query",
  })
  expect((await asked("", "[1]", {})).input).toEqual([1])
  await expect(asked("", "{")).rejects.toMatchObject({ status: 400, message: "Invalid JSON body" })
})

test("a body without path or query fields is the input itself, unless the params were written while it was read", async () => {
  const read = routeReader("/v1/x", false)
  const sent = async (body: string, params: Record<string, string> = {}) =>
    (await read(sentTo("/v1/x", body), params)).input
  const own = await sent('{ "n": 1, "__proto__": { "x": 1 } }')
  expect(Object.keys(own as object)).toEqual(["n", "__proto__"])
  expect(Object.getPrototypeOf(own)).toBe(Object.prototype)
  expect([await sent("[1]"), await sent("7"), await sent("null"), await sent("")]).toEqual([[1], 7, null, {}])
  const params: Record<string, string> = {}
  const pending = read(sentTo("/v1/x", '{ "id": 1 }'), params)
  params.id = "2"
  await expect(pending).rejects.toMatchObject({
    status: 400,
    message: 'Input "id" differs between path and body',
  })
})

test("a body of another type is refused with 415 and the type the route takes", async () => {
  const event = sentTo("/v1/x/7", "a", "text/plain")
  await expect((async () => routeReader("/v1/x/:id", false)(event, { id: "7" }))()).rejects.toMatchObject({
    status: 415,
  })
  expect(event.response.headers.get("accept-post")).toBe("application/json")
})

test("JSON cycles name the edge back to the first or a deeper ancestor", () => {
  const first: unknown[] = []
  first.push(first)
  const second: Record<string, unknown> = {}
  second.list = [second]
  const inner: Record<string, unknown> = {}
  inner.children = [{ parent: inner }]
  const validate = (value: unknown) => checkJsonValue(value, "output", "GET /x")
  expect(() => validate(first)).toThrow("a cycle at output[0]")
  expect(() => validate(second)).toThrow("a cycle at output.list[0]")
  expect(() => validate({ data: [inner] })).toThrow("a cycle at output.data[0].children[0].parent")
  expect(() => validate({ toJSON: () => second })).toThrow("a cycle at output.list[0]")
  const shared = { items: [1, 2] }
  validate([shared, shared, { toJSON: () => [shared] }])
})

test("validation restores a record's path after deeper siblings and toJSON", () => {
  const values: string[] = []
  const shared = { label: "shared" }
  const rows = [
    { deep: [{ toJSON: () => ({ nested: shared }) }], empty: undefined, end: "first" },
    { shallow: shared, end: "second" },
  ]
  checkJsonValue(rows, "result", "list", (value, path) => {
    if (typeof value === "string") values.push(`${path()} ${value}`)
  })
  expect(values).toEqual([
    "result[0] deep",
    "result[0].deep[0] nested",
    "result[0].deep[0].nested label",
    "result[0].deep[0].nested.label shared",
    "result[0] end",
    "result[0].end first",
    "result[1] shallow",
    "result[1].shallow label",
    "result[1].shallow.label shared",
    "result[1] end",
    "result[1].end second",
  ])
})

test("a cycle through a late object child is detected at every ancestor depth", () => {
  for (const target of [0, 1, 2, 12, 31]) {
    const nodes = Array.from({ length: 32 }, () => ({ id: 1, title: "ok", next: [] as unknown[] }))
    for (let i = 0; i < nodes.length; i++) nodes[i]!.next.push(null, nodes[i + 1] ?? nodes[target])
    expect(() => checkJsonValue(nodes[0], "result", "list")).toThrow(
      "a cycle at result" + ".next[1]".repeat(nodes.length),
    )
  }
})

test("array validation reads present elements in order even when the array supplies its own iterator methods", () => {
  const list = new Array<number>(4)
  list[2] = 4
  list.forEach = () => {}
  expect(() => checkJsonValue(list, "result", "list")).not.toThrow()
  list[3] = NaN
  expect(() => checkJsonValue(list, "result", "list")).toThrow("NaN at result[3]")
})

test("array scalars keep their indexes for taint checks and invalid values", () => {
  const values = [null, true, 1, "one", ["two", 3], "three", undefined]
  const seen: string[] = []
  expect(() =>
    checkJsonValue(values, "output", "list", (value, path) => {
      if (typeof value === "string") seen.push(`${path()} ${value}`)
    }),
  ).toThrow("undefined at output[6]")
  expect(seen).toEqual(["output[3] one", "output[4][0] two", "output[5] three"])
  expect(() => checkJsonValue([0, false, [-Infinity]], "output", "list")).toThrow("-Infinity at output[2][0]")
})

test("flat record validation checks string keys and values and rejects nonfinite numbers after them", () => {
  const record = { active: true, label: "private value", count: 42, empty: null, score: Infinity }
  const seen: string[] = []
  expect(() =>
    checkJsonValue([record], "result", "list", (value, path) => {
      if (typeof value === "string") seen.push(`${path()} ${value}`)
    }),
  ).toThrow("Infinity at result[0].score")
  expect(seen).toEqual([
    "result[0] active",
    "result[0] label",
    "result[0].label private value",
    "result[0] count",
    "result[0] empty",
    "result[0] score",
  ])
})

test("plain query fields keep empty names, repeated values and the first equals sign", () => {
  const url = "https://example.test/items?&flag&&=one&a=b=c&flag=2&=two&flag&0=zero&.x_~-#ignored=1"
  const first = queryOf(url, () => {
    throw new Error("Plain fields should not need the platform decoder")
  })
  expect(first).toEqual({ flag: ["", "2", ""], "": ["one", "two"], a: "b=c", 0: "zero", ".x_~-": "" })
  expect(queryOf(url)?.flag).not.toBe(first?.flag)
  expect(queryOf("https://example.test/items?")).toEqual({})
  expect(queryOf("https://example.test/items#?q=a")).toBeUndefined()
})

test("route queries match the platform reader across decoding and size boundaries", () => {
  for (const text of [
    "a=1&__proto__=x&__proto__=y&constructor=z&toString",
    "q=a+b&q=a%2Bb&%71=c&bad=%FF",
    "a=1&b=2&c=3&a=4&b=5&a=6",
    "&&flag&other&&=x=y&flag=&other&flag==&&",
    "f&".repeat(510) + "k=v",
    "&".repeat(1024),
    "?a=b&b=?",
    "q=☃",
    "x=1&".repeat(256),
    "x=1&".repeat(256) + "x",
  ]) {
    const expected = toRecord(new URLSearchParams("?" + text))
    const record = queryOf("https://example.test/?" + text)!
    expect(Object.getPrototypeOf(record)).toBe(Object.prototype)
    expect(Reflect.ownKeys(record)).toEqual(Reflect.ownKeys(expected))
    expect(Object.getOwnPropertyDescriptors(record)).toEqual(Object.getOwnPropertyDescriptors(expected))
  }
})
