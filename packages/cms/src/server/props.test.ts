import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import type { ContentEntry } from "@hamur/content"
import { appGrant } from "@hamur/content/db"
import type { MdNode } from "hamur/markdown"
import type { StandardSchemaV1 } from "hamur/server"
import { createEvent, setServerLogger, useLogger } from "../../../hamur/src/server/event.ts"
import { createLogger } from "../../../hamur/src/log/index.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage } from "../../../hamur/src/server/storage/index.ts"
import { NOT_ATTRIBUTES, URL_ATTRIBUTES } from "../../../hamur/src/markdown/view.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { ACTING_SLOTS, DEPTH_MAX, NODES_MAX } from "../body.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { answerAdminApi } from "./admin/api.ts"
import { createEntry, updateEntry } from "./publish.ts"
import type { AdminDeps } from "./admin/types.ts"
import { createEntryCheck, createEntryStore, publishedEntries } from "./entries.ts"
import { mergeRows } from "./mixed.ts"
import { refuseDocuments, type AppBlocks } from "./props.ts"
import { MarkdownTree } from "../../../adapter-html/src/markdown-tree.ts"
import { setAuthz } from "../../../hamur/src/server/authz/define.ts"
import { useCmsPolicies } from "../../../../tests/utils/cms-policies.ts"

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
const blocks: AppBlocks = {
  list: [
    { name: "callout", schema: {}, props: ["title", "type"] },
    { name: "wild", schema: {}, props: null },
  ],
  schemas: { callout, wild: callout },
}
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
  blocks,
  appCollections: ["posts"],
  db: () => db,
  user: async () => "ada",
  tenant: () => "a",
  site: () => ({ name: "Site A" }),
  login: "/login",
  announce: async () => {},
}

const send = async (method: "POST" | "PATCH", path: string, json: unknown, given = deps) => {
  const response = await answerAdminApi(
    createEvent(
      new Request(`https://a.test/admin/api/${path}`, {
        method,
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify(json),
      }),
    ),
    given,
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
  await useCmsPolicies({ database: () => db, user: async () => "ada", tenant: () => "a" })
})
beforeEach(async () => {
  await db.run`delete from cms_entries`
  await db.run`delete from cms_revisions`
})
afterAll(async () => {
  setAuthz(undefined)
  await db.close()
})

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

describe("a save from a version another save replaced", () => {
  const changed = (from: number, now: number) =>
    `This entry changed since you opened it (version ${from}, now ${now}). Reload to see the changes.`
  const note = root(["note", { x: 1 }, p("n")])

  test("is 409 before its blocks are checked against an entry that no longer has them", async () => {
    await create("a", { body: root() })
    await db.run`update cms_entries set body = ${JSON.stringify(note)} where id = 'a'`
    expect((await send("PATCH", "c/posts/a", { version: 1, body: root(p("new")) }))[0]).toBe(200)
    const [status, answer] = await send("PATCH", "c/posts/a", { version: 1, body: note })
    expect([status, answer.message]).toEqual([409, changed(1, 2)])
  })

  test("is 409 for an entry of a file too", async () => {
    const files = async () => [{ collection: "posts", id: "f", body: note }] as unknown as ContentEntry[]
    const writer = { db, tenant: "a", user: "ada", announce: async () => {}, blocks, mixed: { maxRows: 9, files } }
    await updateEntry(writer, "posts", "f", { version: 0, data: {}, body: root(p("new")) })
    await expect(updateEntry(writer, "posts", "f", { version: 0, data: {}, body: note })).rejects.toMatchObject({
      status: 409,
      message: changed(0, 1),
    })
  })
})

