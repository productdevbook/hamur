import { expect, test } from "bun:test"
import type { ContentEntry } from "../types.ts"
import { createClientQuery, type ClientQueryConfig } from "./client.ts"
import { QueryError } from "./query.ts"

const posts: ContentEntry[] = [
  { collection: "blog", id: "a", stem: "a", extension: "md", date: "2026-01-01" },
  { collection: "blog", id: "b", stem: "b", extension: "md", date: "2026-02-01" },
]

const config = (mode: ClientQueryConfig["mode"], loads: string[] = []): ClientQueryConfig => ({
  mode,
  collections: {
    blog: {
      type: "data",
      expose: true,
      order: ["date", "DESC"],
      load: () => (loads.push("blog"), Promise.resolve({ default: posts })),
    },
    authors: { type: "data", expose: false },
  },
})

test("an unexposed collection throws at queryCollection, in both modes", () => {
  for (const mode of ["api", "local"] as const) {
    expect(() => createClientQuery(config(mode))("authors")).toThrow(
      'queryCollection("authors"): the collection is not exposed to the client (expose: false)',
    )
  }
})

test("a collection under basicAuth throws at queryCollection in the browser, in both modes", () => {
  for (const mode of ["api", "local"] as const) {
    const guarded = config(mode)
    guarded.collections.blog!.basicAuth = true
    expect(() => createClientQuery(guarded)("blog")).toThrow(
      'queryCollection("blog"): pages of the collection are under basicAuth, whose credentials a browser does not send to /_hamur/content/query; query it in a handler that a read of the page calls, which runs on the server',
    )
  }
})

test("an unknown collection throws", () => {
  expect(() => createClientQuery(config("api"))("nope")).toThrow('queryCollection: unknown collection "nope"')
})

test('"api" posts the query object, not code, and a 400 message becomes the error', async () => {
  const sent: unknown[] = []
  const query = createClientQuery(config("api"), async (body) => {
    sent.push(body)
    if (sent.length === 2) throw new QueryError('unknown field "nope" in collection "blog"')
    return [{ id: "b" }]
  })
  expect(await query("blog").where("date", ">", "2026-01-15").select("id").limit(5).all()).toEqual([{ id: "b" }])
  expect(sent[0]).toEqual({
    collection: "blog",
    query: { where: [{ join: "AND", field: "date", operator: ">", value: "2026-01-15" }], select: ["id"], limit: 5 },
  })
  expect(JSON.parse(JSON.stringify(sent[0]))).toEqual(sent[0])
  await expect(query("blog").where("nope", "=", 1).all()).rejects.toThrow(
    'queryCollection: unknown field "nope" in collection "blog"',
  )
})

test('"local" imports the chunk once and runs the engine with the collection order', async () => {
  const loads: string[] = []
  const query = createClientQuery(config("local", loads), () => Promise.reject(new Error("no endpoint")))
  expect((await query("blog").all()).map((entry) => entry.id)).toEqual(["b", "a"])
  expect(await query("blog").where("date", "<", "2026-01-15").count()).toBe(1)
  expect(loads).toEqual(["blog"])
})

test('a closed collection asks the server under "local" too, and its page asks with signIn', async () => {
  const guarded = config("local")
  guarded.collections.blog = { type: "data", expose: true, closed: true }
  const sent: object[] = []
  const post = async (body: object) => (sent.push(body), [])
  expect(await createClientQuery(guarded, post)("blog").all()).toEqual([])
  expect(await createClientQuery(guarded, post, true)("blog").all()).toEqual([])
  expect(sent).toEqual([
    { collection: "blog", query: {} },
    { collection: "blog", query: {}, signIn: true },
  ])
})
