import { expect, test } from "bun:test"
import { resolve } from "node:path"
import type { CollectionDefinition } from "../types.ts"
import { loadStaticPreset } from "../../../../tests/utils/static-preset.ts"
import { resolveApi, restDoor, restModule, restSchema } from "./api.ts"

test("content.api is off by default; rest and graphql are booleans", () => {
  expect(resolveApi(undefined, "bun", false)).toEqual({ rest: false, graphql: false })
  expect(resolveApi({}, "bun", false)).toEqual({ rest: false, graphql: false })
  expect(resolveApi({ rest: true, graphql: false }, "node", false)).toEqual({ rest: true, graphql: false })
  expect(resolveApi({ graphql: true }, "node", true)).toEqual({ rest: false, graphql: true })
})

test.each<[string, unknown, string, string]>([
  ["a non-object", true, "bun", "content.api must be { rest?: boolean, graphql?: boolean } (got true)"],
  ["an unknown key", { openapi: true }, "bun", 'content.api has no key "openapi"; it takes rest and graphql'],
  ["a non-boolean rest", { rest: "yes" }, "bun", 'content.api.rest must be a boolean (got "yes")'],
  [
    "rest on the static preset",
    { rest: true },
    "static",
    "content.api.rest needs a server; a static preset serves no route",
  ],
  ["graphql with server.graphql off", { graphql: true }, "bun", "content.api.graphql needs server.graphql on"],
])("%s fails the build", (_, value, preset, message) => {
  expect(() => resolveApi(value, preset, false)).toThrow(message)
})

test("rest fails on every static preset, one of your own included, and not on a server one", async () => {
  const own = await loadStaticPreset("own-static-host")
  for (const preset of ["cloudflare-pages-static", "zeabur-static", "github-pages", own])
    expect(() => resolveApi({ rest: true }, preset, false)).toThrow(
      "content.api.rest needs a server; a static preset serves no route",
    )
  expect(resolveApi({ rest: true }, "cloudflare-pages", false)).toEqual({ rest: true, graphql: false })
})

const JSON_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  properties: { date: { $ref: "#/$defs/day" } },
  $defs: { day: { type: "string" } },
}

const withJsonSchema = (output: () => Record<string, unknown>) =>
  ({
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value: unknown) => ({ value }),
      jsonSchema: { input: () => ({ type: "object" }), output },
    },
  }) as unknown as CollectionDefinition["schema"]

const BUILT_DATA = {
  collection: { type: "string" },
  id: { type: "string" },
  stem: { type: "string" },
  extension: { type: "string" },
}

test("the entry is its own $defs member: the schema's properties and required with the built fields merged in, the user's $defs beside it", () => {
  const schema = restSchema("blog", {
    type: "page",
    source: "blog/*.md",
    schema: withJsonSchema(() => ({ ...JSON_SCHEMA, required: ["date", "id"] })),
  })
  expect(schema.type).toBe("array")
  expect(schema.items).toEqual({ $ref: "#/$defs/ContentBlog" })
  const defs = schema.$defs as Record<string, Record<string, unknown>>
  expect(defs.day).toEqual({ type: "string" })
  expect(defs.ContentBlog!.required).toEqual(["date", "collection", "id", "stem", "extension", "path"])
  expect(Object.keys(defs.ContentBlog!.properties as object)).toEqual(expect.arrayContaining(["date", "body", "path"]))
  expect((defs.ContentBlog!.properties as Record<string, unknown>).date).toEqual({ $ref: "#/$defs/day" })
})

test("a strict schema (additionalProperties: false at its root) loses that key, so an entry with its built fields stays valid", () => {
  const strict = {
    type: "object",
    properties: { name: { type: "string" } },
    required: ["name"],
    additionalProperties: false,
    unevaluatedProperties: false,
  }
  const entry = (
    restSchema("authors", { type: "data", source: "a/*", schema: withJsonSchema(() => strict) }).$defs as Record<
      string,
      unknown
    >
  ).ContentAuthors
  expect(entry).toEqual({
    type: "object",
    properties: { name: { type: "string" }, ...BUILT_DATA },
    required: ["name", "collection", "id", "stem", "extension"],
  })
})

