import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { addBuildLogSink, type LogRecord } from "../../../packages/hamur/src/log/index.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../packages/hamur/src/config/use.ts"))

async function serverFiles(root: string): Promise<string> {
  const dir = join(root, ".output/server")
  const names = (await readdir(dir, { recursive: true })).filter((name) => /\.m?js$/.test(name))
  return (await Promise.all(names.map((name) => readFile(join(dir, name), "utf8")))).join("\n")
}

describe("content-basic", () => {
  let fixture: Fixture
  const logs: string[] = []
  beforeAll(async () => {
    const remove = addBuildLogSink({
      write: (record: LogRecord) => void logs.push(`[${record.bindings.name}] ${record.msg}`),
    })
    try {
      fixture = await buildFixture("content-basic")
    } finally {
      remove()
    }
  })
  afterAll(() => fixture.close())

  test("content/blog/1.hello.md is a blog item at /blog/hello with its frontmatter fields and a body AST", async () => {
    const blog = await fixture.json<Array<Record<string, unknown>>>("/api/content/blog")
    expect(blog.map((entry) => entry.id)).toEqual(["blog/1.hello", "blog/2.world"])
    const hello = blog[0]!
    expect(hello).toMatchObject({
      collection: "blog",
      id: "blog/1.hello",
      stem: "blog/1.hello",
      extension: "md",
      path: "/blog/hello",
      title: "Hello",
      description: "The first post.",
      seo: { title: "Hello", description: "The first post." },
      navigation: true,
      draft: false,
      date: "2026-11-01",
      tags: ["intro"],
    })
    expect(hello.body).toEqual(["root", {}, ["h1", { id: "hello-world" }, "Hello world"], ["p", {}, "The first post."]])
    expect(blog[1]).toMatchObject({ path: "/blog/world", title: "World", tags: [] })
  })

  test("a collection entry's fences get the markdown:highlight hook's result, else the tokenizer's tok- spans", async () => {
    const blog = await fixture.json<Array<{ id: string; body: unknown[] }>>("/api/content/blog")
    const pres = blog[1]!.body.filter((node) => Array.isArray(node) && node[0] === "pre")
    expect(pres).toEqual([
      [
        "pre",
        { language: "ts" },
        [
          "code",
          {},
          [
            "span",
            { class: "line" },
            ["span", { class: "tok-keyword" }, "let"],
            " ",
            ["span", { class: "tok-variable" }, "a"],
            " ",
            ["span", { class: "tok-operator" }, "="],
            " ",
            ["span", { class: "tok-number" }, "1"],
            ["span", { class: "tok-punctuation" }, ";"],
          ],
          "\n",
        ],
      ],
      ["pre", { language: "hooked" }, ["code", {}, ["span", { class: "hooked" }, "x\n"]]],
    ])
  })

  test("drafts are left out of the build, logged once per collection, and never reach the server bundle", async () => {
    expect(logs).toContain("[content] blog: 2 drafts left out")
    const bundle = await serverFiles(fixture.root)
    expect(bundle).toContain("The second post.")
    expect(bundle).not.toContain("2026-12-01")
    expect(bundle).not.toContain("3.soon")
  })

  test("a data collection has id, stem, extension and its fields", async () => {
    expect(await fixture.json("/api/content/authors")).toEqual([
      { collection: "authors", id: "authors/ada", stem: "authors/ada", extension: "yml", name: "Ada" },
    ])
  })

  test("tables/ loads yml, json, json5, toml and csv: an array file gives <stem>/<index> entries, any other file one", async () => {
    const entry = (id: string, extension: string, fields: Record<string, unknown>) => ({
      collection: "tables",
      id,
      stem: id.split("/").slice(0, 2).join("/"),
      extension,
      ...fields,
    })
    expect(await fixture.json("/api/content/tables")).toEqual([
      entry("tables/config", "json", { title: "Config", retries: 3 }),
      entry("tables/flags", "json5", { beta: true, tags: ["a", "b"] }),
      entry("tables/people/0", "yml", { name: "Ada", born: 1815 }),
      entry("tables/people/1", "yml", { name: "Grace", born: 1906 }),
      entry("tables/scores/0", "csv", { name: "Ada", note: "Analyst, first" }),
      entry("tables/scores/1", "csv", { name: "Grace", note: 'said "hello"' }),
      entry("tables/server", "toml", { host: "localhost", limits: { rate: 10 } }),
    ])
  })

  test("a transformer for .txt makes content/notes/a.txt an entry, its transform runs on it, and an afterParse hook adds readingTime", async () => {
    expect(await fixture.json("/api/content/notes")).toEqual([
      {
        collection: "notes",
        id: "notes/a",
        stem: "notes/a",
        extension: "txt",
        title: "First note",
        text: "Some words that make a short note to read.",
        kind: "note",
        readingTime: 1,
      },
    ])
    const blog = await fixture.json<Array<Record<string, unknown>>>("/api/content/blog")
    expect(blog.some((entry) => "kind" in entry)).toBe(false)
  })

  test("readingTime from an afterParse hook is visible in queryCollection results", async () => {
    expect(await fixture.json("/api/query/notes")).toEqual([{ id: "notes/a", readingTime: 1 }])
  })

  test("queryCollection on the server reads every collection, expose: false included, in the collection's order", async () => {
    expect(await fixture.json("/api/query/blog")).toEqual([
      { id: "blog/2.world", title: "World" },
      { id: "blog/1.hello", title: "Hello" },
    ])
    expect(await fixture.json("/api/query/authors")).toEqual({
      count: 1,
      first: { collection: "authors", id: "authors/ada", stem: "authors/ada", extension: "yml", name: "Ada" },
    })
  })

  test("queryCollectionNavigation builds the docs tree from .navigation.yml, frontmatter navigation and the number prefixes; the surroundings follow source order", async () => {
    const tree = [
      {
        title: "Guide",
        path: "/docs/guide",
        stem: "1.guide",
        children: [
          { title: "Install", path: "/docs/guide/install", stem: "1.guide/1.install" },
          { title: "Configuration", path: "/docs/guide/config", stem: "1.guide/2.config" },
        ],
      },
      { title: "API", path: "/docs/api", stem: "2.api" },
    ]
    expect(await fixture.json("/api/query/docs-navigation")).toEqual({ event: tree, universal: tree })
    expect(await fixture.json("/api/query/docs-surroundings")).toEqual({
      event: [
        { id: "1.guide/2.config", path: "/docs/guide/config" },
        { id: "hidden", path: "/docs/hidden" },
      ],
      universal: [null, { id: "1.guide/2.config", path: "/docs/guide/config" }],
    })
  })

  test("queryCollectionSearchSections splits the docs pages at their headings from a handler and from the universal form", async () => {
    const section = (path: string, id: string, title: string, content: string) => ({
      id: `${path}#${id}`,
      title,
      titles: [],
      content,
      level: 1,
    })
    const pages = [
      ["/docs/guide/install", "install", "Install", "Get it."],
      ["/docs/guide/config", "config", "Config", "Set it."],
      ["/docs/api", "api", "API", "Call it."],
      ["/docs/hidden", "hidden", "Hidden", "Hush."],
    ] as const
    expect(await fixture.json("/api/query/docs-sections")).toEqual({
      event: pages.map(([path, id, title, content]) => section(path, id, title, content)),
      universal: pages.map(([path, id, title]) => section(path, id, title, "")),
    })
  })

  const post = (body: unknown) =>
    fixture.fetch("/_hamur/content/query", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(body),
    })

  test("POST /_hamur/content/query answers a query object with the engine's result", async () => {
    const response = await post({
      collection: "blog",
      query: { where: [{ join: "AND", field: "date", operator: ">", value: "2026-11-01" }], select: ["path"] },
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([{ id: "blog/2.world", path: "/blog/world" }])
    expect(await (await post({ collection: "blog", query: { count: true } })).json()).toBe(2)
  })

  test.each<[string, unknown, string]>([
    ["an unknown collection", { collection: "nope", query: {} }, 'unknown collection "nope"'],
    [
      "an unknown field",
      { collection: "blog", query: { where: [{ join: "AND", field: "nope", operator: "=", value: 1 }] } },
      'unknown field "nope" in collection "blog"',
    ],
    [
      "an unknown operator",
      { collection: "blog", query: { where: [{ join: "AND", field: "date", operator: "==", value: 1 }] } },
      'unknown operator "=="',
    ],
    ["a negative limit", { collection: "blog", query: { limit: -1 } }, "limit must be a non-negative integer"],
    ["an expose: false collection", { collection: "authors", query: {} }, 'collection "authors" is not exposed'],
    [
      "a select path through __proto__",
      { collection: "blog", query: { select: ["id.__proto__.toString"] } },
      'a field may not name "__proto__" (got "id.__proto__.toString")',
    ],
  ])("POST /_hamur/content/query answers 400 for %s", async (_, body, message) => {
    const toString = Object.prototype.toString
    const response = await post(body)
    expect(response.status).toBe(400)
    expect(((await response.json()) as { message: string }).message).toBe(message)
    expect({}.toString).toBe(toString)
  })

  const rest = (path: string) => fixture.fetch(path, { headers: { accept: "application/json" } })

  test("GET /api/_content/blog?limit=1 answers one entry in the collection's order; where and order filter and sort", async () => {
    const response = await rest("/api/_content/blog?limit=1")
    expect(response.status).toBe(200)
    const entries = (await response.json()) as Array<Record<string, unknown>>
    expect(entries.map(({ id, title }) => ({ id, title }))).toEqual([{ id: "blog/2.world", title: "World" }])
    const filtered = (await (await rest("/api/_content/blog?where[title]=Hello&order=date:asc")).json()) as Array<{
      id: string
    }>
    expect(filtered.map(({ id }) => id)).toEqual(["blog/1.hello"])
    const ranged = (await (
      await rest(`/api/_content/blog?where[date][${encodeURIComponent(">")}]=2026-11-01&order=date:asc`)
    ).json()) as Array<{ id: string }>
    expect(ranged.map(({ id }) => id)).toEqual(["blog/2.world"])
  })

  test.each<[string, string, number, string]>([
    ["an unknown field", "/api/_content/blog?where[nope]=1", 400, 'unknown field "nope" in collection "blog"'],
    [
      "an unknown operator",
      `/api/_content/blog?where[date][${encodeURIComponent("==")}]=1`,
      400,
      'unknown operator "=="',
    ],
    [
      "a field through __proto__",
      "/api/_content/blog?order=id.__proto__",
      400,
      'a field may not name "__proto__" (got "id.__proto__")',
    ],
    ["an expose: false collection", "/api/_content/authors", 404, 'unknown collection "authors"'],
    ["an unknown collection", "/api/_content/nope", 404, 'unknown collection "nope"'],
  ])("GET /api/_content answers %s with its status and message", async (_, path, status, message) => {
    const response = await rest(path)
    expect(response.status).toBe(status)
    expect(((await response.json()) as { message: string }).message).toBe(message)
  })

  const graphql = async (query: string) =>
    (
      await fixture.fetch("/api/graphql", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ query }),
      })
    ).json() as Promise<{ data?: Record<string, any>; errors?: Array<{ message: string }> }>

  test("the GraphQL query { blog(limit: 1) { title } } answers the title GET /api/_content/blog?limit=1 answers", async () => {
    const [entry] = (await (await rest("/api/_content/blog?limit=1")).json()) as Array<{ title: string }>
    expect(await graphql("{ blog(limit: 1) { title } }")).toEqual({ data: { blog: [{ title: entry!.title }] } })
    expect(entry!.title).toBe("World")
  })

  test("GraphQL filters with where and order, finds an item by path, answers a JSON field as text and has no unexposed collection", async () => {
    const answer = await graphql(
      '{ blog(where: [{ field: "title", value: "Hello" }], order: [{ field: "date", direction: ASC }]) { id tags date } blogItem(path: "/blog/world") { title body } tablesItem(id: "tables/config") { id } }',
    )
    expect(answer.errors).toBeUndefined()
    expect(answer.data!.blog).toEqual([{ id: "blog/1.hello", tags: ["intro"], date: "2026-11-01" }])
    expect(answer.data!.blogItem.title).toBe("World")
    expect(JSON.parse(answer.data!.blogItem.body)[0]).toBe("root")
    expect(answer.data!.tablesItem).toEqual({ id: "tables/config" })
    expect((await graphql("{ authors { id } }")).errors?.[0]?.message).toContain("authors")
  })

  test("a GraphQL query through an unknown field is refused by the same guard as REST", async () => {
    const answer = await graphql('{ blog(where: [{ field: "nope", value: "1" }]) { id } }')
    expect(answer.data ?? null).toBeNull()
    expect(answer.errors?.[0]?.message).toBe('unknown field "nope" in collection "blog"')
  })

  test("/_hamur/openapi.json lists a GET per exposed collection, with the item schema from the collection's JSON Schema", async () => {
    const document = (await (await rest("/_hamur/openapi.json")).json()) as {
      paths: Record<string, Record<string, any>>
      components: { schemas: Record<string, any> }
    }
    const paths = Object.keys(document.paths).filter((path) => path.startsWith("/api/_content/"))
    expect(paths.sort()).toEqual([
      "/api/_content/blog",
      "/api/_content/docs",
      "/api/_content/notes",
      "/api/_content/tables",
    ])
    const blog = document.paths["/api/_content/blog"]!.get
    expect(blog.operationId).toBe("getContentBlog")
    expect(blog.parameters.map((parameter: { name: string }) => parameter.name)).toEqual(["order", "limit", "skip"])
    expect(blog.responses["200"].content["application/json"].schema).toEqual({
      type: "array",
      items: { $ref: "#/components/schemas/ContentBlog" },
    })
    const entry = document.components.schemas.ContentBlog
    expect(entry.required).toEqual(["date", "collection", "id", "stem", "extension", "path"])
    expect(entry.properties.date).toEqual({ type: "string" })
    expect(entry.properties.tags).toEqual({ type: "array", items: { type: "string" } })
    expect(entry.properties.body).toEqual({ type: "array" })
    expect(Object.keys(blog.responses).sort()).toEqual(["200", "400", "404"])
  })
})

