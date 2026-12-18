import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import type { MdNode } from "hamur/markdown"
import type { StandardSchemaV1 } from "hamur/server"
import { createEvent, setServerLogger, useLogger } from "../../../hamur/src/server/event.ts"
import { createLogger } from "../../../hamur/src/log/index.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { DEPTH_MAX, NODES_MAX } from "../body.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { answerAdminApi } from "./admin/api.ts"
import type { AdminDeps } from "./admin/types.ts"
import { createEntryCheck, createEntryStore, publishedEntries } from "./entries.ts"

/** A callout's props: `type` is tip or warning, `meta` a nested one. */
const callout: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) => {
      const { type } = value as { type?: unknown }
      return type === "tip" || type === "warning"
        ? { value }
        : { issues: [{ message: 'Expected "tip" or "warning"', path: ["type"] }] }
    },
  },
}
const schemas = { callout }
const db = createDatabase("default", "sqlite", () =>
  openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
)
const rich = { type: "array", "x-hamur-cms": "markdown" }
const deps: AdminDeps = {
  admin: {
    path: "/admin",
    baseURL: "/",
    trailingSlash: "ignore",
    assets: { script: "/main.js", styles: [] },
    collections: [
      {
        name: "posts",
        type: "page",
        schema: {
          type: "object",
          properties: { intro: rich, parts: { type: "array", items: { type: "object", properties: { text: rich } } } },
        },
      },
    ],
  },
  schemas: {},
  blocks: { list: [{ name: "callout", schema: {} }], schemas },
  appCollections: ["posts"],
  db: () => db,
  user: async () => "ada",
  tenant: () => "a",
  login: "/login",
  announce: async () => {},
}

const send = async (method: "POST" | "PATCH", path: string, json: unknown) => {
  const response = await answerAdminApi(
    createEvent(
      new Request(`https://a.test/admin/api/${path}`, {
        method,
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify(json),
      }),
    ),
    deps,
  )
  return [response.status, (await response.json()) as { message?: string; issues?: unknown }] as const
}
const create = (id: string, fields: Record<string, unknown>) => send("POST", "c/posts", { id, data: {}, ...fields })
const root = (...nodes: unknown[]) => ["root", {}, ...nodes]
const p = (...children: MdNode[]): MdNode => ["p", {}, ...children]
const count = async () => Number((await db.first<{ n: number }>`select count(*) as n from cms_entries`)!.n)

