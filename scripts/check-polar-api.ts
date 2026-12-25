import { join } from "node:path"
import { POLAR_FIELDS, POLAR_VERSION } from "../packages/polar/src/polar-fields.ts"

/**
 * Compares Polar's OpenAPI files with what `@hamur/polar` reads and sends: the version it asks for and every later one Polar has.
 * `--write` records the types of the fields in `polar-api.json`, after a person has read what changed.
 */

const DOCS = "https://polar.sh/docs"
const RECORD = join(import.meta.dir, "polar-api.json")
const ANSWERS = join(import.meta.dir, "../packages/polar/test", `polar-${POLAR_VERSION}.json`)

export interface Schema {
  $ref?: string
  type?: string
  format?: string
  const?: unknown
  enum?: unknown[]
  anyOf?: Schema[]
  oneOf?: Schema[]
  allOf?: Schema[]
  items?: Schema
  prefixItems?: Schema[]
  additionalProperties?: Schema | boolean
  properties?: Record<string, Schema>
  required?: string[]
}

interface Operation {
  parameters?: Array<{ name: string; in: string; required?: boolean; schema?: Schema }>
  security?: Record<string, string[]>[]
  responses?: Record<string, { content?: Record<string, { schema?: Schema }> }>
  requestBody?: { required?: boolean; content?: Record<string, { schema?: Schema }> }
}

export interface OpenApi {
  paths: Record<string, Record<string, Operation> | undefined>
  components: { schemas: Record<string, Schema | undefined> }
}

/** Each schema with its fields and their types, `?` after one that may be missing; a schema without fields is its type. */
export type Types = Record<string, string | Record<string, string>>

export interface Fields {
  operations: Record<string, readonly string[]>
  schemas: Record<string, readonly string[]>
  values: Record<string, readonly string[]>
}

const FORMATS: Record<string, string> = { uuid: "uuid", uuid4: "uuid", "date-time": "time" }
const nameOf = (ref: string): string => ref.slice(ref.lastIndexOf("/") + 1)
const isUnion = (type: string): boolean => membersOf(type).length > 1

/** The type as one line of text: `string|null`, `Order[]`, `"active"|"trialing"`. */
export function typeOf(schema: Schema | undefined): string {
  if (!schema) return "any"
  if (schema.$ref) return nameOf(schema.$ref)
  if (schema.const !== undefined) return JSON.stringify(schema.const)
  if (schema.enum) return schema.enum.map((value) => JSON.stringify(value)).join("|")
  const union = schema.anyOf ?? schema.oneOf
  if (union) return [...new Set(union.map(typeOf))].join("|")
  if (schema.allOf?.length === 1) return typeOf(schema.allOf[0])
  if (schema.type === "array") {
    const item = typeOf(schema.items)
    return isUnion(item) ? `(${item})[]` : `${item}[]`
  }
  if (schema.type === "string") return FORMATS[schema.format ?? ""] ?? "string"
  return schema.type ?? "any"
}

function membersOf(type: string): string[] {
  const members = [""]
  let depth = 0
  let quoted = false
  for (const char of type) {
    if (char === '"') quoted = !quoted
    if (!quoted && char === "(") depth++
    if (!quoted && char === ")") depth--
    if (char === "|" && depth === 0 && !quoted) members.push("")
    else members[members.length - 1] += char
  }
  return members
}

const itemOf = (type: string): string | undefined =>
  type.endsWith("[]") ? type.slice(0, -2).replace(/^\((.*)\)$/, "$1") : undefined

/** The members of a type, those of a schema that is a union itself in its place. */
const spread = (type: string, schemas: OpenApi["components"]["schemas"]): string[] =>
  membersOf(type).flatMap((member) => {
    const schema = schemas[member]
    return schema?.anyOf || schema?.oneOf ? [member, ...spread(typeOf(schema), schemas)] : [member]
  })

/** Whether `kept`, which may leave out members of a union that the fake never answers, is still part of `now`. */
function fits(kept: string, now: string, schemas: OpenApi["components"]["schemas"]): boolean {
  if (kept === "never" || kept === "any" || now === "any") return true
  const members = spread(now, schemas)
  return membersOf(kept).every((member) => {
    if (members.includes(member)) return true
    const item = itemOf(member)
    return (
      item !== undefined && members.some((other) => itemOf(other) !== undefined && fits(item, itemOf(other)!, schemas))
    )
  })
}

const fieldOf = (schema: Schema | undefined, name: string): string | undefined => {
  const property = schema?.properties?.[name]
  return property && typeOf(property)
}

/** Represent query parameters like schema fields so both use the same type and optionality checks. */
function queryOf(doc: OpenApi, key: string): Schema | undefined {
  const [method, path] = key.split(" ") as [string, string]
  const operation = doc.paths[path]?.[method.toLowerCase()]
  if (!operation) return undefined
  const query = operation.parameters?.filter((p) => p.in === "query") ?? []
  return {
    properties: Object.fromEntries(query.map((p) => [p.name, p.schema ?? {}])),
    required: query.filter((p) => p.required).map((p) => p.name),
  }
}

export function typesOf(doc: OpenApi, fields: Fields): Types {
  const all = {
    ...fields.schemas,
    ...Object.fromEntries(Object.entries(fields.operations).filter(([, query]) => query.length)),
  }
  return Object.fromEntries(
    Object.entries(all).map(([name, used]) => {
      const schema = name.includes(" ") ? queryOf(doc, name) : doc.components.schemas[name]
      const named = used.flatMap((field) => {
        const type = fieldOf(schema, field)
        return type === undefined ? [] : [[schema?.required?.includes(field) ? field : `${field}?`, type]]
      })
      return [name, Object.fromEntries(named)]
    }),
  )
}

