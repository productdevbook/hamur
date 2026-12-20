import type { StandardSchemaV1 } from "hamur/server"
import {
  dataProblem,
  documentProblem,
  elementsOf,
  isRoot,
  outgrows,
  richTextProblem,
  richTexts,
  VALUE_DEPTH_MAX,
  VALUES_MAX,
} from "../body.ts"
import { assertEntryFits } from "./entry-size.ts"

export type JsonSchema = Record<string, unknown>

/** The dialect a stored schema is written in. */
export const DRAFT = "https://json-schema.org/draft/2020-12/schema"

/** How deep the fields of a collection nest, and how many it has in all. */
const DEPTH_MAX = 8
const FIELDS_MAX = 500
const NAME_MAX = 100
/** What every save reads: the schema as JSON, in bytes, and the values of one `enum` with the characters of each as JSON. */
const BYTES_MAX = 65_536
const ENUM_MAX = 500
const ENUM_VALUE_MAX = 200
/** The values of an `enum` an issue names. */
const ENUM_SHOWN = 10

const TYPES: readonly unknown[] = ["string", "number", "integer", "boolean", "object", "array"]
const FORMATS: readonly unknown[] = ["date", "date-time"]
/** The `x-hamur-cms` values the CMS renders itself: never one with a hyphen, which is a field type of an extension. */
export const WIDGETS: readonly unknown[] = ["textarea", "media", "markdown"]

/** The keywords of each type, beside those every schema takes. */
const KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  string: ["minLength", "maxLength", "format"],
  number: ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf"],
  integer: ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf"],
  boolean: [],
  object: ["properties", "required", "additionalProperties"],
  array: ["items", "minItems", "maxItems", "uniqueItems"],
}
const ANY = ["type", "enum", "title", "description", "default", "examples", "x-hamur-cms"]
const COUNTS = new Set(["minLength", "maxLength", "minItems", "maxItems"])

/** What an entry holds beside its data: a field of one of these names could not be read or queried. */
const TAKEN = new Set([
  "id",
  "collection",
  "path",
  "locale",
  "body",
  "status",
  "published_at",
  "unpublish_at",
  "hidden",
  "version",
  "write_id",
  "tenant_id",
  "trashed_at",
  "announced_version",
  "review",
  "translation_of",
])
/** The fields of a page the build or a read makes from the entry itself, which its data cannot set. */
const PAGE_TAKEN = ["stem", "extension", "excerpt", "headings", "toc", "readingTime", "navigationDirs"]
const PROTOTYPE = new Set(["__proto__", "constructor", "prototype"])

const shown = (value: unknown): string => JSON.stringify(value) ?? String(value)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function nameProblem(at: string, name: string, root: boolean): string | undefined {
  if (name === "" || name.length > NAME_MAX || /[.[\]$\x00-\x1f\x7f]/.test(name) || PROTOTYPE.has(name))
    return `${at} has a field ${shown(name)}; a field is 1 to ${NAME_MAX} characters without ".", "[", "]" or "$"`
  if (root && TAKEN.has(name)) return `${at} has a field ${shown(name)}, which every entry has; choose another name`
  return undefined
}

/** The problem of the first field of `schema`, one `schemaProblem` takes, that every page has itself. */
export function pageSchemaProblem({ properties }: JsonSchema): string | undefined {
  const name = PAGE_TAKEN.find((field) => isRecord(properties) && Object.hasOwn(properties, field))
  return name === undefined ? undefined : `schema has a field ${shown(name)}, which every page has; choose another name`
}

/** The `x-hamur-cms` values the extensions render, each with the `type` its fields have; `undefined` takes any. */
export type FieldTypes = ReadonlyMap<string, unknown>
const NO_TYPES: FieldTypes = new Map()

/** The `x-hamur-cms` texts `schema` holds. */
export function marksOf(schema: unknown): string[] {
  if (!isRecord(schema)) return []
  const own = schema["x-hamur-cms"]
  const inside = [
    schema.items,
    schema.additionalProperties,
    ...Object.values(isRecord(schema.properties) ? schema.properties : {}),
  ]
  return [...(typeof own === "string" ? [own] : []), ...inside.flatMap(marksOf)]
}