beforeAll(async () => {
  mountStorage("cache", memoryDriver())
  const dir = join(MIGRATIONS_DIR, "sqlite")
  for (const file of (await readdir(dir)).sort()) await db.exec(await Bun.file(join(dir, file)).text())
  await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${new Date()})`
})
beforeEach(async () => {
  await db.run`delete from cms_entries`
  await db.run`delete from cms_revisions`
})
afterAll(() => db.close())

describe("a save", () => {
  test("of a block whose props its propsSchema refuses is 422 with the block, its place and every issue, and writes nothing", async () => {
    const body = root(p("a"), p("b"), p("c"), ["callout", { type: "note" }, p("x")])
    expect(await create("a", { body })).toEqual([
      422,
      {
        message: 'block "Callout" at body.children[3]: type: Expected "tip" or "warning"',
        issues: [{ message: 'Expected "tip" or "warning"', path: ["body", "children", 3, "props", "type"] }],
      },
    ])
    expect(await count()).toBe(0)
    expect((await create("a", { body: root(["callout", { type: "tip" }, p("x")]) }))[0]).toBe(201)
    const [status, refused] = await send("PATCH", "c/posts/a", {
      version: 1,
      body: root(["callout", { type: "tip" }, ["callout", {}]]),
    })
    expect([status, refused.message]).toEqual([
      422,
      'block "Callout" at body.children[0].children[0]: type: Expected "tip" or "warning"',
    ])
  })

  test("checks the rich text fields of the data too, in a group and a list", async () => {
    const bad = root(["callout", {}])
    expect((await create("a", { data: { intro: bad } }))[1].message).toBe(
      'block "Callout" at intro.children[0]: type: Expected "tip" or "warning"',
    )
    expect((await create("a", { data: { parts: [{ text: root() }, { text: bad }] } }))[1].message).toBe(
      'block "Callout" at parts[1].text.children[0]: type: Expected "tip" or "warning"',
    )
  })

  test("of something that is no Markdown AST is 422 with its place", async () => {
    const message = async (body: unknown) => {
      const [status, answer] = await create("a", { body })
      expect(status).toBe(422)
      return answer.message
    }
    expect(await message({ type: "root" })).toBe(
      'posts/a: body: Expected a Markdown AST, ["root", {}, ...children] (got {"type":"root"})',
    )
    expect(await message(root(p("a"), { html: "x" }))).toBe(
      'posts/a: body.children[1]: Expected text or [tag, props, ...children] (got {"html":"x"})',
    )
    expect(await message(root(["Script", {}]))).toBe(
      'posts/a: body.children[0]: "Script" is not a Markdown element or a component name',
    )
    expect(await message(root(["callout", { type: "tip", "a b": 1 }]))).toBe(
      'posts/a: body.children[0]: "a b" cannot be the name of a prop',
    )
    expect(await message(root(["math", {}, "x"]))).toBe(
      'posts/a: body.children[0]: "math" cannot be written as Markdown',
    )
  })

  test("is bound in depth and size, however deep the request is", async () => {
    let deep: unknown = "x"
    for (let index = 0; index < 5000; index++) deep = ["blockquote", {}, deep]
    const [status, answer] = await create("a", { body: root(deep) })
    expect([status, answer.message]).toEqual([
      422,
      expect.stringContaining(`Must not nest more than ${DEPTH_MAX} deep`),
    ])
    const [, wide] = await create("a", { body: root(...Array.from({ length: NODES_MAX }, () => "x")) })
    expect(wide.message).toBe(`posts/a: body: Must not hold more than ${NODES_MAX} nodes and prop values`)
    let prop: unknown = 1
    for (let index = 0; index < 5000; index++) prop = [prop]
    expect((await create("a", { body: root(["callout", { type: "tip", prop }]) }))[0]).toBe(422)
  })

  test("takes a component without a propsSchema only as the entry has it already", async () => {
    const note = (x: number) => root(["note", { x }, p("n")])
    const refusal =
      'block "Note" at body.children[0]: the component exports no propsSchema, so its props cannot be checked'
    expect((await create("a", { body: note(1) }))[1].message).toBe(refusal)
    await create("a", { body: root() })
    await db.run`update cms_entries set body = ${JSON.stringify(note(1))} where id = 'a'`
    expect((await send("PATCH", "c/posts/a", { version: 1, body: note(2) }))[1].message).toBe(refusal)
    expect(await send("PATCH", "c/posts/a", { version: 1, body: root(p("new"), ...note(1).slice(2)) })).toMatchObject([
      200,
      { version: 2 },
    ])
  })
})

describe("a collection made in the admin", () => {
  const save = (data: unknown) => send("POST", "c/events", { id: "a", data })

  test("stores a rich text field its editor sends, and refuses a required one without a node", async () => {
    await db.run`insert into cms_collections (tenant_id, name, type, singleton, "schema", version, created_at, updated_at) values ('a', 'events', 'data', 0, ${JSON.stringify({ type: "object", properties: { text: rich }, required: ["text"] })}, 1, ${new Date()}, ${new Date()})`
    expect(await save({ text: root() })).toEqual([
      422,
      {
        message: "events/a: text: Must hold at least one node",
        issues: [{ message: "Must hold at least one node", path: ["text"] }],
      },
    ])
    expect((await save({ text: root(["callout", {}]) }))[1].message).toBe(
      'block "Callout" at text.children[0]: type: Expected "tip" or "warning"',
    )
    expect((await save({ text: root(["math", {}]) }))[1].message).toBe(
      'events/a: text.children[0]: "math" cannot be written as Markdown',
    )
    expect((await save({ text: root(p("x"), ["callout", { type: "tip" }]) }))[0]).toBe(201)
  })
})

describe("a read", () => {
  const lines: string[] = []
  const previous = useLogger()
  beforeAll(() => setServerLogger(createLogger({ sink: { write: ({ msg }) => void lines.push(String(msg)) } })))
  afterAll(() => setServerLogger(previous))
  const refused = () => lines.filter((line) => line.includes("propsSchema refuses"))

  test("renders nothing for a stored block its propsSchema refuses, in its place, and logs it once per entry version", async () => {
    const check = createEntryCheck(() => db, schemas)
    const store = createEntryStore({
      database: () => db,
      request: async () => ({ tenant: "a", drafts: true, now: new Date() }),
      app: ["posts"],
      check,
    })
    const read = async () => (await store.query("posts", {})) as Array<Record<string, unknown>>
    await create("a", { body: root() })
    const bad: MdNode = ["callout", { type: "note" }, p("secret")]
    await db.run`update cms_entries set body = ${JSON.stringify(root(p("a"), bad, p("b"), ["callout", { type: "tip" }, bad]))}, data = ${JSON.stringify({ intro: root(bad) })}, status = 'published', published_at = ${new Date(0)} where id = 'a'`
    const [entry] = await read()
    expect(entry!.body).toEqual(root(p("a"), ["html", {}], p("b"), ["callout", { type: "tip" }, ["html", {}]]))
    expect(entry!.intro).toEqual(root(["html", {}]))
    await read()
    const [published] = await publishedEntries(db, { tenant: "a", collection: "posts", now: new Date(), check })
    expect(published).toMatchObject({ body: entry!.body })
    expect(refused()).toHaveLength(1)
    expect(refused()[0]).toBe(
      'cms: block "Callout" of entry "posts/a" has props its propsSchema refuses: type: Expected "tip" or "warning"',
    )
    await db.run`update cms_entries set version = version + 1 where id = 'a'`
    await read()
    expect(refused()).toHaveLength(2)
  })
})