/** The schemas a body that is sent may be made of. */
function sentSchemas(doc: OpenApi, operations: string[]): Set<string> {
  const found = new Set<string>()
  const visit = (schema: Schema | undefined): void => {
    if (!schema) return
    if (schema.$ref) {
      const name = nameOf(schema.$ref)
      if (found.has(name)) return
      found.add(name)
      visit(doc.components.schemas[name])
    }
    for (const part of [
      schema.items,
      ...(schema.anyOf ?? []),
      ...(schema.oneOf ?? []),
      ...(schema.allOf ?? []),
      ...Object.values(schema.properties ?? {}),
    ])
      visit(part)
  }
  for (const key of operations) {
    const [method, path] = key.split(" ") as [string, string]
    const body = doc.paths[path]?.[method.toLowerCase()]?.requestBody
    for (const { schema } of Object.values(body?.content ?? {})) visit(schema)
  }
  return found
}

function changesOf(recorded: Types, doc: OpenApi, same: (before: string, now: string) => boolean): string[] {
  return Object.entries(recorded).flatMap(([name, before]) => {
    const schema = name.includes(" ") ? queryOf(doc, name) : doc.components.schemas[name]
    if (!schema) return [`${name} is gone`]
    if (typeof before === "string") {
      const now = typeOf(schema)
      return same(before, now) ? [] : [`${name} is ${now} and was ${before}`]
    }
    return Object.entries(before).flatMap(([key, type]) => {
      const field = key.replace("?", "")
      const now = fieldOf(schema, field)
      if (now === undefined) return [name.includes(" ") ? `${name} takes no ${field}` : `${name}.${field} is gone`]
      const optional = !schema.required?.includes(field)
      return [
        ...(same(type, now) ? [] : [`${name}.${field} is ${now} and was ${type}`]),
        ...(optional === key.endsWith("?")
          ? []
          : [`${name}.${field} is ${optional ? "optional and was required" : "required and was optional"}`]),
      ]
    })
  })
}

/** What in Polar's file is not as the module needs it, each with the name of the field. */
export function problemsOf(doc: OpenApi, fields: Fields, recorded: Types, answers: Types): string[] {
  const { schemas } = doc.components
  const found: string[] = []
  for (const [key, query] of Object.entries(fields.operations)) {
    const [method, path] = key.split(" ") as [string, string]
    const operation = doc.paths[path]?.[method.toLowerCase()]
    if (!operation) {
      found.push(`${key} is gone`)
      continue
    }
    const parameters = (operation.parameters ?? []).filter((parameter) => parameter.in === "query")
    for (const name of query)
      if (!parameters.some((parameter) => parameter.name === name)) found.push(`${key} takes no ${name}`)
    for (const { name, required } of parameters)
      if (required && !query.includes(name)) found.push(`${key} needs ${name}, which the module does not send`)
  }
  for (const [name, used] of Object.entries(fields.schemas)) {
    if (!schemas[name]) found.push(`${name} is gone`)
    else for (const field of used) if (!schemas[name].properties?.[field]) found.push(`${name}.${field} is gone`)
  }
  for (const [name, used] of Object.entries(fields.values)) {
    const values = schemas[name]?.enum
    if (!values) found.push(`${name} is no list of values`)
    else for (const value of used) if (!values.includes(value)) found.push(`${name} has no "${value}"`)
  }
  for (const name of sentSchemas(doc, Object.keys(fields.operations)))
    for (const field of fields.schemas[name] ? (schemas[name]?.required ?? []) : [])
      if (!fields.schemas[name]!.includes(field)) found.push(`${name} needs ${field}, which the module does not send`)
  found.push(
    ...changesOf(recorded, doc, (before, now) => before === now),
    ...changesOf(answers, doc, (kept, now) => fits(kept, now, schemas)),
  )
  return [...new Set(found)]
}

/** The versions of the page that lists Polar's files, from the module's on. */
export function versionsIn(page: string, from: string): string[] {
  const versions = [...page.matchAll(/\/openapi\/(\d{4}-\d\d)\.openapi\.json/g)].map((match) => match[1]!)
  return [...new Set(versions)].filter((version) => version >= from).sort()
}

async function get(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return response
}

if (import.meta.main) {
  const versions = versionsIn(await (await get(`${DOCS}/llms.txt`)).text(), POLAR_VERSION)
  if (!versions.includes(POLAR_VERSION)) {
    console.error(`Polar lists no OpenAPI file of ${POLAR_VERSION}, the version of @hamur/polar`)
    process.exit(1)
  }
  const answers = (await Bun.file(ANSWERS).json()) as Types
  for (const version of versions) {
    const doc = (await (await get(`${DOCS}/openapi/${version}.openapi.json`)).json()) as OpenApi
    if (version === POLAR_VERSION && process.argv.includes("--write"))
      await Bun.write(RECORD, `${JSON.stringify(typesOf(doc, POLAR_FIELDS), null, 2)}\n`)
    const problems = problemsOf(doc, POLAR_FIELDS, (await Bun.file(RECORD).json()) as Types, answers)
    for (const problem of problems) console.error(`${version}: ${problem}`)
    if (problems.length) process.exitCode = 1
    else console.log(`${version} has all that @hamur/polar uses`)
  }
}
