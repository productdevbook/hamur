import { expect, test } from "bun:test"
import type { CollectionDefinition } from "../types.ts"
import { contentGraphQL } from "./graphql.ts"

const withOutput = (output: Record<string, unknown>) =>
  ({
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value: unknown) => ({ value }),
      jsonSchema: { input: () => output, output: () => output },
    },
  }) as unknown as CollectionDefinition["schema"]

const POST = {
  type: "object",
  properties: {
    date: { type: "string" },
    views: { type: ["integer", "null"] },
    tags: { type: "array", items: { type: "string" } },
    author: {
      type: "object",
      properties: { name: { type: "string" }, links: { type: "object", additionalProperties: { type: "string" } } },
    },
    meta: { anyOf: [{ type: "string" }, { type: "number" }] },
    "bad-name": { type: "string" },
    title: { type: "number" },
  },
}

const CONFIG = {
  collections: {
    blog: { type: "page" as const, source: "blog/*.md", schema: withOutput(POST) },
    tables: { type: "data" as const, source: "t/*" },
    authors: { type: "data" as const, source: "a/*.yml", expose: false },
  },
}

test("one type per exposed collection: JSON Schema scalars map to GraphQL scalars, objects to generated types, anything else to JSON text", () => {
  const { schema } = contentGraphQL(CONFIG, "/pkg/graphql.ts")!
  expect(schema).toContain(
    [
      "type Blog {",
      "  collection: String!",
      "  id: String!",
      "  stem: String!",
      "  extension: String!",
      "  path: String!",
      "  title: String",
    ].join("\n"),
  )
  expect(schema).toContain(
    ["  date: String", "  views: Int", "  tags: [String]", "  author: BlogAuthor", "  meta: String", "}"].join("\n"),
  )
  expect(schema).toContain(["type BlogAuthor {", "  name: String", "  links: String", "}"].join("\n"))
  expect(schema).not.toContain("bad-name")
  expect(schema).not.toContain("title: Float")
  expect(schema).not.toContain("Authors")
  expect(schema).toContain(
    "  blog(where: [ContentWhere!], order: [ContentOrder!], limit: Int, skip: Int): [Blog!]!\n  blogItem(path: String!): Blog\n",
  )
  expect(schema).toContain(
    "  tables(where: [ContentWhere!], order: [ContentOrder!], limit: Int, skip: Int): [Tables!]!\n  tablesItem(id: String!): Tables\n",
  )
})

test("the resolvers run the shared queries and answer the JSON fields as text", () => {
  const { resolvers } = contentGraphQL(CONFIG, "/pkg/graphql.ts")!
  expect(resolvers).toContain('import { contentItem, contentList, jsonField, type ListArgs } from "/pkg/graphql.ts";')
  expect(resolvers).toContain(
    '    blog: (_parent: unknown, args: ListArgs, { event }: Context) => contentList(store, "blog", args, event),',
  )
  expect(resolvers).toContain(
    '    tablesItem: (_parent: unknown, args: { id: string }, { event }: Context) => contentItem(store, "tables", "id", args.id, event),',
  )
  expect(resolvers).toContain(
    '  Blog: { seo: jsonField("seo"), navigation: jsonField("navigation"), navigationDirs: jsonField("navigationDirs"), body: jsonField("body"), excerpt: jsonField("excerpt"), headings: jsonField("headings"), toc: jsonField("toc"), meta: jsonField("meta") },',
  )
  expect(resolvers).toContain('  BlogAuthor: { links: jsonField("links") },')
})

test("no exposed collection adds no schema; a clash of generated names fails the build", () => {
  expect(
    contentGraphQL({ collections: { authors: { type: "data", source: "a/*", expose: false } } }, "/x.ts"),
  ).toBeUndefined()
  expect(() =>
    contentGraphQL(
      { collections: { blog: { type: "data", source: "a/*" }, blogItem: { type: "data", source: "b/*" } } },
      "/x.ts",
    ),
  ).toThrow(
    'content.api.graphql: Query.blogItem of collection "blogItem" is also Query.blogItem of collection "blog"; rename one',
  )
  expect(() =>
    contentGraphQL(
      {
        collections: {
          blog: {
            type: "data",
            source: "a/*",
            schema: withOutput({
              type: "object",
              properties: { author: { type: "object", properties: { a: { type: "string" } } } },
            }),
          },
          blogAuthor: { type: "data", source: "b/*" },
        },
      },
      "/x.ts",
    ),
  ).toThrow('content.api.graphql: two generated types are named "BlogAuthor"; rename a collection or a field')
  expect(() => contentGraphQL({ collections: { contentWhere: { type: "data", source: "a/*" } } }, "/x.ts")).toThrow(
    'content.api.graphql: the generated type "ContentWhere" has the name of a collection\'s type; rename the collection',
  )
})