/** The first problem of `value` as the schema at `at`, or `undefined`; `before` is the stored schema of the same place. */
function problemAt(
  value: unknown,
  at: string,
  depth: number,
  count: { fields: number; types: FieldTypes },
  before?: unknown,
): string | undefined {
  const stored = isRecord(before) ? before : {}
  if (!isRecord(value)) return `${at} must be a JSON Schema object (got ${shown(value)})`
  if (depth > DEPTH_MAX) return `${at} nests more than ${DEPTH_MAX} deep`
  if (++count.fields > FIELDS_MAX) return `schema has more than ${FIELDS_MAX} fields`
  const { type } = value
  if (type === undefined && !Array.isArray(value.enum)) return `${at} must have a type or an enum`
  if (type !== undefined && !TYPES.includes(type))
    return `${at}.type must be one of ${TYPES.join(", ")} (got ${shown(type)})`
  const isText = value["x-hamur-cms"] === "markdown"
  if (isText && type !== "array")
    return `${at}.type must be "array", the Markdown AST of x-hamur-cms "markdown" (got ${shown(type)})`
  const own = type === undefined || isText ? [] : KEYWORDS[type as string]!
  const unknown = Object.keys(value).find(
    (key) => (!ANY.includes(key) && !own.includes(key)) || (isText && key === "enum"),
  )
  if (unknown !== undefined) return `${at} has ${shown(unknown)}, a keyword the CMS does not check`
  if (value.enum !== undefined && (!Array.isArray(value.enum) || !value.enum.length))
    return `${at}.enum must list at least one value (got ${shown(value.enum)})`
  if (Array.isArray(value.enum)) {
    if (value.enum.length > ENUM_MAX)
      return `${at}.enum lists ${value.enum.length} values; it takes at most ${ENUM_MAX}`
    const long = value.enum.findIndex((one) => shown(one).length > ENUM_VALUE_MAX)
    if (long !== -1) return `${at}.enum[${long}] is longer than ${ENUM_VALUE_MAX} characters`
  }
  for (const key of ["title", "description"])
    if (value[key] !== undefined && typeof value[key] !== "string")
      return `${at}.${key} must be a string (got ${shown(value[key])})`
  const cms = value["x-hamur-cms"]
  const isWidget = WIDGETS.includes(cms) || (depth === 0 && cms === "form")
  if (typeof cms === "string" && count.types.has(cms)) {
    const held = count.types.get(cms)
    if (held !== undefined && type !== held && !isSame(value, before))
      return `${at}.type must be ${shown(held)}, the type of the field type ${shown(cms)} (got ${shown(type)})`
  } else if (cms !== undefined && !isWidget && !(isRecord(cms) && typeof cms.reference === "string"))
    return `${at}.x-hamur-cms must be "textarea", "media", "markdown" or { "reference": "<collection>" } (got ${shown(cms)})`
  if (value.format !== undefined && !FORMATS.includes(value.format))
    return `${at}.format must be "date" or "date-time" (got ${shown(value.format)})`
  for (const key of own) {
    const limit = value[key]
    if (limit === undefined || ["format", "properties", "required", "additionalProperties", "items"].includes(key))
      continue
    if (key === "uniqueItems") {
      if (typeof limit !== "boolean") return `${at}.uniqueItems must be a boolean (got ${shown(limit)})`
    } else if (COUNTS.has(key)) {
      if (!Number.isSafeInteger(limit) || (limit as number) < 0)
        return `${at}.${key} must be a whole number from 0 (got ${shown(limit)})`
    } else if (typeof limit !== "number" || (key === "multipleOf" && limit <= 0))
      return `${at}.${key} must be a number${key === "multipleOf" ? " above 0" : ""} (got ${shown(limit)})`
  }
  if (type === "array")
    return value.items === undefined ? undefined : problemAt(value.items, `${at}.items`, depth + 1, count, stored.items)
  if (type !== "object") return undefined
  const { properties = {}, required = [], additionalProperties } = value
  if (!isRecord(properties)) return `${at}.properties must be an object (got ${shown(properties)})`
  const fields = isRecord(stored.properties) ? stored.properties : {}
  for (const [name, field] of Object.entries(properties)) {
    const problem =
      nameProblem(at, name, depth === 0) ??
      problemAt(
        field,
        `${at}.properties.${name}`,
        depth + 1,
        count,
        Object.hasOwn(fields, name) ? fields[name] : undefined,
      )
    if (problem !== undefined) return problem
  }
  if (!Array.isArray(required)) return `${at}.required must be an array (got ${shown(required)})`
  const missing = required.find((name) => typeof name !== "string" || !Object.hasOwn(properties, name))
  if (missing !== undefined) return `${at}.required names ${shown(missing)}, which is not in properties`
  const twice = required.find((name, index) => required.indexOf(name) !== index)
  if (twice !== undefined) return `${at}.required names ${shown(twice)} twice`
  if (additionalProperties === undefined || typeof additionalProperties === "boolean") return undefined
  return problemAt(additionalProperties, `${at}.additionalProperties`, depth + 1, count, stored.additionalProperties)
}

