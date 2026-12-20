import { join } from "node:path"
import {
  DiagnosticError,
  addServer,
  addTemplate,
  createResolver,
  importPath,
  runtimeName,
  type HamurContext,
} from "hamur/kit"
import type { StandardJSONSchemaV1 } from "hamur/server"
import { isOpen } from "../runtime/grant.ts"
import type { CollectionDefinition, ContentConfig } from "../types.ts"
import { HAMUR_E5335 } from "../diagnostics/HAMUR_E5335.ts"
import { HAMUR_E5336 } from "../diagnostics/HAMUR_E5336.ts"
import { HAMUR_E5337 } from "../diagnostics/HAMUR_E5337.ts"
import { HAMUR_E5371 } from "../diagnostics/HAMUR_E5371.ts"

const shown = (value: unknown): string => JSON.stringify(value) ?? String(value)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

/** `content.api`, both surfaces off by default; `graphql` needs `server.graphql` on. */
export function resolveApi(
  value: unknown,
  preset: string,
  serverGraphQL: boolean,
): { rest: boolean; graphql: boolean } {
  if (value === undefined) return { rest: false, graphql: false }
  if (!isRecord(value))
    throw new DiagnosticError(HAMUR_E5335, {
      field: "",
      shape: "{ rest?: boolean, graphql?: boolean }",
      shown: shown(value),
    })
  for (const key of Object.keys(value))
    if (key !== "rest" && key !== "graphql") throw new DiagnosticError(HAMUR_E5371, { key: shown(key) })
  for (const key of ["rest", "graphql"])
    if (value[key] !== undefined && typeof value[key] !== "boolean")
      throw new DiagnosticError(HAMUR_E5335, { field: `.${key}`, shape: "a boolean", shown: shown(value[key]) })
  const rest = value.rest === true
  const graphql = value.graphql === true
  if (rest && runtimeName(preset) === "static") throw new DiagnosticError(HAMUR_E5336, {})
  if (graphql && !serverGraphQL) throw new DiagnosticError(HAMUR_E5337, {})
  return { rest, graphql }
}

const STRING = { type: "string" }
const DATA_FIELDS: Record<string, unknown> = { collection: STRING, id: STRING, stem: STRING, extension: STRING }
const PAGE_FIELDS: Record<string, unknown> = {
  ...DATA_FIELDS,
  path: STRING,
  title: STRING,
  description: STRING,
  seo: { type: "object" },
  navigation: { type: ["boolean", "object"] },
  draft: { type: "boolean" },
  navigationDirs: { type: "object" },
  body: { type: "array" },
  excerpt: { type: "array" },
  headings: { type: "array" },
  toc: { type: "array" },
  readingTime: { type: "number" },
}

/** The schema's output as JSON Schema, or undefined when it has none or the conversion throws. */
export function outputSchema(collection: CollectionDefinition): Record<string, unknown> | undefined {
  const converter = (collection.schema as unknown as Partial<StandardJSONSchemaV1> | undefined)?.["~standard"]
    ?.jsonSchema
  if (typeof converter?.output !== "function") return undefined
  try {
    const schema = converter.output({ target: "draft-2020-12" })
    return isRecord(schema) ? schema : undefined
  } catch {
    return undefined
  }
}

const OPEN_KEYS = new Set(["additionalProperties", "unevaluatedProperties"])

/** A `$ref` into the user schema's root, moved under `$defs/<entry>` so it still points at the entry. */
function rerooted(value: unknown, entry: string): unknown {
  if (Array.isArray(value)) return value.map((item) => rerooted(item, entry))
  if (!isRecord(value)) return value
  const result: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value)) {
    const moved =
      key === "$ref" &&
      typeof child === "string" &&
      (child === "#" || (child.startsWith("#/") && !child.startsWith("#/$defs/")))
        ? `#/$defs/${entry}${child.slice(1)}`
        : rerooted(child, entry)
    Object.defineProperty(result, key, { value: moved, enumerable: true, writable: true, configurable: true })
  }
  return result
}

/**
 * The array of entries one REST answer holds. The entry is its own `$defs` member, so OpenAPI makes it a
 * component and a recursive schema's `#` still means the entry: the collection schema's output with the built fields
 * merged into its `properties` and `required`, and without `additionalProperties` at its root, which a strict schema
 * sets to `false` and every entry, holding the built fields, would then fail.
 */
