import { join } from "node:path"
import { DiagnosticError, addServerGraphQL, addTemplate, createResolver, type HamurContext } from "hamur/kit"
import type { ContentConfig } from "../types.ts"
import { outputSchema, restCollections } from "./api.ts"

const NAME = /^[_A-Za-z][_0-9A-Za-z]*$/
const SCALARS: Record<string, string> = { string: "String", integer: "Int", number: "Float", boolean: "Boolean" }
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
const pascal = (name: string): string => `${name[0]!.toUpperCase()}${name.slice(1)}`
const q = JSON.stringify

interface GraphQLObject {
  fields: string[]
  /** Fields with no GraphQL type of their own, answered as JSON text. */
  json: string[]
}

type Objects = Map<string, GraphQLObject>

const JSON_TEXT = { type: "String", json: true } as const

/** A JSON Schema as a GraphQL output type: a scalar, a list, a generated object type named `name`, or JSON text (`String`) for anything else. */
function typeOf(schema: unknown, name: string, objects: Objects): { type: string; json: boolean } {
  if (!isRecord(schema)) return JSON_TEXT
  let type = schema.type
  if (Array.isArray(type)) {
    const rest = type.filter((entry) => entry !== "null")
    if (rest.length !== 1) return JSON_TEXT
    type = rest[0]
  }
  if (typeof type !== "string") return JSON_TEXT
  if (Object.hasOwn(SCALARS, type)) return { type: SCALARS[type]!, json: false }
  if (type === "array") {
    const item = typeOf(schema.items, name, objects)
    return item.json ? JSON_TEXT : { type: `[${item.type}]`, json: false }
  }
  if (
    type === "object" &&
    isRecord(schema.properties) &&
    Object.keys(schema.properties).some((key) => NAME.test(key) && !key.startsWith("__"))
  ) {
    addObject(name, {}, schema.properties, objects)
    return { type: name, json: false }
  }
  return JSON_TEXT
}

function addObject(
  name: string,
  built: Record<string, string>,
  properties: Record<string, unknown>,
  objects: Objects,
): void {
  if (objects.has(name))
    throw new DiagnosticError(
      "HAMUR_E5339",
      `content.api.graphql: two generated types are named "${name}"; rename a collection or a field`,
    )
  const object: GraphQLObject = { fields: [], json: [] }
  objects.set(name, object)
  for (const [field, type] of Object.entries(built)) {
    object.fields.push(`  ${field}: ${type}`)
    if (type === "String" && JSON_BUILT.has(field)) object.json.push(field)
  }
  for (const [field, schema] of Object.entries(properties)) {
    if (Object.hasOwn(built, field) || !NAME.test(field) || field.startsWith("__")) continue
    const mapped = typeOf(schema, `${name}${pascal(field)}`, objects)
    object.fields.push(`  ${field}: ${mapped.type}`)
    if (mapped.json) object.json.push(field)
  }
}

const DATA_FIELDS: Record<string, string> = {
  collection: "String!",
  id: "String!",
  stem: "String!",
  extension: "String!",
}
const PAGE_FIELDS: Record<string, string> = {
  ...DATA_FIELDS,
  path: "String!",
  title: "String",
  description: "String",
  draft: "Boolean",
  readingTime: "Float",
  seo: "String",
  navigation: "String",
  navigationDirs: "String",
  body: "String",
  excerpt: "String",
  headings: "String",
  toc: "String",
}
const JSON_BUILT = new Set(["seo", "navigation", "navigationDirs", "body", "excerpt", "headings", "toc"])

export interface ContentGraphQL {
  schema: string
  resolvers: string
}

/** `content.graphql` and its resolvers module over the exposed collections; `runtime` is `src/server/graphql.ts`. */
export function contentGraphQL(config: ContentConfig, runtime: string): ContentGraphQL | undefined {
  const names = restCollections(config)
  if (names.length === 0) return undefined
  const objects: Objects = new Map()
  const roots: string[] = []
  const query: string[] = []
  const taken = new Map<string, string>()
  for (const name of names) {
    const collection = config.collections[name]!
    const type = pascal(name)
    const own = outputSchema(collection)
    addObject(
      type,
      collection.type === "page" ? PAGE_FIELDS : DATA_FIELDS,
      isRecord(own?.properties) ? own.properties : {},
      objects,
    )
    const key = collection.type === "page" ? "path" : "id"
    for (const field of [name, `${name}Item`]) {
      const other = taken.get(field)
      if (other !== undefined)
        throw new DiagnosticError(
          "HAMUR_E5340",
          `content.api.graphql: Query.${field} of collection "${name}" is also Query.${field} of collection "${other}"; rename one`,
        )
      taken.set(field, name)
    }
    roots.push(
      `  ${name}(where: [ContentWhere!], order: [ContentOrder!], limit: Int, skip: Int): [${type}!]!`,
      `  ${name}Item(${key}: String!): ${type}`,
    )
    query.push(
      `    ${name}: (_parent: unknown, args: ListArgs, { event }: Context) => contentList(store, ${q(name)}, args, event),`,
      `    ${name}Item: (_parent: unknown, args: { ${key}: string }, { event }: Context) => contentItem(store, ${q(name)}, ${q(key)}, args.${key}, event),`,
    )
  }
  for (const shared of ["ContentWhere", "ContentOrder", "ContentDirection", "Query"]) {
    if (objects.has(shared))
      throw new DiagnosticError(
        "HAMUR_E5341",
        `content.api.graphql: the generated type "${shared}" has the name of a collection's type; rename the collection`,
      )
  }
  const schema = [
    ...[...objects].map(([name, { fields }]) => [`type ${name} {`, ...fields, "}", ""].join("\n")),
    "type Query {",
    ...roots,
    "}",
    "",
    "input ContentWhere {",
    "  field: String!",
    '  operator: String! = "="',
    "  value: String",
    "}",
    "",
    "input ContentOrder {",
    "  field: String!",
    "  direction: ContentDirection = ASC",
    "}",
    "",
    "enum ContentDirection {",
    "  ASC",
    "  DESC",
    "}",
    "",
  ].join("\n")
  const jsonTypes = [...objects]
    .filter(([, { json }]) => json.length)
    .map(([name, { json }]) => `  ${name}: { ${json.map((field) => `${field}: jsonField(${q(field)})`).join(", ")} },`)
  const resolvers = [
    `import store from "#hamur/content/store";`,
    `import type { HamurEvent } from "hamur/server";`,
    `import { contentItem, contentList, jsonField, type ListArgs } from ${q(runtime)};`,
    "",
    "type Context = { event: HamurEvent };",
    "",
    "export default {",
    "  Query: {",
    ...query,
    "  },",
    ...jsonTypes,
    "};",
    "",
  ].join("\n")
  return { schema, resolvers }
}

/** With `content.api.graphql`, `.hamur/content/content.graphql` and its resolvers join the app's schema through `addServerGraphQL`. */
export function setupGraphQL(config: ContentConfig, hamur: HamurContext): void {
  const runtime = createResolver(import.meta.url).resolve("../server/graphql.ts")
  const generated = contentGraphQL(config, runtime)
  if (!generated) return
  addTemplate({ filename: "content/content.graphql", write: true, getContents: () => generated.schema })
  addTemplate({
    filename: "content/graphql/resolvers.ts",
    write: true,
    getContents: (_hamur, module) => contentGraphQL(config, module.importPath(runtime))!.resolvers,
  })
  addServerGraphQL({
    schema: join(hamur.options.buildDir, "content/content.graphql"),
    resolvers: join(hamur.options.buildDir, "content/graphql/resolvers.ts"),
  })
}