/**
 * The first problem of `value` as the schema of a collection made in the admin: an object of fields in JSON Schema (draft 2020-12), of the
 * keywords `jsonSchema` checks and no other, so no keyword is stored that a save would pass over. `types` are the field types of the extensions; a
 * field that is the same in `before`, the stored schema, keeps the `type` it has when its field type has another one by now.
 */
export function schemaProblem(value: unknown, types: FieldTypes = NO_TYPES, before?: unknown): string | undefined {
  const count = { values: 0 }
  if (outgrows(value, VALUE_DEPTH_MAX, count))
    return count.values > VALUES_MAX
      ? `schema holds more than ${VALUES_MAX} values`
      : `schema nests more than ${VALUE_DEPTH_MAX} deep`
  if (!isRecord(value) || value.type !== "object")
    return `schema must be a JSON Schema of type "object" (got ${shown(value)})`
  const { $schema, ...schema } = value
  let finite = true
  const text = JSON.stringify(schema, (_, item: unknown) => {
    if (typeof item === "number" && !Number.isFinite(item)) finite = false
    return item
  })
  if (!finite) return "schema holds a number that is out of range"
  const bytes = new TextEncoder().encode(text).length
  if (bytes > BYTES_MAX) return `schema is ${bytes} bytes of JSON; it takes at most ${BYTES_MAX}`
  if ($schema !== undefined && $schema !== DRAFT)
    return `schema.$schema must be ${shown(DRAFT)} (got ${shown($schema)})`
  return problemAt(schema, "schema", 0, { fields: 0, types }, before)
}

type Issue = { message: string; path: Array<string | number> }

/** The issues one answer lists. */
const ISSUES_MAX = 100

/** Stands for every array or object of one content, so that of their parent names it by its number and copies no text. */
interface Content {
  id: number
}

/** Compares the JSON values of one validation by content. Each array and object is read once, whoever asks for it and however often. */
class Contents {
  readonly #byKey = new Map<string, Content>()
  readonly #byValue = new Map<object, Content>()
  readonly #enums = new Map<readonly unknown[], ReadonlySet<unknown>>()

  /** One and the same for equal values, for `Set` and `Map`: a string, number, boolean or `null` itself, else its `Content`. */
  of(value: unknown): unknown {
    if (typeof value !== "object" || value === null) return value
    let content = this.#byValue.get(value)
    if (content) return content
    const key = Array.isArray(value)
      ? `[${value.map((item) => this.#named(item)).join()}]`
      : `{${Object.entries(value)
          .map(([name, item]) => `${JSON.stringify(name)}:${this.#named(item)}`)
          .sort()
          .join()}}`
    content = this.#byKey.get(key)
    if (!content) this.#byKey.set(key, (content = { id: this.#byKey.size }))
    this.#byValue.set(value, content)
    return content
  }

  #named(value: unknown): string {
    const content = this.of(value)
    return typeof content === "object" && content !== null ? `#${(content as Content).id}` : JSON.stringify(content)
  }

  /** Whether `values`, an `enum`, holds `value`. */
  listed(values: readonly unknown[], value: unknown): boolean {
    let contents = this.#enums.get(values)
    if (!contents) this.#enums.set(values, (contents = new Set(values.map((one) => this.of(one)))))
    return contents.has(this.of(value))
  }

  isUnique(items: readonly unknown[]): boolean {
    return new Set(items.map((item) => this.of(item))).size === items.length
  }
}

/** Whether two JSON values are equal, whatever the order of their keys. */
function isSame(one: unknown, other: unknown): boolean {
  const contents = new Contents()
  return contents.of(one) === contents.of(other)
}

/** The first values of an `enum`, with how many more it has. */
const choices = (values: readonly unknown[]): string =>
  `${values.slice(0, ENUM_SHOWN).map(shown).join(", ")}${values.length > ENUM_SHOWN ? ` and ${values.length - ENUM_SHOWN} more` : ""}`

const DATE = /^(\d{4})-(\d\d)-(\d\d)$/
const DATE_TIME =
  /^(\d{4}-\d\d-\d\d)[Tt ]([01]\d|2[0-3]):[0-5]\d:([0-5]\d|60)(\.\d+)?([Zz]|[+-]([01]\d|2[0-3]):[0-5]\d)$/

