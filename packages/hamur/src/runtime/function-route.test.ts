import { expect, test } from "bun:test"
import { redirect } from "../app/redirect.ts"
import type { NotSerializable } from "../app/serialized.ts"
import type { Handler } from "../app/server-function.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { defineHandler } from "./function.ts"
import { checkJsonValue, type JsonSafe, type RouteParams } from "./function-route.ts"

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
