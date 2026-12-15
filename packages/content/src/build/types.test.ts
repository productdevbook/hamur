import { expect, test } from "bun:test"
import type { CollectionDefinition } from "../types.ts"
import { contentTypes, schemaFiles, sourceGlobs } from "./types.ts"
import { diagnostic } from "hamur/kit"

const withJson = (schema: Record<string, unknown>, fail = false) => ({
  "~standard": {
    version: 1 as const,
    vendor: "test",
    validate: (value: unknown) => ({ value }),
    jsonSchema: {
      input: () => {
        if (fail) throw new Error("no draft-2020-12")
        return schema
      },
      output: () => schema,
    },
  },
})

const plain = { "~standard": { version: 1 as const, vendor: "test", validate: (value: unknown) => ({ value }) } }

test("contentTypes writes each live collection's definition in HamurLiveCollections", () => {
  const text = contentTypes({ collections: { blog: {} as CollectionDefinition } }, "../../content.config.ts", ["posts"])
  expect(text).toContain(
    [
      "  interface HamurContentCollections {",
      `    blog: CollectionItemOf<(typeof config)["collections"]["blog"]>;`,
      "  }",
      "  interface HamurLiveCollections {",
      `    posts: (typeof config)["collections"]["posts"];`,
      "  }",
      "}",
      "",
    ].join("\n"),
  )
})

test("contentTypes writes one item type per collection from the config's own types", () => {
  const text = contentTypes(
    { collections: { blog: {} as CollectionDefinition, authors: {} as CollectionDefinition } },
    "../../content.config.ts",
  )
  expect(text).toBe(
    [
      `import type { CollectionItemOf } from "@hamur/content";`,
      `import type config from "../../content.config.ts";`,
      "",
      `declare module "@hamur/content" {`,
      "  interface HamurContentCollections {",
      `    blog: CollectionItemOf<(typeof config)["collections"]["blog"]>;`,
      `    authors: CollectionItemOf<(typeof config)["collections"]["authors"]>;`,
      "  }",
      "}",
      "",
    ].join("\n"),
  )
})

test("sourceGlobs are the globs from the root: content/<cwd>/<include>", () => {
  expect(sourceGlobs("blog/**/*.md")).toEqual(["content/blog/**/*.md"])
  expect(sourceGlobs([{ include: "**/*.md", cwd: "docs", prefix: "/docs" }, "authors/*.yml"])).toEqual([
    "content/docs/**/*.md",
    "content/authors/*.yml",
  ])
  expect(sourceGlobs(undefined)).toEqual([])
})

test("schemaFiles writes a collection's JSON Schema as it is, and maps the file to the collection's globs", () => {
  const people = { type: "object", properties: { name: { type: "string" } }, required: ["name"] }
  const warnings: string[] = []
  const { files, map } = schemaFiles(
    {
      collections: {
        people: { type: "data", source: "people/*.json", schema: withJson(people) },
        looped: { type: "data", loader: { name: "x", load: async () => {} }, schema: withJson({ type: "object" }) },
        notes: { type: "page", source: "notes/*.md" },
      },
    },
    ".hamur",
    (message) => warnings.push(message),
  )
  expect(Object.keys(files)).toEqual(["people", "looped"])
  expect(JSON.parse(files.people!)).toEqual(people)
  expect(map).toEqual({ ".hamur/content/schemas/people.schema.json": ["content/people/*.json"] })
  expect(warnings).toEqual([])
})

test("a schema without JSON Schema, or whose conversion throws, gets no file and one warning", () => {
  const warnings: string[] = []
  const { files, map } = schemaFiles(
    {
      collections: {
        blog: { type: "page", source: "blog/*.md", schema: plain },
        odd: { type: "data", source: "odd/*.json", schema: withJson({}, true) },
      },
    },
    ".hamur",
    (message) => warnings.push(message),
  )
  expect(files).toEqual({})
  expect(map).toEqual({})
  expect(warnings).toEqual([
    diagnostic({ code: "HAMUR_W5369", message: "blog: schema has no JSON Schema; no editor schema written" }, {}),
    diagnostic(
      { code: "HAMUR_W5369", message: "odd: schema has no JSON Schema (no draft-2020-12); no editor schema written" },
      {},
    ),
  ])
})
