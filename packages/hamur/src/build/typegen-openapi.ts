import { isAbsolute, join } from "node:path"
import { OPENAPI_NAME } from "../config/schema.ts"
import { buildLogger } from "../log/index.ts"
import type { OpenApiSource } from "../config/types.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { readYaml } from "../shared/yaml.ts"

type Json = Record<string, unknown>

const q = JSON.stringify
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/
const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace", "query"]
const VERSION = /^3\.[012](\.\d+)?(-.*)?$/
const RESERVED_TYPES = new Set([
  "string",
  "number",
  "boolean",
  "any",
  "unknown",
  "never",
  "object",
  "symbol",
  "bigint",
  "void",
  "null",
  "undefined",
  "Schemas",
  "Static",
  "Dynamic",
  "Array",
  "Record",
])
/** Keywords that describe a value without changing its type. */
const ANNOTATIONS = new Set([
  "title",
  "description",
  "default",
  "example",
  "examples",
  "format",
  "deprecated",
  "readOnly",
  "writeOnly",
  "externalDocs",
  "xml",
  "discriminator",
  "$schema",
  "$id",
  "$comment",
  "$defs",
  "definitions",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
  "minLength",
  "maxLength",
  "pattern",
  "minItems",
  "maxItems",
  "uniqueItems",
  "minProperties",
  "maxProperties",
  "contentEncoding",
  "contentMediaType",
])
const HANDLED = new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "items",
  "enum",
  "const",
  "nullable",
  "oneOf",
  "anyOf",
  "allOf",
  "$ref",
])
const CHUNK = 500

const isObject = (value: unknown): value is Json => value !== null && typeof value === "object" && !Array.isArray(value)
const key = (name: string) => (IDENTIFIER.test(name) ? name : q(name))
const escapePointer = (segment: string) => segment.replace(/~/g, "~0").replace(/\//g, "~1")
const group = (type: string) => (/ [|&] |=>/.test(type) ? `(${type})` : type)

export const isRemote = (source: string) => /^[a-z][a-z\d+.-]+:\/\//i.test(source)

/** `name=source@baseURL`, the last `@` splitting the source from the base. */
export function parseOpenApiFlag(text: string): { name: string; entry: OpenApiSource } {
  const equals = text.indexOf("=")
  const at = text.lastIndexOf("@")
  if (equals < 1 || at < equals + 2 || at === text.length - 1)
    throw new DiagnosticError("HAMUR_E1464", diagnostic("HAMUR_E1464", { text: q(text) }))
  const name = text.slice(0, equals)
  if (!OPENAPI_NAME.test(name)) throw new DiagnosticError("HAMUR_E1465", diagnostic("HAMUR_E1465", { name: q(name) }))
  return { name, entry: { source: text.slice(equals + 1, at), baseURL: text.slice(at + 1) } }
}

export function openApiCache(buildDir: string, name: string): string {
  return join(buildDir, "openapi", `${name}.json`)
}

/** Keeps the fetched document with its `source`, so a changed `source` does not read the old one. */
export async function writeOpenApiCache(
  buildDir: string,
  name: string,
  source: string,
  document: unknown,
): Promise<void> {
  await Bun.write(openApiCache(buildDir, name), JSON.stringify({ source, document }))
}

function parseDocument(name: string, text: string, yaml: boolean, shown: string): unknown {
  const fail = (message: string): never => {
    throw new DiagnosticError(
      "HAMUR_E1466",
      diagnostic("HAMUR_E1466", { name, shown, format: yaml ? "YAML" : "JSON", message }),
    )
  }
  let read: ReturnType<typeof readYaml>
  try {
    if (!yaml) return JSON.parse(text)
    read = readYaml(text, (part) => Bun.YAML.parse(part), "app")
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error))
  }
  if (read.flaw === undefined) return read.value
  return fail(`${read.line === undefined ? "" : `line ${read.line}: `}it has ${read.flaw}`)
}