test("a file the schema rejects fails the build with the file, the issue's path and its message", async () => {
  const build = buildFixture("content-basic", {
    prepare: (root) => writeFile(join(root, "content/blog/a.md"), "---\ndate: 1\n---\n\nText.\n"),
  })
  await expect(build).rejects.toThrow("content/blog/a.md: date: Expected string")
})

test.each<[string, string]>([
  [
    '["authors"]',
    'content.search.collections[0] "authors" is not exposed to the client (expose: false); the search index is served to the browser',
  ],
  ['["nope"]', 'content.search.collections[0] "nope" is not a collection of content.config.ts'],
])("content.search.collections %s fails the build", async (collections, message) => {
  const build = buildFixture("content-basic", {
    prepare: (root) =>
      writeFile(
        join(root, "hamur.config.ts"),
        `import content from "@hamur/content";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [content({ search: { collections: ${collections} } })] }));\n`,
      ),
  })
  await expect(build).rejects.toThrow(message)
})

test("content.csv sets the delimiter and header of every csv file", async () => {
  const fixture = await buildFixture("content-basic", {
    prepare: async (root) => {
      await writeFile(
        join(root, "hamur.config.ts"),
        `import content from "@hamur/content";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [content({ csv: { delimiter: ";", header: false } })] }));\n`,
      )
      await writeFile(join(root, "content/tables/scores.csv"), "Ada;1\nGrace;2\n")
    },
  })
  try {
    const tables = await fixture.json<Array<Record<string, unknown>>>("/api/content/tables")
    expect(tables.filter((entry) => entry.extension === "csv")).toEqual([
      { collection: "tables", id: "tables/scores/0", stem: "tables/scores", extension: "csv", "0": "Ada", "1": "1" },
      { collection: "tables", id: "tables/scores/1", stem: "tables/scores", extension: "csv", "0": "Grace", "1": "2" },
    ])
  } finally {
    await fixture.close()
  }
})

test.each<[string, string, string, RegExp]>([
  [
    "a csv with an unterminated quote",
    "content/tables/bad.csv",
    'name,note\nAda,"open\n',
    /content\/tables\/bad\.csv:2:5: HAMUR_E5387 The CSV file has an unterminated quoted field/,
  ],
  [
    "a toml file with a missing value",
    "content/tables/bad.toml",
    "a = 1\nb = \n",
    /content\/tables\/bad\.toml:2:1: HAMUR_E5359 .*Missing value/,
  ],
])("%s fails the build with file, line and column", async (_name, path, text, message) => {
  const build = buildFixture("content-basic", { prepare: (root) => writeFile(join(root, path), text) })
  await expect(build).rejects.toThrow(message)
})