describe("a block carries only what its propsSchema declares", () => {
  const evil = "<img src=x onerror=alert(1)>"
  const at = async (node: MdNode) =>
    (await create("a", { body: root(p("a"), node) })) as [number, { message: string; issues: Array<{ path: unknown }> }]
  const slot = (name: string): MdNode => [
    "callout",
    { type: "tip" },
    ["template", { slot: name }, "javascript:alert(1)"],
  ]

  test.each(["children", "dangerouslySetInnerHTML", "icon", "Title"])("a save refuses the prop %s", async (name) => {
    const [status, { message, issues }] = await at(["callout", { type: "tip", [name]: evil }])
    expect([status, message, issues[0]!.path]).toEqual([
      422,
      `block "Callout" at body.children[1]: "${name}" is not a prop its propsSchema declares`,
      ["body", "children", 1, "props", name],
    ])
  })

  test.each(["type", "title", "children", "href", "src", "style", "onclick", "innerHTML"])(
    "a save refuses a slot named %s",
    async (name) => {
      const [status, { message, issues }] = await at(slot(name))
      expect([status, message, issues[0]!.path]).toEqual([
        422,
        `block "Callout" at body.children[1]: "${name}" cannot be the name of a slot`,
        ["body", "children", 1, "children", 0],
      ])
    },
  )

  test("its declared props, its children and any other slot are saved", async () => {
    const node: MdNode = ["callout", { type: "tip", title: "T" }, p("x"), ["template", { slot: "foot-note" }, p("y")]]
    expect((await at(node))[0]).toBe(201)
  })

  test("a block whose schema gives no JSON Schema is kept only as the entry has it", async () => {
    const refusal =
      'block "Wild" at body.children[1]: the propsSchema gives no JSON Schema, so the names of its props are not known'
    expect((await at(["wild", { type: "tip" }]))[1].message).toBe(refusal)
  })

  test("a component without a propsSchema is kept with the slots it has, not with another one", async () => {
    await create("a", { body: root() })
    const note = (name: string): MdNode => ["note", { x: 1 }, ["template", { slot: name }, p("n")]]
    await db.run`update cms_entries set body = ${JSON.stringify(root(note("side")))} where id = 'a'`
    expect((await send("PATCH", "c/posts/a", { version: 1, body: root(note("x")) }))[0]).toBe(422)
    expect((await send("PATCH", "c/posts/a", { version: 1, body: root(note("side")) }))[0]).toBe(200)
  })

  test("no slot has a name the renderer checks as an attribute", () => {
    const slots = [...NOT_ATTRIBUTES, ...URL_ATTRIBUTES, "srcset"].filter((name) => !name.includes(":"))
    expect([...ACTING_SLOTS].sort()).toEqual([...new Set(slots)].sort())
  })
})

describe("fields that are not saved, for the live preview", () => {
  const shown = async (fields: unknown, id = "a") => send("POST", "preview/fields", { collection: "posts", id, fields })

  test("hold a component whose props cannot be checked only as the entry has it stored", async () => {
    await create("a", {})
    const note: MdNode = ["note", { x: 1 }, p("n")]
    await db.run`update cms_entries set body = ${JSON.stringify(root(p("a"), note))} where id = 'a'`
    const body = root(p("b"), note, ["note", { x: 2 }], ["wild", { type: "tip" }])
    expect(await shown({ body })).toEqual([
      200,
      { fields: { body: root(p("b"), note, ["html", {}], ["html", {}]) } } as object,
    ])
  })

  test("hold what a read would leave of them, and no component nobody checked", async () => {
    await create("a", {})
    const good: MdNode = ["callout", { type: "tip", title: "T" }, p("x")]
    const body = root(
      p("a"),
      good,
      ["note", { src: "javascript:alert(1)", html: "<img src=x onerror=alert(1)>" }],
      ["wild", { type: "tip" }],
      ["callout", { type: "note" }],
      ["blockquote", {}, ["callout", { type: "tip", onclick: "x()" }, ["note", {}]]],
    )
    const left = root(
      p("a"),
      good,
      ["html", {}],
      ["html", {}],
      ["html", {}],
      ["blockquote", {}, ["callout", { type: "tip" }, ["html", {}]]],
    )
    const fields = { title: "Hi", body, parts: [{ text: root(["note", {}], good) }] }
    expect(await shown(fields)).toEqual([
      200,
      { fields: { title: "Hi", body: left, parts: [{ text: root(["html", {}], good) }] } } as object,
    ])
    expect((await db.first<{ version: number }>`select version from cms_entries where id = 'a'`)!.version).toBe(1)
  })

  test("are asked for an entry that is there, as an object", async () => {
    expect((await shown({}, "none"))[0]).toBe(404)
    await create("a", {})
    expect(await shown([])).toEqual([400, { message: "fields must be a JSON object (got [])" }])
  })
})