/** The one request of a type run; `hamur typegen` keeps the result in `.hamur/openapi/<name>.json`. */
export async function fetchOpenApi(
  name: string,
  source: string,
  fetcher: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<unknown> {
  const response = await fetcher(source, {
    headers: { accept: "application/json, application/yaml" },
    signal: AbortSignal.timeout(30_000),
  }).catch((error) => {
    throw new DiagnosticError(
      "HAMUR_E1467",
      diagnostic("HAMUR_E1467", { name, source, message: error instanceof Error ? error.message : String(error) }),
    )
  })
  if (!response.ok)
    throw new DiagnosticError("HAMUR_E1468", diagnostic("HAMUR_E1468", { name, source, status: response.status }))
  const yaml = /yaml|yml/i.test(response.headers.get("content-type") ?? "") || /\.ya?ml(\?|#|$)/i.test(source)
  return parseDocument(name, await response.text(), yaml, source)
}

/** The documents of `typescript.openapi` that can be read without a request, as `[name, document]`; a URL not fetched yet warns and is left out. */
export async function readOpenApiDocuments(options: {
  rootDir: string
  buildDir: string
  typescript: { openapi: Record<string, OpenApiSource> }
}): Promise<[string, unknown, OpenApiSource][]> {
  const documents: [string, unknown, OpenApiSource][] = []
  for (const [name, entry] of Object.entries(options.typescript.openapi)) {
    if (isRemote(entry.source)) {
      const file = openApiCache(options.buildDir, name)
      const cached = Bun.file(file)
      const kept = (await cached.exists()) ? parseDocument(name, await cached.text(), false, file) : undefined
      if (isObject(kept) && kept.source === entry.source) documents.push([name, kept.document, entry])
      else warnOnce(diagnostic("HAMUR_W1219", diagnostic("HAMUR_W1219", { name, source: entry.source })))
      continue
    }
    const file = isAbsolute(entry.source) ? entry.source : join(options.rootDir, entry.source)
    const text = await Bun.file(file)
      .text()
      .catch(() => undefined)
    if (text === undefined)
      throw new DiagnosticError("HAMUR_E1469", diagnostic("HAMUR_E1469", { name, source: entry.source }))
    documents.push([name, parseDocument(name, text, /\.ya?ml$/i.test(file), entry.source), entry])
  }
  return documents
}

const warned = new Set<string>()

function warnOnce(message: string): void {
  if (warned.has(message)) return
  warned.add(message)
  buildLogger("hamur").warn(message)
}

export function warnOpenApi(message: string): void {
  warnOnce(message)
}

class Converter {
  private readonly stack: string[] = []
  constructor(
    private readonly name: string,
    private readonly document: Json,
    private readonly report: (message: string) => void,
  ) {}

  private readonly warned = new Set<string>()

  private warn(message: string): void {
    if (this.warned.has(message)) return
    this.warned.add(message)
    this.report(message)
  }

  resolve(ref: string): unknown {
    let node: unknown = this.document
    for (const part of ref.slice(2).split("/")) {
      const segment = decodeURIComponent(part).replace(/~1/g, "/").replace(/~0/g, "~")
      node = isObject(node) || Array.isArray(node) ? (node as Json)[segment] : undefined
    }
    return node
  }

  /** A `$ref` to a component, or the value itself. */
  deref<T>(node: unknown): T | undefined {
    const seen = new Set<string>()
    while (isObject(node) && typeof node.$ref === "string" && !seen.has(node.$ref)) {
      seen.add(node.$ref)
      node = this.resolve(node.$ref)
    }
    return node as T | undefined
  }

  schema(node: unknown, pointer: string): string {
    if (node === true || node === undefined) return "unknown"
    if (node === false) return "never"
    if (!isObject(node)) return "unknown"
    if (typeof node.$ref === "string") {
      const ref = node.$ref
      const component = /^#\/components\/schemas\/([^/]+)$/.exec(ref)
      if (component) return `Schemas[${q(decodeURIComponent(component[1]!).replace(/~1/g, "/").replace(/~0/g, "~"))}]`
      if (this.stack.includes(ref)) return "unknown"
      this.stack.push(ref)
      try {
        return this.schema(this.resolve(ref), ref)
      } finally {
        this.stack.pop()
      }
    }
    for (const keyword of Object.keys(node)) {
      if (HANDLED.has(keyword) || ANNOTATIONS.has(keyword) || keyword.startsWith("x-")) continue
      this.warn(diagnostic("HAMUR_W1220", diagnostic("HAMUR_W1220", { name: this.name, pointer, keyword: q(keyword) })))
      return "unknown"
    }
    const nullable = node.nullable === true
    const result = this.base(node, pointer)
    return nullable && result !== "null" ? `${group(result)} | null` : result
  }

  private base(node: Json, pointer: string): string {
    const parts: string[] = []
    const own = this.own(node, pointer)
    if (own !== undefined) parts.push(group(own))
    if (Array.isArray(node.allOf))
      for (const [index, member] of node.allOf.entries())
        parts.push(group(this.schema(member, `${pointer}/allOf/${index}`)))
    for (const word of ["oneOf", "anyOf"] as const) {
      const members = node[word]
      if (Array.isArray(members) && members.length)
        parts.push(
          `(${members.map((member, index) => group(this.schema(member, `${pointer}/${word}/${index}`))).join(" | ")})`,
        )
    }
    return parts.length ? parts.join(" & ") : "unknown"
  }

  private own(node: Json, pointer: string): string | undefined {
    if (Array.isArray(node.enum))
      return node.enum.length ? node.enum.map((value) => (value === null ? "null" : q(value))).join(" | ") : "never"
    if ("const" in node) return node.const === null ? "null" : q(node.const)
    const declared: unknown[] = Array.isArray(node.type) ? node.type : node.type === undefined ? [] : [node.type]
    const types = declared.length
      ? declared
      : "properties" in node || "additionalProperties" in node
        ? ["object"]
        : "items" in node
          ? ["array"]
          : []
    if (!types.length) return undefined
    return types.map((type) => this.primitive(String(type), node, pointer)).join(" | ")
  }

  private primitive(type: string, node: Json, pointer: string): string {
    switch (type) {
      case "string":
        return "string"
      case "number":
      case "integer":
        return "number"
      case "boolean":
        return "boolean"
      case "null":
        return "null"
      case "array":
        return `Array<${this.schema(node.items, `${pointer}/items`)}>`
      case "object":
        return this.object(node, pointer)
      default:
        return "unknown"
    }
  }

  private object(node: Json, pointer: string): string {
    const required = new Set(Array.isArray(node.required) ? node.required : [])
    const properties = isObject(node.properties) ? node.properties : {}
    const fields = Object.entries(properties).map(([name, value]) => ({
      name,
      optional: !required.has(name),
      type: this.schema(value, `${pointer}/properties/${escapePointer(name)}`),
    }))
    const extra = node.additionalProperties
    const listed = fields.length
      ? `{ ${fields.map(({ name, optional, type }) => `${key(name)}${optional ? "?" : ""}: ${type}`).join("; ")} }`
      : undefined
    if (extra === undefined || extra === false) return listed ?? (extra === false ? "{}" : "Record<string, unknown>")
    const rest = extra === true ? "unknown" : this.schema(extra, `${pointer}/additionalProperties`)
    if (!listed) return `{ [key: string]: ${rest} }`
    // TypeScript gives a named field no value its index signature does not hold.
    const held = new Set([rest, ...fields.map(({ type }) => type)])
    if (fields.some(({ optional }) => optional)) held.add("undefined")
    return `${listed} & { [key: string]: ${held.has("unknown") ? "unknown" : [...held].join(" | ")} }`
  }
}

function checkVersion(name: string, document: Json): void {
  const version = document.openapi ?? document.swagger
  if (typeof version !== "string" || !VERSION.test(version))
    throw new DiagnosticError("HAMUR_E1470", diagnostic("HAMUR_E1470", { name, version: q(String(version)) }))
}

function checkRefs(name: string, node: unknown, pointer: string): void {
  if (Array.isArray(node)) return node.forEach((item, index) => checkRefs(name, item, `${pointer}/${index}`))
  if (!isObject(node)) return
  if (typeof node.$ref === "string" && !node.$ref.startsWith("#"))
    throw new DiagnosticError("HAMUR_E1471", diagnostic("HAMUR_E1471", { name, ref: q(node.$ref), pointer }))
  for (const [field, value] of Object.entries(node)) checkRefs(name, value, `${pointer}/${escapePointer(field)}`)
}

interface Parameter {
  name?: string
  in?: string
  required?: boolean
  schema?: unknown
}

interface Operation {
  data: string
  key?: "query" | "body"
  input?: string
  authorize?: string
}

function jsonSchema(content: unknown): { schema: unknown; media: string } | undefined {
  if (!isObject(content)) return undefined
  const media = Object.keys(content).find((type) => /^application\/(json|[\w.+-]*\+json)\s*(;|$)/i.test(type))
  return media === undefined ? undefined : { schema: (content[media] as Json | undefined)?.schema, media }
}

/** `.hamur/types/openapi-<name>.d.ts`, the document's schemas and the `Static` and `Dynamic` parts of the route table for the URLs under `baseURL`. */
export function openApiTypes(
  name: string,
  input: unknown,
  baseURL: string,
  warn: (message: string) => void = warnOpenApi,
): string {
  if (!isObject(input)) throw new DiagnosticError("HAMUR_E1472", diagnostic("HAMUR_E1472", { name }))
  checkVersion(name, input)
  checkRefs(name, input, "#")
  const converter = new Converter(name, input, warn)
  const schemas = isObject((input.components as Json | undefined)?.schemas)
    ? ((input.components as Json).schemas as Json)
    : {}
  const lines = ["export interface Schemas {"]
  for (const [schema, node] of Object.entries(schemas))
    lines.push(`  ${q(schema)}: ${converter.schema(node, `#/components/schemas/${escapePointer(schema)}`)};`)
  lines.push("}")
  for (const schema of Object.keys(schemas))
    if (IDENTIFIER.test(schema) && !RESERVED_TYPES.has(schema))
      lines.push(`export type ${schema} = Schemas[${q(schema)}];`)

  const base = baseURL.replace(/\/+$/, "")
  const exact = new Map<string, Map<string, Operation>>()
  const dynamic = new Map<string, { segments: string[]; rank: number[]; methods: Map<string, Operation> }>()
  const paths = isObject(input.paths) ? input.paths : {}
  for (const [path, item] of Object.entries(paths)) {
    const pathItem = converter.deref<Json>(item)
    if (!pathItem) continue
    const pointer = `#/paths/${escapePointer(path)}`
    const methods = new Map<string, Operation>()
    for (const method of METHODS) {
      const operation = pathItem[method]
      if (isObject(operation))
        methods.set(method.toUpperCase(), operationOf(converter, pathItem, operation, `${pointer}/${method}`))
    }
    if (!methods.size) continue
    const url = `${base}${path}`
    if (!path.includes("{")) {
      if (!exact.has(url)) exact.set(url, methods)
      continue
    }
    const parts = url.split("/")
    const segments = parts.map((part) =>
      part.includes("{")
        ? /^\{[^}]+\}$/.test(part)
          ? "string"
          : `\`${part
              .split(/\{[^}]+\}/)
              .map((text) => text.replace(/[`\\$]/g, "\\$&"))
              .join("${string}")}\``
        : q(part),
    )
    const rank = parts.map((part) => (!part.includes("{") ? 0 : /^\{[^}]+\}$/.test(part) ? 2 : 1))
    const id = `${segments.join(",")}`
    if (!dynamic.has(id)) dynamic.set(id, { segments, rank, methods })
  }
  const methodsType = (methods: Map<string, Operation>) =>
    `{ ${[...methods].map(([method, op]) => `${q(method)}: { data: ${op.data}${op.key ? `; input: ${op.input}; key: ${q(op.key)}` : ""}${op.authorize ? `; "x-hamur-authorize": ${op.authorize}` : ""} }`).join("; ")} }`
  lines.push("export type Static = {")
  for (const [url, methods] of exact) lines.push(`  ${q(url)}: ${methodsType(methods)};`)
  lines.push("};")
  const ordered = [...dynamic.values()].sort((a, b) => {
    for (let index = 0; index < Math.min(a.rank.length, b.rank.length); index++)
      if (a.rank[index] !== b.rank[index]) return a.rank[index]! - b.rank[index]!
    return 0
  })
  lines.push("export type Dynamic = [")
  for (let start = 0; start < ordered.length; start += CHUNK) {
    lines.push("  [")
    for (const { segments, methods } of ordered.slice(start, start + CHUNK))
      lines.push(`    { path: [${segments.join(", ")}]; methods: ${methodsType(methods)} },`)
    lines.push("  ],")
  }
  lines.push("];", "")
  return lines.join("\n")
}