export function restSchema(name: string, collection: CollectionDefinition): Record<string, unknown> {
  const page = collection.type === "page"
  const builtRequired = page
    ? ["collection", "id", "stem", "extension", "path"]
    : ["collection", "id", "stem", "extension"]
  const builtProperties = page ? PAGE_FIELDS : DATA_FIELDS
  const own = outputSchema(collection)
  const { $schema: _, $defs, ...rest } = own ?? {}
  const defs = isRecord($defs) ? $defs : {}
  let entry = `Content${name[0]!.toUpperCase()}${name.slice(1)}`
  while (Object.hasOwn(defs, entry)) entry = `${entry}_`
  const open = Object.fromEntries(Object.entries(rest).filter(([key]) => !OPEN_KEYS.has(key)))
  let schema: Record<string, unknown>
  if (!own) schema = { type: "object", required: builtRequired, properties: builtProperties }
  else if (isRecord(open.properties) || open.type === "object") {
    const required = [
      ...(Array.isArray(open.required) ? open.required.filter((key) => !builtRequired.includes(key)) : []),
      ...builtRequired,
    ]
    schema = {
      ...open,
      type: "object",
      properties: { ...(isRecord(open.properties) ? open.properties : {}), ...builtProperties },
      required,
    }
  } else schema = { allOf: [{ type: "object", required: builtRequired, properties: builtProperties }, open] }
  return { type: "array", items: { $ref: `#/$defs/${entry}` }, $defs: rerooted({ ...defs, [entry]: schema }, entry) }
}

const exportOf = (name: string): string => `contentRest${name[0]!.toUpperCase()}${name.slice(1)}`

/** The collections REST serves: every exposed one (live collections are not in `collections`). */
export const restCollections = (config: ContentConfig): string[] =>
  Object.entries(config.collections)
    .filter(([, { expose = true }]) => expose)
    .map(([name]) => name)

/** `.hamur/content/server/rest.ts`: one `GET /api/_content/<name>` per exposed collection, and `/api/_content/:collection` answering 404 for any other name. */
export function restModule(config: ContentConfig, runtime: string): string {
  const q = JSON.stringify
  const handlers = restCollections(config).map((name) =>
    [
      `export const ${exportOf(name)} = defineHandler({`,
      `  route: ${q(`/api/_content/${name}`)},`,
      `  method: "GET",`,
      "  input: restInput,",
      `  output: restOutput(${q(restSchema(name, config.collections[name]!))}),`,
      `  meta: { summary: ${q(`Query the ${name} collection`)}, description: ${isOpen(config.collections[name]!) ? "REST_DESCRIPTION" : "CLOSED_DESCRIPTION"}, tags: ["content"], operationId: ${q(`getContent${exportOf(name).slice("contentRest".length)}`)}, responses: restResponses },`,
      `  handler: (input, { event }) => answerRest(store, ${q(name)}, input, event),`,
      "});",
      "",
    ].join("\n"),
  )
  return [
    `import store from "#hamur/content/store";`,
    `import { defineHandler } from "hamur/server";`,
    `import { ${[
      "answerRest",
      ...(restCollections(config).every((name) => isOpen(config.collections[name]!)) ? [] : ["CLOSED_DESCRIPTION"]),
      "missingCollection",
      "REST_DESCRIPTION",
      "restInput",
      "restOutput",
      "restResponses",
    ].join(", ")} } from ${q(runtime)};`,
    "",
    ...handlers,
    "export const contentRest = defineHandler({",
    `  route: "/api/_content/:collection",`,
    `  method: "GET",`,
    "  meta: { hidden: true },",
    "  handler: (input) => missingCollection(input),",
    "});",
    "",
  ].join("\n")
}

/** The generated door: the package door's handlers by relative path (by absolute path from another Windows drive), then the REST handlers. */
export function restDoor(config: ContentConfig, serverDir: string, doorDir: string, dev: boolean): string {
  const from = (file: string) => JSON.stringify(importPath(join(doorDir, "door.ts"), join(serverDir, file)))
  return [
    `import { defineServer } from "hamur/server";`,
    `import { installStore } from ${from("install.ts")};`,
    "",
    `export { contentQuery } from ${from("endpoint.ts")};`,
    ...(dev ? [`export { contentRefresh } from ${from("refresh.ts")};`] : []),
    `export { ${[...restCollections(config).map(exportOf), "contentRest"].join(", ")} } from "./rest.ts";`,
    "",
    "export default defineServer({ plugins: [installStore] });",
    "",
  ].join("\n")
}

const FOLDER = "content/server"

/** With `content.api.rest`, the module's door is generated, so each collection's route is a literal. */
export function setupRest(config: ContentConfig, hamur: HamurContext): void {
  const resolver = createResolver(import.meta.url)
  const serverDir = resolver.resolve("../server")
  const doorDir = join(hamur.options.buildDir, FOLDER)
  addTemplate({
    filename: `${FOLDER}/rest.ts`,
    write: true,
    getContents: (_hamur, module) => restModule(config, module.importPath(resolver.resolve("../server/rest.ts"))),
  })
  addTemplate({
    filename: `${FOLDER}/door.ts`,
    write: true,
    getContents: () => restDoor(config, serverDir, doorDir, hamur.options.dev),
  })
  addServer(join(doorDir, "door.ts"))
}