describe("every place a document is stored", () => {
  const bad = ["callout", { type: "note" }]
  const message = async (data: Record<string, unknown>) => {
    const [status, answer] = await create("a", { data })
    return [status, answer.message]
  }

  test.each(["id", "collection", "path", "locale", "body"])("%s is no field of the data", async (name) => {
    expect(await create("a", { data: { [name]: root(bad) } })).toEqual([
      422,
      {
        message: `posts/a: ${name}: Every entry has this itself; send it beside data`,
        issues: [{ message: "Every entry has this itself; send it beside data", path: [name] }],
      },
    ])
  })

  test("a document at any depth of the data is checked, marked or not", async () => {
    const refused = (place: string) => [
      422,
      `block "Callout" at ${place}.children[0]: type: Expected "tip" or "warning"`,
    ]
    expect(await message({ excerpt: root(bad) })).toEqual(refused("excerpt"))
    expect(await message({ a: { b: [1, root(bad)] } })).toEqual(refused("a.b[1]"))
    let deep: unknown = root(bad)
    for (let index = 0; index < 3000; index++) deep = [deep]
    expect((await message({ deep }))[0]).toBe(422)
    expect(await message({ tags: ["root", "linux"], row: ["Total sales", { a: 1 }] })).toEqual([201, undefined])
  })

  test("a list of nodes is no body and no excerpt", async () => {
    const expected = 'Expected a Markdown AST, ["root", {}, ...children] (got [["callout",{"type":"note"}]])'
    expect((await create("a", { body: [bad] }))[1].message).toBe(`posts/a: body: ${expected}`)
    expect(await message({ excerpt: [bad] })).toEqual([422, `posts/a: excerpt: ${expected}`])
  })

  test("a save through createEntry and updateEntry is held to it, whoever calls them", async () => {
    const writer = { db, tenant: "a", user: "ada", announce: async () => {}, blocks }
    const refused = { status: 422, message: 'block "Callout" at body.children[0]: type: Expected "tip" or "warning"' }
    await expect(createEntry(writer, "posts", { id: "a", data: {}, body: root(bad) })).rejects.toMatchObject(refused)
    await createEntry(writer, "posts", { id: "a", data: {} })
    await expect(updateEntry(writer, "posts", "a", { version: 1, body: root(bad) })).rejects.toMatchObject(refused)
    const mixed = {
      maxRows: 9,
      files: async () => [{ collection: "posts", id: "f", body: root(p("file")) }] as unknown as ContentEntry[],
    }
    await expect(
      updateEntry({ ...writer, mixed }, "posts", "f", { version: 0, data: { excerpt: root(bad) } }),
    ).rejects.toMatchObject({ status: 422 })
  })
})