test("a self-referencing schema's # and #/... refs point at the entry, not at the array around it", () => {
  const tree = {
    type: "object",
    properties: {
      name: { type: "string" },
      children: { type: "array", items: { $ref: "#" } },
      first: { $ref: "#/properties/name" },
    },
  }
  const schema = restSchema("nodes", { type: "data", source: "n/*", schema: withJsonSchema(() => tree) })
  const entry = (schema.$defs as Record<string, Record<string, any>>).ContentNodes!
  expect(entry.properties.children).toEqual({ type: "array", items: { $ref: "#/$defs/ContentNodes" } })
  expect(entry.properties.first).toEqual({ $ref: "#/$defs/ContentNodes/properties/name" })
})

test("a collection without a JSON Schema, or one whose conversion throws, gets the built fields only; a user $defs name is not overwritten", () => {
  const data = restSchema("tables", { type: "data", source: "a/*.yml" })
  expect(data).toEqual({
    type: "array",
    items: { $ref: "#/$defs/ContentTables" },
    $defs: {
      ContentTables: { type: "object", required: ["collection", "id", "stem", "extension"], properties: BUILT_DATA },
    },
  })
  const throwing = restSchema("tables", {
    type: "data",
    source: "a/*.yml",
    schema: withJsonSchema(() => {
      throw new Error("no")
    }),
  })
  expect(throwing).toEqual(data)
  const taken = restSchema("tables", {
    type: "data",
    source: "a/*",
    schema: withJsonSchema(() => ({ type: "object", $defs: { ContentTables: { type: "string" } } })),
  })
  expect(taken.items).toEqual({ $ref: "#/$defs/ContentTables_" })
})

const CONFIG = {
  collections: {
    blog: { type: "page" as const, source: "blog/*.md" },
    authors: { type: "data" as const, source: "a/*.yml", expose: false },
  },
}

test("the generated handlers: one literal route per exposed collection and the 404 route; an expose: false collection has none", () => {
  const source = restModule(CONFIG, "/pkg/src/server/rest.ts")
  expect(source).toContain(
    'import { answerRest, missingCollection, REST_DESCRIPTION, restInput, restOutput, restResponses } from "/pkg/src/server/rest.ts";',
  )
  expect(source).toContain(
    'export const contentRestBlog = defineHandler({\n  route: "/api/_content/blog",\n  method: "GET",',
  )
  expect(source).toContain('operationId: "getContentBlog"')
  expect(source).toContain('handler: (input, { event }) => answerRest(store, "blog", input, event),')
  expect(source).toContain('export const contentRest = defineHandler({\n  route: "/api/_content/:collection",')
  expect(source).not.toContain("authors")
})

test("the generated door re-exports the package's handlers by relative path, the refresh route only in dev", () => {
  const door = restDoor(CONFIG, resolve("/pkg/src/server"), resolve("/app/.hamur/content/server"), false)
  expect(door).toBe(
    [
      'import { defineServer } from "hamur/server";',
      'import { installStore } from "../../../../pkg/src/server/install.ts";',
      "",
      'export { contentQuery } from "../../../../pkg/src/server/endpoint.ts";',
      'export { contentRestBlog, contentRest } from "./rest.ts";',
      "",
      "export default defineServer({ plugins: [installStore] });",
      "",
    ].join("\n"),
  )
  expect(restDoor(CONFIG, resolve("/pkg/src/server"), resolve("/app/.hamur/content/server"), true)).toContain(
    'export { contentRefresh } from "../../../../pkg/src/server/refresh.ts";',
  )
})

test("the generated door re-exports a package on another Windows drive by its absolute path", () => {
  const door = restDoor(
    CONFIG,
    "D:\\a\\hamur\\hamur\\packages\\content\\src\\server",
    "C:\\Temp\\hamur-app-x\\app\\.hamur\\content\\server",
    false,
  )
  expect(door).toContain('import { installStore } from "D:/a/hamur/hamur/packages/content/src/server/install.ts";')
  expect(door).toContain('export { contentQuery } from "D:/a/hamur/hamur/packages/content/src/server/endpoint.ts";')
})

test("the description of a closed collection's route says that it answers no entries to a caller who may not read it", () => {
  const source = restModule(
    { collections: { ...CONFIG.collections, guides: { type: "page", source: "g/*.md", read: "signedIn" } } },
    "/pkg/src/server/rest.ts",
  )
  expect(source).toContain("import { answerRest, CLOSED_DESCRIPTION, missingCollection, REST_DESCRIPTION, ")
  expect(source.match(/description: CLOSED_DESCRIPTION/g)).toHaveLength(1)
  expect(source).toContain('summary: "Query the guides collection", description: CLOSED_DESCRIPTION')
  expect(source).toContain('summary: "Query the blog collection", description: REST_DESCRIPTION')
})
