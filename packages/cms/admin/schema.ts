/** A JSON Schema as the admin reads it. */
export type JsonSchema = Record<string, unknown>

/** What a form renders for one schema. */
export type Field =
  | { kind: "text" }
  | { kind: "textarea" }
  | { kind: "markdown" }
  | { kind: "number"; integer: boolean }
  | { kind: "boolean" }
  | { kind: "date"; time: boolean }
  | { kind: "select"; options: unknown[] }
  | { kind: "multiselect"; options: unknown[] }
  | { kind: "media" }
  | { kind: "reference"; collection: string }
  | { kind: "repeater"; item: JsonSchema }
  | { kind: "group"; properties: Array<[string, JsonSchema]>; required: string[] }
  | { kind: "code" }

/** The longest `maxLength` a one-line input takes; a longer string is a textarea. */
export const TEXT_MAX = 200

/** Keywords the form cannot render: a field that holds one is shown as JSON, edited in code. */
const UNRENDERED = ["$ref", "oneOf", "anyOf", "allOf", "not", "if", "then", "else", "patternProperties", "prefixItems"]

const isSchema = (value: unknown): value is JsonSchema =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The one extension keyword: a string, or `{ reference }`. */
const extension = (schema: JsonSchema): unknown => schema["x-hamur-cms"]

/** The field a schema renders as. */
export function fieldOf(schema: JsonSchema): Field {
  if (UNRENDERED.some((key) => key in schema)) return { kind: "code" }
  const cms = extension(schema)
  if (Array.isArray(schema.enum)) return { kind: "select", options: schema.enum }
  switch (schema.type) {
    case "string": {
      if (cms === "textarea") return { kind: "textarea" }
      if (cms === "media") return { kind: "media" }
      if (isSchema(cms) && typeof cms.reference === "string") return { kind: "reference", collection: cms.reference }
      if (cms !== undefined) return { kind: "code" }
      if (schema.format === "date-time" || schema.format === "date")
        return { kind: "date", time: schema.format === "date-time" }
      const max = schema.maxLength
      return typeof max === "number" && max > TEXT_MAX ? { kind: "textarea" } : { kind: "text" }
    }
    case "number":
    case "integer":
      return { kind: "number", integer: schema.type === "integer" }
    case "boolean":
      return { kind: "boolean" }
    case "object":
      if (cms === "markdown") return { kind: "markdown" }
      if (cms !== undefined || !isSchema(schema.properties)) return { kind: "code" }
      return {
        kind: "group",
        properties: Object.entries(schema.properties).filter((entry): entry is [string, JsonSchema] =>
          isSchema(entry[1]),
        ),
        required: Array.isArray(schema.required) ? schema.required.filter((key) => typeof key === "string") : [],
      }
    case "array": {
      const item = schema.items
      if (!isSchema(item) || cms !== undefined) return { kind: "code" }
      if (Array.isArray(item.enum)) return { kind: "multiselect", options: item.enum }
      if (item.type === "object" && fieldOf(item).kind === "group") return { kind: "repeater", item }
      return { kind: "code" }
    }
    default:
      return { kind: "code" }
  }
}

/** The value a new field of `schema` starts with: its `default`, else an empty one of its kind. */
export function emptyOf(schema: JsonSchema): unknown {
  if ("default" in schema) return structuredClone(schema.default)
  const field = fieldOf(schema)
  if (field.kind === "boolean") return false
  if (field.kind === "multiselect" || field.kind === "repeater") return []
  if (field.kind === "group")
    return Object.fromEntries(
      field.properties.filter(([key]) => field.required.includes(key)).map(([key, child]) => [key, emptyOf(child)]),
    )
  return undefined
}