describe("a table, an image or a link the editor and the outputs cannot read", () => {
  const cell: MdNode = ["td", {}, "a"]
  const table = (...children: unknown[]) => ["table", {}, ...children]
  test.each([
    [table(["tr", {}, cell]), '"table" holds only "thead" or "tbody" (got ["tr",{},["td",{},"a"]])'],
    [table(["caption", {}, "c"]), '"table" holds only "thead" or "tbody" (got ["caption",{},"c"])'],
    [table(), '"table" must hold a "thead" or "tbody"'],
    [["tr", {}, cell], '"tr" stands only in "thead" or "tbody"'],
    [["img", { src: "/a.png", alt: { toString: 1 } }], 'The "alt" of "img" must be a string (got {"toString":1})'],
    [["img", { alt: "" }], 'The "src" of "img" must be a string (got undefined)'],
    [["p", {}, ["a", { href: ["x"] }, "b"]], 'The "href" of "a" must be a string (got ["x"])'],
  ])("%j is 422", async (node, message) => {
    const [status, answer] = await create("a", { body: root(node) })
    expect([status, answer.message]).toEqual([
      422,
      `posts/a: body.children[0]${node[0] === "p" ? ".children[0]" : ""}: ${message}`,
    ])
  })

  test("a table deeper in is named by its part", async () => {
    const [, answer] = await create("a", { body: root(table(["thead", {}, ["tr", {}]])) })
    expect(answer.message).toBe('posts/a: body.children[0].children[0].children[0]: "tr" must hold a "th" or "td"')
  })
})