function isDate(text: string): boolean {
  const [, year, month, day] = DATE.exec(text) ?? []
  if (year === undefined) return false
  const days = new Date(Date.UTC(2000 + (Number(year) % 400), Number(month), 0)).getUTCDate()
  return Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= days
}

const isMultiple = (value: number, of: number): boolean => {
  const times = value / of
  if (value !== 0 && Math.abs(times) < 0.5) return false
  return Math.abs(times - Math.round(times)) <= Number.EPSILON * Math.max(1, Math.abs(times))
}

const NAMES: Readonly<Record<string, string>> = {
  string: "a string",
  number: "a number",
  integer: "a whole number",
  boolean: "a boolean",
  object: "an object",
  array: "an array",
}

const isOf = (type: unknown, value: unknown): boolean => {
  if (type === "object") return isRecord(value)
  if (type === "array") return Array.isArray(value)
  if (type === "integer") return Number.isInteger(value)
  if (type === "number") return typeof value === "number" && Number.isFinite(value)
  return typeof value === type
}

/** Characters as JSON Schema counts them, code points. */
function lengthOf(text: string): number {
  let length = 0
  for (const _ of text) length++
  return length
}

function check(schema: JsonSchema, value: unknown, path: Issue["path"], issues: Issue[], contents: Contents): void {
  if (issues.length >= ISSUES_MAX) return
  const fail = (message: string, ...name: string[]) => {
    if (issues.length < ISSUES_MAX) issues.push({ message, path: [...path, ...name] })
  }
  const { type } = schema["x-hamur-cms"] === "markdown" ? { type: "array" } : schema
  if (type !== undefined && !isOf(type, value)) return fail(`Expected ${NAMES[type as string]}`)
  if (schema["x-hamur-cms"] === "markdown") return
  if (Array.isArray(schema.enum) && !contents.listed(schema.enum, value))
    return fail(`Expected one of ${choices(schema.enum)}`)
  const limit = (key: string): number | undefined => schema[key] as number | undefined
  if (typeof value === "string" && type === "string") {
    const length = lengthOf(value)
    if (length < (limit("minLength") ?? 0)) fail(`Must be at least ${limit("minLength")} characters`)
    if (length > (limit("maxLength") ?? Infinity)) fail(`Must be at most ${limit("maxLength")} characters`)
    if (schema.format === "date" && !isDate(value)) fail("Expected a date, such as 2026-01-31")
    if (schema.format === "date-time" && !isDate(DATE_TIME.exec(value)?.[1] ?? ""))
      fail("Expected a date and time, such as 2026-01-31T09:00:00Z")
  } else if (typeof value === "number" && (type === "number" || type === "integer")) {
    if (value < (limit("minimum") ?? -Infinity)) fail(`Must be at least ${limit("minimum")}`)
    if (value > (limit("maximum") ?? Infinity)) fail(`Must be at most ${limit("maximum")}`)
    if (value <= (limit("exclusiveMinimum") ?? -Infinity)) fail(`Must be more than ${limit("exclusiveMinimum")}`)
    if (value >= (limit("exclusiveMaximum") ?? Infinity)) fail(`Must be less than ${limit("exclusiveMaximum")}`)
    const of = limit("multipleOf")
    if (of !== undefined && !isMultiple(value, of)) fail(`Must be a multiple of ${of}`)
  } else if (Array.isArray(value) && type === "array") {
    if (value.length < (limit("minItems") ?? 0)) fail(`Must have at least ${limit("minItems")} items`)
    if (value.length > (limit("maxItems") ?? Infinity)) return fail(`Must have at most ${limit("maxItems")} items`)
    if (schema.uniqueItems === true && !contents.isUnique(value)) fail("Must not hold an item twice")
    if (isRecord(schema.items))
      for (const [at, item] of value.entries()) check(schema.items, item, [...path, at], issues, contents)
  } else if (isRecord(value) && type === "object") {
    const properties = (schema.properties ?? {}) as Record<string, JsonSchema>
    for (const name of (schema.required ?? []) as string[]) if (!Object.hasOwn(value, name)) fail("Required", name)
    for (const [name, item] of Object.entries(value)) {
      const own = Object.hasOwn(properties, name) ? properties[name]! : schema.additionalProperties
      if (own === false) fail("Unknown field", name)
      else if (isRecord(own)) check(own, item, [...path, name], issues, contents)
    }
  }
}