/** `x-hamur-authorize` as string literals; a value of another shape is left out. */
function authorizeOf(value: unknown): string | undefined {
  if (!isObject(value) || typeof value.action !== "string") return undefined
  const { resource } = value
  if (!Array.isArray(resource) || !resource.every((type) => typeof type === "string")) return undefined
  return `{ action: ${q(value.action)}; resource: [${resource.map((type) => q(type)).join(", ")}] }`
}

function operationOf(converter: Converter, pathItem: Json, operation: Json, pointer: string): Operation {
  const parameters = new Map<string, Parameter & { pointer: string }>()
  for (const [origin, list] of [
    [`${pointer.replace(/\/[^/]+$/, "")}/parameters`, pathItem.parameters],
    [`${pointer}/parameters`, operation.parameters],
  ] as const) {
    if (!Array.isArray(list)) continue
    for (const [index, raw] of list.entries()) {
      const parameter = converter.deref<Parameter>(raw)
      if (parameter?.name && parameter.in)
        parameters.set(`${parameter.in}:${parameter.name}`, { ...parameter, pointer: `${origin}/${index}` })
    }
  }
  const query = [...parameters.values()].filter((parameter) => parameter.in === "query")
  const queryType = query.length
    ? `{ ${query.map((parameter) => `${key(parameter.name!)}${parameter.required ? "" : "?"}: ${converter.schema(parameter.schema, `${parameter.pointer}/schema`)}`).join("; ")} }`
    : undefined

  const requestBody = converter.deref<Json>(operation.requestBody)
  const body = requestBody ? jsonSchema(requestBody.content) : undefined
  const bodyType = body
    ? converter.schema(body.schema, `${pointer}/requestBody/content/${escapePointer(body.media)}/schema`)
    : undefined

  const answers: string[] = []
  const responses = isObject(operation.responses) ? operation.responses : {}
  for (const status of ["200", "201"]) {
    const response = converter.deref<Json>(responses[status])
    const json = response ? jsonSchema(response.content) : undefined
    if (json)
      answers.push(
        group(
          converter.schema(json.schema, `${pointer}/responses/${status}/content/${escapePointer(json.media)}/schema`),
        ),
      )
  }
  const data = answers.length ? answers.join(" | ") : "unknown"
  const authorize = authorizeOf(operation["x-hamur-authorize"])
  const extra = authorize ? { authorize } : {}

  if (bodyType !== undefined)
    return {
      data,
      key: "body",
      input: requestBody?.required === true ? bodyType : `${group(bodyType)} | undefined`,
      ...extra,
    }
  if (queryType !== undefined) return { data, key: "query", input: queryType, ...extra }
  return { data, ...extra }
}