describe("a collection of content.config.ts", () => {
  test("a required rich text field without a node is 422", async () => {
    const [posts] = deps.admin.collections
    const schema = { ...posts!.schema, required: ["intro"] }
    const required = { ...deps, admin: { ...deps.admin, collections: [{ ...posts!, schema }] } }
    const save = (data: unknown) => send("POST", "c/posts", { id: "a", data }, required)
    expect(await save({ intro: root() })).toEqual([
      422,
      {
        message: "posts/a: intro: Must hold at least one node",
        issues: [{ message: "Must hold at least one node", path: ["intro"] }],
      },
    ])
    expect((await save({ intro: root(p("x")) }))[0]).toBe(201)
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

describe("what a renderer takes is checked as a document", () => {
  const evil = "<img src=x onerror=alert(1)>"
  const bad = ["callout", { type: "tip", children: evil }]
  const refused = "is not a prop its propsSchema declares"
  const message = async (fields: Record<string, unknown>) => {
    const [status, answer] = await create("a", fields)
    return [status, answer.message]
  }

  test.each([
    ["a list of nodes", [p("x"), bad], "other[1]"],
    ["a document object", { ast: ["root", {}, bad] }, "other.ast.children[0]"],
    ["one node", bad, "other"],
    ["a node in an element", [["p", {}, bad]], "other[0][2]"],
    ["a node in a prop of an element", root(["p", { title: [bad] }, "x"]), "other.children[0].props.title[0]"],
    ["a node in a prop", root(["callout", { type: "tip", title: [bad] }]), "other.children[0].props.title[0]"],
  ])("%s in a field of the data", async (_, other, place) => {
    expect(await message({ data: { other } })).toEqual([422, `block "Callout" at ${place}: "children" ${refused}`])
  })

  test("an excerpt and a body are a document or nothing", async () => {
    for (const excerpt of [{ ast: ["root", [], bad] }, { ast: ["p", {}, bad] }, ["root", [], bad], [bad]])
      expect(await message({ data: { excerpt } })).toEqual([422, expect.stringContaining("posts/a: excerpt: Expected")])
    expect(await message({ body: ["root", [], bad] })).toEqual([
      422,
      expect.stringContaining("posts/a: body: Expected"),
    ])
    for (const excerpt of [5, true, false, { a: 1 }])
      expect(await message({ data: { excerpt } })).toEqual([
        422,
        `posts/a: excerpt: Expected a Markdown AST, ["root", {}, ...children] (got ${JSON.stringify(excerpt)})`,
      ])
    expect(await message({ data: { excerpt: "plain" } })).toEqual([201, undefined])
  })

  test("what no editor adds is refused with its place, in a prop too, and kept where the entry holds it", async () => {
    const html: MdNode = ["html", {}, "<img src=x onerror=x()>"]
    const link: MdNode = p(["a", { href: "javascript:x" }, "a"])
    const card = (...nodes: MdNode[]) => ["callout", { type: "tip", title: root(...nodes) }]
    const raw = "Raw HTML is not taken: <img src=x onerror=x()>"
    expect(await message({ body: root(html) })).toEqual([422, `posts/a: body.children[0]: ${raw}`])
    const inProp = "body.children[0].props.title.children[0]"
    expect(await create("a", { body: root(card(html)) })).toEqual([
      422,
      {
        message: `posts/a: ${inProp}: ${raw}`,
        issues: [{ message: raw, path: ["body", "children", 0, "props", "title", "children", 0] }],
      },
    ])
    expect(await message({ body: root(card(link)) })).toEqual([
      422,
      `posts/a: ${inProp}.children[0]: A link is a path, or a URL of http, https, mailto, tel or sms (got "javascript:x")`,
    ])
    expect(await message({ data: { intro: root(["img", { src: "data:x", alt: "" }]) } })).toEqual([
      422,
      'posts/a: intro.children[0]: An image is a path, or a URL of http or https (got "data:x")',
    ])
    const save = (next: unknown) =>
      refuseDocuments(blocks, {
        entry: "posts/a",
        form: {},
        data: {},
        body: next,
        stored: async () => ({ data: {}, body: root(card(html, link)) }),
      })
    expect(await save(root(p("New"), card(link), html))).toBeUndefined()
    expect((await save(root(p(["a", { href: "javascript:x", onclick: "y()" }, "a"]))))?.message).toContain(
      "A link is a path",
    )
  })

  test("a template stands only in a component", async () => {
    const slot: MdNode = ["template", { slot: "onmouseover" }, "alert(1)"]
    const why = '"template" stands only in a component, whose slot it is'
    expect(await message({ body: root(p(slot)) })).toEqual([422, `posts/a: body.children[0].children[0]: ${why}`])
    expect(await message({ body: root(["callout", { type: "tip" }, ["template", { slot: "side" }, slot]]) })).toEqual([
      422,
      `posts/a: body.children[0].children[0].children[0]: ${why}`,
    ])
  })
})

describe("the cost of a save", () => {
  const save = (data: Record<string, unknown>, body?: unknown, stored: unknown = undefined) =>
    refuseDocuments(blocks, {
      entry: "posts/a",
      form: {},
      data,
      body,
      stored: async () => ({ data: {}, body: stored }),
    })
  const nested = (depth: number, inner: string) => JSON.parse("[".repeat(depth) + inner + "]".repeat(depth))

  test("data holds 50,000 values, 100 deep, each document as one", async () => {
    expect((await save({ deep: nested(101, "1") }))?.message).toBe("posts/a: deep: Must not nest more than 100 deep")
    expect(await save({ deep: nested(99, "1") })).toBeUndefined()
    expect(await save({ list: Array(50_000).fill(1) })).toEqual({
      message: "posts/a: Must not hold more than 50000 values in all",
      issues: [{ message: "Must not hold more than 50000 values in all", path: [] }],
    })
    expect(await save({ list: Array(1000).fill(root(...Array(100).fill("x"))) })).toBeUndefined()
  })

  test("a body of any depth is refused with its place, not with an error", async () => {
    expect((await save({}, nested(50_000, "")))?.message).toBe(
      `posts/a: body: Expected a Markdown AST, ["root", {}, ...children] (got ${"[".repeat(60)}…)`,
    )
    expect((await save({}, root(nested(50_000, ""))))?.message).toContain("posts/a: body.children[0]: Expected text")
  })

  test("the blocks kept and the documents deep in data are found in one pass", async () => {
    const note = (x: number) => ["note", { x, y: 1 }]
    const many = (x: number) => Array.from({ length: 12_000 }, () => note(x))
    const started = performance.now()
    expect(await save({}, root(...many(2)), root(...many(1), ["note", { y: 1, x: 2 }]))).toBeUndefined()
    await save({ deep: nested(900, Array(80_000).fill('["root",{}]').join()) })
    // real clock: the save took about 40 s when it compared each block with every stored one
    expect(performance.now() - started).toBeLessThan(5000)
  })
})

describe("a read", () => {
  const lines: string[] = []
  const previous = useLogger()
  beforeAll(() => setServerLogger(createLogger({ sink: { write: ({ msg }) => void lines.push(String(msg)) } })))
  afterAll(() => setServerLogger(previous))
  const refused = () => lines.filter((line) => line.includes("propsSchema refuses"))

  test("renders nothing for a stored block its propsSchema refuses, in its place, and logs it once per entry version", async () => {
    const check = createEntryCheck(() => db, blocks)
    const store = createEntryStore({
      database: () => db,
      request: async () => ({ tenant: "a", drafts: true, now: new Date() }),
      app: { posts: { type: "data" } },
      check,
    })
    const read = async () => (await store.query(appGrant("posts"), {})) as Array<Record<string, unknown>>
    await create("a", { body: root() })
    const bad: MdNode = ["callout", { type: "note" }, p("secret")]
    await db.run`update cms_entries set body = ${JSON.stringify(root(p("a"), bad, p("b"), ["callout", { type: "tip" }, bad]))}, data = ${JSON.stringify({ intro: root(bad) })}, status = 'published', published_at = ${new Date(0)} where id = 'a'`
    const [entry] = await read()
    expect(entry!.body).toEqual(root(p("a"), ["html", {}], p("b"), ["callout", { type: "tip" }, ["html", {}]]))
    expect(entry!.intro).toEqual(root(["html", {}]))
    await read()
    const [published] = await publishedEntries(db, { tenant: "a", grant: appGrant("posts"), now: new Date(), check })
    expect(published).toMatchObject({ body: entry!.body })
    expect(refused()).toHaveLength(1)
    expect(refused()[0]).toBe(
      'cms: block "Callout" of entry "posts/a" has props its propsSchema refuses: type: Expected "tip" or "warning"',
    )
    await db.run`update cms_entries set version = version + 1 where id = 'a'`
    await read()
    expect(refused()).toHaveLength(2)
  })

  test("asks for the versions of all entries with a refused block at once, and answers without them", async () => {
    lines.length = 0
    let asked = 0
    const check = createEntryCheck(() => {
      asked++
      return db
    }, blocks)
    const body = root(["callout", { type: "note" }])
    const rows = Array.from({ length: 60 }, (_, index) => ({ id: `e${index}`, body }))
    for (const { id } of rows) await create(id, {})
    const checked = await check("a", "posts", rows)
    expect(checked).toEqual(rows.map(({ id }) => ({ id, body: root(["html", {}]) })))
    expect([asked, refused().length]).toEqual([1, 60])
    await db.run`update cms_entries set version = version + 1 where id = 'e1'`
    await check("a", "posts", rows.slice(0, 3))
    expect([asked, refused().length]).toEqual([2, 61])
    expect(refused().at(-1)).toContain('"posts/e1"')

    const failing = createEntryCheck(() => {
      throw new Error("down")
    }, blocks)
    expect(await failing("a", "posts", rows.slice(0, 1))).toEqual([{ id: "e0", body: root(["html", {}]) }])
    expect(refused()).toHaveLength(62)
  })

  const readOf = (check = createEntryCheck(() => db, blocks), blocksFingerprint = "one") =>
    createEntryStore({
      database: () => db,
      request: async () => ({ tenant: "a", drafts: true, now: new Date() }),
      app: { posts: { type: "data" } },
      check,
      blocksFingerprint,
    })
  const put = async (body: unknown, data: unknown = {}) => {
    lines.length = 0
    await create("a", {})
    await db.run`update cms_entries set body = ${body === undefined ? null : JSON.stringify(body)}, data = ${JSON.stringify(data)}, status = 'published', published_at = ${new Date(0)} where id = 'a'`
  }
  /** Empties the cached rows of mixed collections. */
  const dropCachedRows = () => void mountStorage("cache", memoryDriver())
  const first = async () => ((await readOf().query(appGrant("posts"), {})) as Array<Record<string, unknown>>)[0]!

  test("leaves out of a stored block what it may not carry, with a line for each, so no renderer gets it", async () => {
    const evil = "<img src=x onerror=alert(1)>"
    const slots = ["type", "href", "onclick"].map((name): MdNode => ["template", { slot: name }, "javascript:alert(1)"])
    await put(root(["callout", { type: "tip", children: evil, dangerouslySetInnerHTML: { __html: evil } }, ...slots]))
    const { body } = await first()
    expect(body).toEqual(root(["callout", { type: "tip" }]))
    const line = 'cms: block "Callout" of entry "posts/a" holds '
    expect(lines.filter((one) => one.startsWith(line))).toEqual([
      `${line}"children", which its propsSchema does not declare; it is left out`,
      `${line}"dangerouslySetInnerHTML", which its propsSchema does not declare; it is left out`,
      `${line}a slot "type", which cannot be the name of a slot; it is left out`,
      `${line}a slot "href", which cannot be the name of a slot; it is left out`,
      `${line}a slot "onclick", which cannot be the name of a slot; it is left out`,
    ])
    const html = MarkdownTree({
      value: body as MdNode,
      components: {
        callout: (props) =>
          `<aside ${Object.entries(props)
            .map(([name, value]) => `${name}="${value}"`)
            .join(" ")}></aside>`,
      },
    })
    expect(html).toBe('<aside type="tip"></aside>')
  })

  test("a list of nodes, an excerpt and a document deep in the data are read through the check", async () => {
    const bad: MdNode = ["callout", { type: "note" }, "secret"]
    let deep: unknown = root(bad)
    for (let index = 0; index < 500; index++) deep = { deep }
    await put([bad, p("b")], { excerpt: [bad], deep })
    const entry = await first()
    expect([entry.body, entry.excerpt]).toEqual([[["html", {}], p("b")], [["html", {}]]])
    expect(JSON.stringify(entry)).not.toContain("secret")
  })

  test("a malformed node, root or tag is nothing, in its place, with one line", async () => {
    const bad = ["callout", { type: "tip", children: "<b>" }]
    const odd = [[[], {}, bad], ["p", [], bad], ["p", null, bad], ["prose:a", { onclick: "x" }, "x"], null, 1]
    await put(root(p("a"), ...odd, p("b")), { excerpt: { ast: ["root", [], bad] } })
    const entry = await first()
    expect(entry.body).toEqual(root(p("a"), ...odd.map(() => ["html", {}]), p("b")))
    expect(entry).not.toHaveProperty("excerpt")
    expect(lines).toEqual([
      'cms: entry "posts/a" holds a node that is no Markdown element or component; it is left out',
    ])
    await put(["root", [], bad])
    expect((await first()).body).toEqual(root())
  })

  test("a key named body or excerpt deeper in the data is ordinary data, and an excerpt that is no document is left out", async () => {
    const data = { body: { a: 1 }, excerpt: [1, 2], data: { body: true, excerpt: 5 } }
    const merged = async () => {
      const event = createEvent(new Request("http://a.test/"))
      return (await readOf().merge(appGrant("posts"), [], event))[0] as unknown as Record<string, unknown>
    }
    await put(root(p("x")), { data, other: data, excerpt: "E" })
    expect(await first()).toMatchObject({ data, other: data, excerpt: "E", body: root(p("x")) })
    dropCachedRows()
    expect(await merged()).toMatchObject({ data, other: data, excerpt: "E", body: root(p("x")) })
    expect(lines).toEqual([])
    for (const excerpt of [5, true, false, { a: 1 }, [1, 2], ["root", [], "x"]]) {
      await put(root(p("x")), { excerpt, title: "T" })
      const entry = await first()
      expect(entry).toMatchObject({ title: "T", body: root(p("x")) })
      expect(entry).not.toHaveProperty("excerpt")
      expect(lines).toEqual([
        'cms: entry "posts/a" holds a node that is no Markdown element or component; it is left out',
      ])
      dropCachedRows()
      expect(await merged()).not.toHaveProperty("excerpt")
    }
  })

  test("a row past the bounds of a save is read without its lists and objects, at once", async () => {
    let deep: unknown = Array.from({ length: 80_000 }, () => ["root", {}])
    for (let index = 0; index < 900; index++) deep = [deep]
    await put(root(p("x")), { title: "T", intro: root(p("i")), deep })
    const started = performance.now()
    const entry = await first()
    // real clock: the read took about 7 s when it walked the whole row
    expect(performance.now() - started).toBeLessThan(2000)
    expect(entry).toMatchObject({ title: "T", intro: root(p("i")), body: root(p("x")) })
    expect(entry).not.toHaveProperty("deep")
    expect(lines).toEqual([
      'cms: entry "posts/a" holds data nested more than 100 deep or of more than 50000 values; its lists and objects are left out',
    ])
  })

  test("a document is read up to the nodes and prop values a save takes", async () => {
    await put(root(...Array(49_999).fill("x")))
    expect((await first()).body).toHaveLength(50_001)
    expect(lines).toEqual([])
    for (const [body, length] of [
      [root(...Array(50_001).fill("x")), 50_001],
      [root(p("a"), ["p", { x: Array(50_000).fill(1) }], p("b")), 4],
    ] as const) {
      await put(body)
      expect((await first()).body).toHaveLength(length)
      expect(lines).toEqual([
        'cms: entry "posts/a" holds a document of more than 50000 nodes and prop values; what is past them is left out',
      ])
    }
  })

  test("the names an entry has itself are not counted in the bounds of a read", async () => {
    const items = Array<number>(49_999).fill(1)
    await put(root(p("x")), { items })
    expect(await first()).toMatchObject({ items })
    expect(lines).toEqual([])
  })

  test("a name every entry has itself is never read from its data", async () => {
    await put(undefined, { title: "T", id: "b", collection: "x", path: "/x", locale: "x", body: root(p("data")) })
    expect(await first()).toEqual({ id: "a", collection: "posts", locale: "", title: "T" })
    const [merged] = mergeRows(
      "posts",
      [{ id: "a", collection: "posts", body: root(p("file")) } as unknown as ContentEntry],
      [{ id: "a", data: { body: root(p("data")), collection: "x" }, hidden: false }],
    )
    expect(merged).toEqual({ id: "a", collection: "posts", body: root(p("file")) } as never)
  })

  test("the cached rows of a mixed collection are read again by a build whose blocks changed", async () => {
    await put(root(["callout", { type: "tip" }, p("x")]))
    const read = async (fingerprint: string, list: AppBlocks) => {
      const event = createEvent(new Request("http://a.test/"))
      const store = createEntryStore({
        database: () => db,
        request: async () => ({ tenant: "a", drafts: false, now: new Date(), event }),
        app: { posts: { type: "data" } },
        check: createEntryCheck(() => db, list),
        blocksFingerprint: fingerprint,
      })
      return (await store.merge(appGrant("posts"), [], event))[0]
    }
    const loose = await read("one", blocks)
    const strict = {
      ...blocks,
      schemas: {
        callout: { "~standard": { ...callout["~standard"], validate: () => ({ issues: [{ message: "no" }] }) } },
      },
    }
    expect(await read("one", strict)).toEqual(loose)
    expect(await read("two", strict)).toMatchObject({ body: root(["html", {}]) })
  })
})