/**
 * A stored schema as the Standard Schema a save's `data` must pass; it changes no value. Data that nests or holds more than `VALUE_DEPTH_MAX` and
 * `VALUES_MAX` allow is an issue, and data no entry can hold throws the 413 of `assertEntryFits`, both before anything is checked against the schema.
 * A rich text field is checked before them, as the Markdown AST it holds; any other document counts as one value and is checked after them.
 */
export const jsonSchema = (schema: JsonSchema): StandardSchemaV1 => ({
  "~standard": {
    version: 1,
    vendor: "hamur-cms",
    validate(value) {
      if (!isRecord(value)) return { issues: [{ message: `Expected ${NAMES.object}`, path: [] }] }
      const texts = new Set<unknown>()
      for (const text of richTexts(schema, value, [])) {
        const problem = richTextProblem(text)
        if (problem) return { issues: [problem] }
        texts.add(text.value)
      }
      const over = dataProblem(value, (one) => texts.has(one) || isRoot(one))
      if (over) return { issues: [over] }
      for (const { node, at } of elementsOf(value, (one) => texts.has(one))) {
        const problem = isRoot(node) ? documentProblem(node, at()) : undefined
        if (problem) return { issues: [problem] }
      }
      assertEntryFits({ data: value })
      const issues: Issue[] = []
      check(schema, value, [], issues, new Contents())
      return issues.length ? { issues } : { value }
    },
  },
})

/** The key under which a stored schema names its `properties` in their order; no schema the CMS takes has it. */
const ORDER = "$order"

/** `schema` and the schemas in it with the order of their fields, for a store that keeps none. */
export function orderedSchema(schema: JsonSchema): JsonSchema {
  const ordered = { ...schema }
  for (const name of ["items", "additionalProperties"])
    if (isRecord(schema[name])) ordered[name] = orderedSchema(schema[name])
  if (!isRecord(schema.properties)) return ordered
  ordered.properties = Object.fromEntries(
    Object.entries(schema.properties).map(([name, field]) => [name, isRecord(field) ? orderedSchema(field) : field]),
  )
  ordered[ORDER] = Object.keys(schema.properties)
  return ordered
}

/** `schema` as it is stored now, its fields in their order: an earlier CMS took a rich text field, always an array, with the type `"object"` and keywords `schemaProblem` refuses there. */
export function currentSchema(schema: JsonSchema): JsonSchema {
  if (schema["x-hamur-cms"] === "markdown" && (schema.type === "object" || schema.type === "array")) {
    const kept = ANY.filter((name) => name !== "enum" && (name !== "default" || Array.isArray(schema.default)))
    return { ...Object.fromEntries(Object.entries(schema).filter(([name]) => kept.includes(name))), type: "array" }
  }
  const { [ORDER]: order, ...current } = schema
  for (const name of ["items", "additionalProperties"])
    if (isRecord(schema[name])) current[name] = currentSchema(schema[name])
  if (isRecord(schema.properties)) {
    const fields = schema.properties
    const names = new Set([...(Array.isArray(order) ? order : []), ...Object.keys(fields)].map(String))
    current.properties = Object.fromEntries(
      [...names]
        .filter((name) => Object.hasOwn(fields, name))
        .map((name) => [name, isRecord(fields[name]) ? currentSchema(fields[name]) : fields[name]]),
    )
  }
  return current
}

const key = (name: string): string => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : JSON.stringify(name))

/** The TypeScript type of the values `schema` takes; `unknown` for what it leaves open. */
export function typeOfSchema(schema: unknown): string {
  if (!isRecord(schema)) return "unknown"
  if (Array.isArray(schema.enum)) return schema.enum.map((value) => literalType(value)).join(" | ")
  switch (schema.type) {
    case "string":
    case "boolean":
      return schema.type
    case "number":
    case "integer":
      return "number"
    case "array":
      if (schema["x-hamur-cms"] === "markdown") return 'import("hamur/markdown").MdRoot'
      return `Array<${typeOfSchema(schema.items)}>`
    case "object": {
      const required = new Set(Array.isArray(schema.required) ? schema.required : [])
      const fields = Object.entries(isRecord(schema.properties) ? schema.properties : {}).map(
        ([name, field]) => `${key(name)}${required.has(name) ? "" : "?"}: ${typeOfSchema(field)}`,
      )
      return fields.length ? `{ ${fields.join("; ")} }` : "Record<string, unknown>"
    }
    default:
      return "unknown"
  }
}

function literalType(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(literalType).join(", ")}]`
  if (!isRecord(value)) return JSON.stringify(value)
  return `{ ${Object.entries(value)
    .map(([name, item]) => `${key(name)}: ${literalType(item)}`)
    .join("; ")} }`
}
