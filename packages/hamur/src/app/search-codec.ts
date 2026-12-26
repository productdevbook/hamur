import type { StandardJSONSchemaV1, StandardSchemaV1 } from "../server/standard-schema.ts"
import { toRecord } from "../shared/entries.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3064 } from "../shared/diagnostics/client/HAMUR_E3064.ts"

/** How the search of a URL becomes a value and back; `app/search.ts` default-exports one made by `defineSearchCodec`. */
export interface SearchCodec {
  parse(search: string): Record<string, unknown>
  stringify(value: Record<string, unknown>): string
}

export function defineSearchCodec(codec: SearchCodec): SearchCodec {
  if (typeof codec?.parse !== "function" || typeof codec?.stringify !== "function") {
    throw new DiagnosticError(HAMUR_E3064, {})
  }
  return codec
}

let custom: SearchCodec | undefined

/** Called by `#hamur/search-codec` with the app's `app/search.ts`. */
export function setSearchCodec(codec: SearchCodec | undefined): void {
  custom = codec
}

/** The codec of `app/search.ts`; `undefined` while the default one is in use. */
export function customSearchCodec(): SearchCodec | undefined {
  return custom
}

const NON_STRING = new Set(["object", "array", "number", "integer", "boolean"])

function typesOf(node: unknown, into: string[]): void {
  if (typeof node !== "object" || node === null) return
  const { type, anyOf, oneOf } = node as { type?: unknown; anyOf?: unknown; oneOf?: unknown }
  if (typeof type === "string") into.push(type)
  else if (Array.isArray(type)) for (const item of type) if (typeof item === "string") into.push(item)
  for (const list of [anyOf, oneOf]) if (Array.isArray(list)) for (const item of list) typesOf(item, into)
}

interface KeyType {
  types: readonly string[]
  /** `items.type` of an array key; empty when it says nothing. */
  items: readonly string[]
}

const typed = new WeakMap<object, ReadonlyMap<string, KeyType>>()

/** The top-level keys of a schema's input JSON Schema whose type is not a string, with their types. */
function jsonTypes(schema: StandardSchemaV1): ReadonlyMap<string, KeyType> {
  const cached = typed.get(schema)
  if (cached) return cached
  const found = new Map<string, KeyType>()
  const converter = (schema as unknown as Partial<StandardJSONSchemaV1>)["~standard"]?.jsonSchema
  if (typeof converter?.input === "function") {
    try {
      const properties = (converter.input({ target: "draft-2020-12" }) as { properties?: unknown } | null)?.properties
      if (typeof properties === "object" && properties !== null && !Array.isArray(properties)) {
        for (const [key, node] of Object.entries(properties)) {
          const types: string[] = []
          typesOf(node, types)
          if (types.includes("string") || !types.some((type) => NON_STRING.has(type))) continue
          const items: string[] = []
          typesOf((node as { items?: unknown }).items, items)
          found.set(key, { types, items })
        }
      }
    } catch {
      found.clear()
    }
  }
  typed.set(schema, found)
  return found
}

function jsonTypesOf(schemas: readonly StandardSchemaV1[]): Map<string, KeyType> {
  const all = new Map<string, KeyType>()
  for (const schema of schemas) {
    for (const [key, type] of jsonTypes(schema)) {
      const before = all.get(key)
      all.set(key, before ? { types: [...before.types, ...type.types], items: [...before.items, ...type.items] } : type)
    }
  }
  return all
}

function parseJson(value: string): { value: unknown } | undefined {
  try {
    return { value: JSON.parse(value) }
  } catch {
    return undefined
  }
}

function reviveValue(value: string | string[], { types, items }: KeyType): unknown {
  const onlyArray = types.every((type) => type === "array" || type === "null")
  const plainItems = !items.some((type) => NON_STRING.has(type)) || items.includes("string")
  if (!onlyArray) return typeof value === "string" ? (parseJson(value) ?? { value }).value : value
  if (Array.isArray(value)) return plainItems ? value : value.map((item) => (parseJson(item) ?? { value: item }).value)
  const parsed = parseJson(value)
  if (parsed && Array.isArray(parsed.value) && (!plainItems || parsed.value.every((item) => typeof item === "string")))
    return parsed.value
  return [plainItems ? value : (parsed ?? { value }).value]
}

function encodeValue(params: URLSearchParams, key: string, value: unknown, json: boolean): void {
  if (value === undefined || value === null) return
  if (Array.isArray(value)) {
    if (json || value.some((item) => typeof item === "object" && item !== null))
      params.append(key, JSON.stringify(value))
    else for (const item of value) if (item !== undefined && item !== null) params.append(key, String(item))
    return
  }
  params.append(key, typeof value === "object" ? JSON.stringify(value) : String(value))
}

/**
 * The default codec: flat `URLSearchParams`. A key that the schemas' input JSON Schema types as object, array,
 * number or boolean is written as JSON and parsed back; without schemas, an object or an array holding objects is JSON
 * and every other value is flat.
 */
export function defaultSearchCodec(schemas: readonly StandardSchemaV1[] = []): SearchCodec {
  const types = jsonTypesOf(schemas)
  return {
    parse(search) {
      const record = toRecord(new URLSearchParams(search)) as Record<string, unknown>
      for (const [key, keyTypes] of types) {
        const value = record[key]
        if (value !== undefined)
          Object.defineProperty(record, key, {
            value: reviveValue(value as string | string[], keyTypes),
            enumerable: true,
            writable: true,
            configurable: true,
          })
      }
      return record
    },
    stringify(value) {
      const params = new URLSearchParams()
      for (const [key, item] of Object.entries(value)) encodeValue(params, key, item, types.has(key))
      return params.toString()
    },
  }
}

/** The codec of the app: its `app/search.ts`, else the default one over `schemas`. */
export function searchCodecFor(schemas: readonly StandardSchemaV1[] = []): SearchCodec {
  return custom ?? defaultSearchCodec(schemas)
}

/** The `?…` part of a path, without the `?` and the hash. */
export function searchOf(path: string): string {
  const start = path.indexOf("?")
  const end = path.indexOf("#")
  if (start === -1 || (end !== -1 && end < start)) return ""
  return path.slice(start + 1, end === -1 ? undefined : end)
}
