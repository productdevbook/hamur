import { parsePattern, splitPath, type Segment } from "../router/index.ts"
import { useLogger, type HamurEvent } from "./event.ts"
import { functionInternals, isServerFunction, type HandlerOptions } from "../runtime/function.ts"
import { toResponse, type HandlerMeta } from "./handler.ts"
import { checkHandlerRoute, routeParams, type LazyServerRoute } from "./routes.ts"
import type { StandardJSONSchemaV1 } from "./standard-schema.ts"
import { createNonce, requestNonce } from "./csp.ts"
import { markNonce } from "../shared/prerender.ts"
import { openAPIUIPage, openAPIUIPolicy, type OpenAPIUIProvider } from "./openapi-ui.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_W2029 } from "../shared/diagnostics/server/HAMUR_W2029.ts"
import { HAMUR_W2030 } from "../shared/diagnostics/server/HAMUR_W2030.ts"
import { HAMUR_E2105 } from "../shared/diagnostics/server/HAMUR_E2105.ts"
import { HAMUR_E2359 } from "../shared/diagnostics/server/HAMUR_E2359.ts"
import { HAMUR_E2360 } from "../shared/diagnostics/server/HAMUR_E2360.ts"
import { HAMUR_E2361 } from "../shared/diagnostics/server/HAMUR_E2361.ts"
import { HAMUR_E2362 } from "../shared/diagnostics/server/HAMUR_E2362.ts"
import { HAMUR_E2363 } from "../shared/diagnostics/server/HAMUR_E2363.ts"
import { HAMUR_E2364 } from "../shared/diagnostics/server/HAMUR_E2364.ts"
import { HAMUR_W2031 } from "../shared/diagnostics/server/HAMUR_W2031.ts"
import { authzModules } from "./authz/define.ts"

/** The resolved form of `server.openapi.ui`. */
export interface OpenAPIUIOptions {
  provider: OpenAPIUIProvider
  path: string
}

export interface OpenAPIConfig {
  path?: string
  /** Serve an API reference page at `path` (default `/_hamur/api-docs`) pointed at the document; default `false`. */
  ui?: false | OpenAPIUIProvider | { provider: OpenAPIUIProvider; path?: string }
  /** The build writes the document as `_hamur/openapi.json` in `public/`, served below `baseURL`; default `false`. */
  prerender?: boolean
  info?: { title: string; version: string; summary?: string; description?: string; [key: string]: unknown }
  servers?: Array<{ url: string; description?: string; [key: string]: unknown }>
  [key: string]: unknown
}

export interface OpenAPIDocument {
  openapi: "3.2.0"
  info: { title: string; version: string; [key: string]: unknown }
  servers?: Array<{ url: string; description?: string; [key: string]: unknown }>
  paths: Record<string, Record<string, unknown>>
  components?: Record<string, Record<string, unknown>>
  tags?: Array<{ name: string; [key: string]: unknown }>
  [key: string]: unknown
}

export interface GetOpenAPIDocumentOptions {
  routes: LazyServerRoute[]
  baseURL?: string
  config?: OpenAPIConfig
}

type JsonObject = Record<string, unknown>
type Part = "params" | "query" | "headers" | "body" | "response" | "events" | "input" | "output"

const DEFAULT_PATH = "/_hamur/openapi.json"
const DEFAULT_UI_PATH = "/_hamur/api-docs"
const HTML_TYPE = "text/html; charset=utf-8"
const JSON_TYPE = "application/json; charset=utf-8"
const FIXED_METHODS = ["GET", "PUT", "POST", "DELETE", "OPTIONS", "HEAD", "PATCH", "TRACE", "QUERY"]
const RESERVED_KEYS = ["openapi", "paths", "jsonSchemaDialect"]
const IGNORED_HEADERS = ["accept", "content-type", "authorization"]
const PART_NAMES: Record<Part, string> = {
  params: "Params",
  query: "Query",
  headers: "Headers",
  body: "Body",
  response: "Response",
  events: "Events",
  input: "Input",
  output: "Output",
}
const QUERY_METHODS = ["GET", "HEAD", "OPTIONS", "CONNECT", "TRACE", "DELETE"]
const SUCCESS_TEXT: Record<number, string> = {
  200: "OK",
  201: "Created",
  202: "Accepted",
  203: "Non-Authoritative Information",
  204: "No Content",
  205: "Reset Content",
  206: "Partial Content",
}
const VALIDATION_ERROR = "HamurValidationError"
const HAMUR_ERROR = "HamurError"

let warned: Set<string> | undefined

function warnOnce(key: string, message: string): void {
  warned ??= new Set()
  if (warned.has(key)) return
  warned.add(key)
  useLogger().child({ name: "hamur" }).warn(`openapi: ${message}`)
}

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const checkPath = (key: string, path: unknown) => {
  if (typeof path !== "string" || !path.startsWith("/") || /[?#]/.test(path)) {
    throw new DiagnosticError(HAMUR_E2359, { key, path: JSON.stringify(path) })
  }
}

function resolveUI(config: OpenAPIConfig, path: string): false | OpenAPIUIOptions {
  const { ui = false } = config
  if (ui === false) return false
  const given = typeof ui === "string" ? { provider: ui } : ui
  const provider = isObject(given) ? given.provider : undefined
  if ((typeof ui !== "string" && !isObject(ui)) || (provider !== "scalar" && provider !== "swagger")) {
    throw new DiagnosticError(HAMUR_E2360, { ui: JSON.stringify(ui) })
  }
  const uiPath = (given as { path?: unknown }).path ?? DEFAULT_UI_PATH
  checkPath("ui.path", uiPath)
  if (uiPath === path) throw new DiagnosticError(HAMUR_E2361, {})
  return { provider, path: uiPath as string }
}

function checkConfig(config: OpenAPIConfig): false | OpenAPIUIOptions {
  if (!isObject(config)) throw new DiagnosticError(HAMUR_E2362, {})
  for (const key of RESERVED_KEYS) {
    if (Object.hasOwn(config, key)) throw new DiagnosticError(HAMUR_E2363, { key })
  }
  const path = config.path ?? DEFAULT_PATH
  checkPath("path", path)
  if (config.prerender !== undefined && typeof config.prerender !== "boolean") {
    throw new DiagnosticError(HAMUR_E2364, { value: JSON.stringify(config.prerender) })
  }
  return resolveUI(config, path)
}

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

function camelCase(words: string[]): string {
  const parts = words.flatMap((word) => word.split(/[^A-Za-z0-9]+/)).filter(Boolean)
  return parts.map((part, index) => (index === 0 ? part.toLowerCase() : capitalize(part))).join("")
}

interface Variant {
  path: string
  segments: Segment[]
  absent: string[]
}

const segmentName = (segment: Segment) => ("name" in segment ? segment.name : "")
const isOptional = (segment: Segment) => segment.kind === "optional" || segment.kind === "optionalCatchAll"

function documentSegment(segment: Segment): string {
  switch (segment.kind) {
    case "static":
      return segment.text
    case "mixed":
      return segment.parts.map((part) => (typeof part === "string" ? part : `{${part.param}}`)).join("")
    default:
      return `{${segment.name}}`
  }
}

function variants(routePath: string, base: string): Variant[] {
  const segments = splitPath(routePath).map((text) => parsePattern(`/${text}`, { escapes: false })[0]!)
  const optional = segments.filter(isOptional)
  const combos: Variant[] = []
  for (let mask = 0; mask < 2 ** optional.length; mask++) {
    const present = segments.filter(
      (segment) => !isOptional(segment) || (mask & (1 << optional.indexOf(segment))) !== 0,
    )
    const absent = optional.filter((_, index) => (mask & (1 << index)) === 0).map(segmentName)
    combos.push({ path: `${base}/${present.map(documentSegment).join("/")}`, segments: present, absent })
  }
  combos.sort((a, b) => a.segments.length - b.segments.length)
  const shapes = new Set<string>()
  return combos.filter((variant) => {
    const shape = variant.path.replace(/\{[^}]*\}/g, "{}")
    if (shapes.has(shape)) return false
    shapes.add(shape)
    return true
  })
}

function defaultTag(routePath: string): string | undefined {
  const statics = splitPath(routePath).map((text, index) => ({
    text,
    index,
    isStatic: !text.includes(":") && !text.startsWith("**"),
  }))
  const first = statics.find((segment) => segment.isStatic)
  if (first?.index === 0 && first.text === "api")
    return statics.find((segment) => segment.index > 0 && segment.isStatic)?.text ?? "api"
  return first?.text
}

const unescapePointer = (token: string) => token.replace(/~1/g, "/").replace(/~0/g, "~")
const escapePointer = (name: string) => name.replace(/~/g, "~0").replace(/\//g, "~1")

function rewriteRefs(value: unknown, rewrite: (ref: string) => string | undefined): unknown {
  if (Array.isArray(value)) return value.map((item) => rewriteRefs(item, rewrite))
  if (!isObject(value)) return value
  const result: JsonObject = {}
  for (const [key, child] of Object.entries(value)) {
    const replaced = key === "$ref" && typeof child === "string" ? rewrite(child) : undefined
    Object.defineProperty(result, key, {
      value: replaced ?? rewriteRefs(child, rewrite),
      enumerable: true,
      writable: true,
      configurable: true,
    })
  }
  return result
}

function hasSelfRef(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasSelfRef)
  if (!isObject(value)) return false
  return Object.entries(value).some(([key, child]) => (key === "$ref" && child === "#") || hasSelfRef(child))
}

const componentRef = (name: string) => `#/components/schemas/${escapePointer(name)}`

class Components {
  readonly schemas: JsonObject = {}

  claim(name: string, schema: unknown, reuse: boolean): string {
    const json = JSON.stringify(schema)
    for (let n = 1; ; n++) {
      const candidate = n === 1 ? name : `${name}_${n}`
      if (!Object.hasOwn(this.schemas, candidate)) {
        Object.defineProperty(this.schemas, candidate, {
          value: schema,
          enumerable: true,
          writable: true,
          configurable: true,
        })
        return candidate
      }
      if (reuse && JSON.stringify(this.schemas[candidate]) === json) return candidate
    }
  }

  place(raw: JsonObject, selfName: string): { root: JsonObject; schema: JsonObject } {
    const { $schema: _, $defs, ...rest } = raw
    const defs = isObject($defs) ? $defs : {}
    const fromDefs = (ref: string, names: Map<string, string>) => {
      const match = /^#\/\$defs\/([^/]+)(\/.*)?$/.exec(ref)
      const name = match ? names.get(unescapePointer(match[1]!)) : undefined
      return name ? `${componentRef(name)}${match![2] ?? ""}` : undefined
    }
    const defNames = Object.keys(defs)
    const candidatesOf = (name: string) => {
      const found: string[] = []
      for (let n = 1; ; n++) {
        const candidate = n === 1 ? name : `${name}_${n}`
        if (!Object.hasOwn(this.schemas, candidate)) return found
        found.push(candidate)
      }
    }
    const candidates = new Map(defNames.map((name) => [name, candidatesOf(name)]))
    const unresolved = componentRef("\0unresolved")
    const probeText = (def: unknown, assigned: Map<string, string>) =>
      JSON.stringify(
        rewriteRefs(def, (ref) => fromDefs(ref, assigned) ?? (ref.startsWith("#/$defs/") ? unresolved : undefined)),
      )
    let assigned = new Map<string, string>()
    for (const name of defNames)
      if (candidates.get(name)![0] !== undefined) assigned.set(name, candidates.get(name)![0]!)
    for (let round = 0; ; round++) {
      const next = new Map<string, string>()
      for (const name of defNames) {
        const text = probeText(defs[name], assigned)
        const match = candidates.get(name)!.find((candidate) => JSON.stringify(this.schemas[candidate]) === text)
        if (match !== undefined) next.set(name, match)
      }
      const stable = next.size === assigned.size && [...next].every(([name, match]) => assigned.get(name) === match)
      assigned = next
      if (stable) break
      if (round > defNames.length + 1) {
        assigned = new Map()
        break
      }
    }
    const reused = new Set(assigned.keys())
    const names = new Map(assigned)
    const recursive = hasSelfRef(rest) || Object.values(defs).some(hasSelfRef)
    const self = recursive ? this.claim(selfName, {}, false) : undefined
    for (const name of defNames) if (!names.has(name)) names.set(name, this.claim(name, {}, false))
    const rewrite = (ref: string) => (ref === "#" && self !== undefined ? componentRef(self) : fromDefs(ref, names))
    for (const [name, def] of Object.entries(defs))
      if (!reused.has(name)) this.schemas[names.get(name)!] = rewriteRefs(def, rewrite)
    const root = rewriteRefs(rest, rewrite) as JsonObject
    if (self === undefined) return { root, schema: root }
    this.schemas[self] = root
    return { root, schema: { $ref: componentRef(self) } }
  }
}

const VALIDATION_ERROR_SCHEMA: JsonObject = {
  type: "object",
  required: ["status", "message", "data"],
  properties: {
    status: { const: 400 },
    message: { type: "string" },
    data: {
      type: "object",
      required: ["issues"],
      properties: {
        issues: {
          type: "array",
          items: {
            type: "object",
            required: ["in", "path", "message"],
            properties: {
              in: { enum: ["params", "query", "headers", "body"] },
              path: { type: "array", items: { type: ["string", "integer"] } },
              message: { type: "string" },
            },
          },
        },
      },
    },
  },
}

interface Operation {
  method: string
  variant: Variant
  id: string
}

function convert(schema: unknown, direction: "input" | "output", label: string, part: Part): JsonObject | undefined {
  const converter = (schema as StandardJSONSchemaV1)["~standard"]?.jsonSchema
  const key = `${label} ${part}`
  if (!isObject(converter) || typeof converter[direction] !== "function") {
    warnOnce(key, diagnostic(HAMUR_W2029, { label, part, problem: "has no ~standard.jsonSchema" }))
    return undefined
  }
  try {
    const result: unknown = JSON.parse(JSON.stringify(converter[direction]({ target: "draft-2020-12" })))
    if (isObject(result)) return result
    warnOnce(
      key,
      diagnostic(HAMUR_W2029, { label, part, problem: `~standard.jsonSchema.${direction} returned no object` }),
    )
  } catch (error) {
    warnOnce(
      key,
      diagnostic(HAMUR_W2029, {
        label,
        part,
        problem: `~standard.jsonSchema.${direction} threw (${error instanceof Error ? error.message : String(error)})`,
      }),
    )
  }
  return undefined
}

function propertyParameters(schema: JsonObject, location: "query" | "header"): JsonObject[] {
  const properties = schema.properties as JsonObject
  const required = Array.isArray(schema.required) ? schema.required : []
  const parameters: JsonObject[] = []
  for (const [name, property] of Object.entries(properties)) {
    if (location === "header" && IGNORED_HEADERS.includes(name.toLowerCase())) continue
    const parameter: JsonObject = { name, in: location, required: required.includes(name) }
    if (isObject(property) && typeof property.description === "string") {
      const { description, ...rest } = property
      parameter.description = description
      parameter.schema = rest
    } else parameter.schema = property
    parameters.push(parameter)
  }
  return parameters
}

function pathParameters(variant: Variant, params: JsonObject | undefined): JsonObject[] {
  const properties = isObject(params?.properties) ? params.properties : {}
  const parameters: JsonObject[] = []
  for (const segment of variant.segments) {
    if (segment.kind === "catchAll" || segment.kind === "optionalCatchAll") {
      parameters.push({
        name: segment.name,
        in: "path",
        required: true,
        description: "the rest of the path, `/`-separated",
        schema: { type: "string" },
      })
      continue
    }
    const names =
      segment.kind === "mixed"
        ? segment.parts.flatMap((part) => (typeof part === "string" ? [] : [part.param]))
        : segment.kind === "static"
          ? []
          : [segment.name]
    for (const name of names) {
      const property = Object.hasOwn(properties, name) ? properties[name] : undefined
      parameters.push({ name, in: "path", required: true, schema: property ?? { type: "string" } })
    }
  }
  return parameters
}

function eventItemSchema(data: JsonObject): JsonObject {
  return {
    type: "object",
    required: ["data"],
    properties: {
      data: { type: "string", contentMediaType: "application/json", contentSchema: data },
      event: { type: "string" },
      id: { type: "string" },
      retry: { type: "integer", minimum: 0 },
    },
  }
}

const OPERATION_FIELDS = ["summary", "description", "externalDocs", "deprecated", "security"] as const

function withoutParts(name: string, absent: string[]): string[] {
  const parts = name.split("-")
  for (const param of absent) {
    const index = parts.lastIndexOf(param)
    if (index !== -1) parts.splice(index, 1)
  }
  return parts
}

function operationIds(
  route: LazyServerRoute,
  meta: HandlerMeta,
  methods: string[],
  routeVariants: Variant[],
  used: Map<string, number>,
): Operation[] {
  const fullest = routeVariants[routeVariants.length - 1]!
  const operations: Operation[] = []
  for (const method of methods) {
    for (const variant of routeVariants) {
      const suffix =
        variant === fullest ? "" : `Without${variant.absent.map((name) => capitalize(camelCase([name]))).join("")}`
      let id = `${meta.operationId ?? camelCase([method, ...withoutParts(route.name, variant.absent)])}${suffix}`
      const count = (used.get(id) ?? 0) + 1
      used.set(id, count)
      if (count > 1) {
        warnOnce(
          `operationId ${id} ${route.path} ${method}`,
          diagnostic(HAMUR_W2030, { id, method, path: variant.path, count }),
        )
        id = `${id}_${count}`
        used.set(id, (used.get(id) ?? 0) + 1)
      }
      operations.push({ method, variant, id })
    }
  }
  return operations
}

function routeMethods(route: LazyServerRoute, documentPath: string): string[] {
  if (route.method) return [route.method.toUpperCase()]
  warnOnce(`methods ${documentPath}`, diagnostic(HAMUR_W2031, { path: documentPath }))
  return ["GET"]
}

function mergeTags(
  used: Set<string>,
  configured: unknown,
): Array<{ name: string; [key: string]: unknown }> | undefined {
  const byName = new Map<string, { name: string; [key: string]: unknown }>()
  for (const name of used) byName.set(name, { name })
  if (Array.isArray(configured))
    for (const tag of configured)
      if (isObject(tag) && typeof tag.name === "string") byName.set(tag.name, tag as { name: string })
  if (!byName.size) return undefined
  return [...byName.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
}

interface Entry {
  meta: HandlerMeta
  options: HandlerOptions<unknown, unknown>
}

async function loadEntry(route: LazyServerRoute): Promise<Entry> {
  const fn = (await route.handler()).default
  if (!isServerFunction(fn)) throw new DiagnosticError(HAMUR_E2105, { name: route.file ?? route.path })
  const options = functionInternals(fn).options as HandlerOptions<unknown, unknown>
  return { options, meta: options.meta ?? {} }
}

type Placed = { root: JsonObject; schema: JsonObject; missing?: true } | undefined
type Place = (source: unknown, part: Part, direction: "input" | "output") => Placed

interface Projection {
  pathRoot?: JsonObject
  shared: JsonObject[]
  responses: JsonObject
  requestBody?: JsonObject
  validates: boolean
}

const validationFailed = (): JsonObject => ({
  description: "Validation failed",
  content: { "application/json": { schema: { $ref: componentRef(VALIDATION_ERROR) } } },
})

const HAMUR_ERROR_SCHEMA: JsonObject = {
  type: "object",
  required: ["status", "message"],
  properties: { status: { type: "integer" }, message: { type: "string" } },
}

const errorResponse = (description: string): JsonObject => ({
  description,
  content: { "application/json": { schema: { $ref: componentRef(HAMUR_ERROR) } } },
})

/** The types `ResourceOf<action>` holds, read from the keys of the compiled index. */
async function resourceTypes(action: string): Promise<string[]> {
  const { default: set } = await authzModules().policies()
  const prefix = `${action}|`
  const types = new Set<string>()
  for (const key of Object.keys(set.index)) if (key.startsWith(prefix)) types.add(key.slice(key.lastIndexOf("|") + 1))
  return [...types]
}

function pick(source: JsonObject, names: string[]): JsonObject {
  const result: JsonObject = {}
  for (const name of names)
    Object.defineProperty(result, name, { value: source[name], enumerable: true, writable: true, configurable: true })
  return result
}

/** The operation of a handler route is a projection of its `input` and `output`. */
function documentInput(
  options: HandlerOptions<unknown, unknown>,
  route: LazyServerRoute,
  method: string,
  place: Place,
): Projection {
  const raw = route.fn.raw
  const input = place(options.input, "input", "input")
  const shared: JsonObject[] = []
  let body: JsonObject | undefined
  if (input) {
    const owned = new Set(routeParams(route.path))
    const asQuery = raw || QUERY_METHODS.includes(method)
    if (isObject(input.root.properties)) {
      const names = Object.keys(input.root.properties).filter((name) => !owned.has(name))
      const required = (Array.isArray(input.root.required) ? input.root.required : []).filter(
        (name) => !owned.has(name),
      )
      const properties = pick(input.root.properties, names)
      if (asQuery) shared.push(...propertyParameters({ properties, required }, "query"))
      else if (names.length) {
        const { properties: _, required: __, ...rest } = input.root
        body = { ...rest, properties, ...(required.length ? { required } : {}) }
      }
    } else if (asQuery)
      shared.push({
        name: "query",
        in: "querystring",
        content: { "application/x-www-form-urlencoded": { schema: input.schema } },
      })
    else body = input.schema
  }
  const status = options.status ?? 200
  const output = raw ? undefined : place(options.output, "output", "output")
  const events = place(options.events, "events", "output")
  const content = output
    ? { "application/json": { schema: output.schema } }
    : events
      ? { "text/event-stream": { itemSchema: eventItemSchema(events.schema) } }
      : undefined
  const responses: JsonObject = {
    [status]: { description: SUCCESS_TEXT[status] ?? "Success", ...(content ? { content } : {}) },
  }
  if (input) responses["400"] = validationFailed()
  const required =
    body !== undefined && (Array.isArray(body.required) ? body.required.length > 0 : !isObject(input?.root.properties))
  return {
    pathRoot: input?.root,
    shared,
    responses,
    validates: input !== undefined,
    ...(body ? { requestBody: { required, content: { "application/json": { schema: body } } } } : {}),
  }
}

/** The OpenAPI 3.2 document of a route list, built fresh on each call. */
export async function getOpenAPIDocument({
  routes,
  baseURL = "/",
  config = {},
}: GetOpenAPIDocumentOptions): Promise<OpenAPIDocument> {
  checkConfig(config)
  const entries = await Promise.all(routes.map(loadEntry))
  const base = baseURL.replace(/\/+$/, "")
  const components = new Components()
  const paths: Record<string, Record<string, unknown>> = {}
  const usedTags = new Set<string>()
  const usedIds = new Map<string, number>()
  let validates = false
  let authorizes = false
  const resources = new Map<string, string[]>()
  for (const { options } of entries) {
    const action = options.authorize?.action
    if (action !== undefined && !resources.has(action)) resources.set(action, await resourceTypes(action))
  }

  routes.forEach((route, index) => {
    const entry = entries[index]!
    const meta = entry.meta
    if (meta.hidden || route.fn.websocket || route.fn.jsonRpc || route.fn.mcp) return
    const routeVariants = variants(route.path, base)
    const fullest = routeVariants[routeVariants.length - 1]!
    checkHandlerRoute(route, entry.options.input)
    const methods = routeMethods(route, fullest.path)
    const label = `${methods.join(",")} ${fullest.path}`
    const operations = operationIds(route, meta, methods, routeVariants, usedIds)
    const selfPrefix = capitalize(operations[operations.length - 1]!.id)

    const placed = (
      source: unknown,
      part: Part,
      direction: "input" | "output",
    ): { root: JsonObject; schema: JsonObject; missing?: true } | undefined => {
      if (!source) return undefined
      const json = convert(source, direction, label, part)
      return json ? components.place(json, `${selfPrefix}${PART_NAMES[part]}`) : { root: {}, schema: {}, missing: true }
    }
    const projection = documentInput(entry.options, route, methods[0]!, placed)
    if (projection.validates) validates = true
    const { pathRoot, shared, responses } = projection
    const authorize = entry.options.authorize
    if (authorize) {
      authorizes = true
      responses["401"] = errorResponse("Unauthorized")
      if (authorize.denyStatus !== 404) responses["403"] = errorResponse("Forbidden")
      responses["404"] = errorResponse("Not Found")
    }
    Object.assign(responses, meta.responses)
    const requestBody = meta.requestBody ?? projection.requestBody
    const tags = meta.tags ?? [defaultTag(route.path)].filter((tag) => tag !== undefined)
    for (const tag of tags) usedTags.add(tag)

    for (const { method, variant, id } of operations) {
      const operation: JsonObject = {}
      if (tags.length) operation.tags = tags
      for (const field of OPERATION_FIELDS) if (meta[field] !== undefined) operation[field] = meta[field]
      operation.operationId = id
      const parameters = [...pathParameters(variant, pathRoot), ...shared]
      if (parameters.length) operation.parameters = parameters
      if (requestBody) operation.requestBody = requestBody
      operation.responses = responses
      if (authorize)
        operation["x-hamur-authorize"] = { action: authorize.action, resource: resources.get(authorize.action) }
      for (const key of Object.keys(meta)) if (key.startsWith("x-")) operation[key] = meta[key as `x-${string}`]
      const item = (paths[variant.path] ??= {})
      if (FIXED_METHODS.includes(method)) {
        item[method.toLowerCase()] ??= operation
      } else {
        const extra = (item.additionalOperations ??= {}) as JsonObject
        extra[method] ??= operation
      }
    }
  })

  if (validates) components.schemas[VALIDATION_ERROR] ??= VALIDATION_ERROR_SCHEMA
  if (authorizes) components.schemas[HAMUR_ERROR] ??= HAMUR_ERROR_SCHEMA
  const {
    path: _,
    ui: __,
    prerender: ___,
    info,
    servers,
    components: configComponents,
    tags: configTags,
    ...rest
  } = config
  const document: OpenAPIDocument = {
    openapi: "3.2.0",
    info: { title: "Hamur app", version: "0.0.0", ...info },
    ...(servers === undefined ? {} : { servers }),
    paths,
  }
  const configured = isObject(configComponents) ? configComponents : {}
  const schemas = { ...components.schemas, ...(isObject(configured.schemas) ? configured.schemas : {}) }
  const merged: Record<string, Record<string, unknown>> = { ...(configured as Record<string, Record<string, unknown>>) }
  if (Object.keys(schemas).length) merged.schemas = schemas
  if (Object.keys(merged).length) document.components = merged
  const tags = mergeTags(usedTags, configTags)
  if (tags) document.tags = tags
  return Object.assign(document, rest)
}

export interface OpenAPIServer {
  path: string
  /** The API reference page, when `ui` is set. */
  ui?: { provider: OpenAPIUIProvider; path: string; serve(event: HamurEvent, baseURL: string): Response }
  serve(event: HamurEvent, routes: LazyServerRoute[], baseURL: string): Promise<Response>
}

/** Serves the document at `config.path`, built once on the first request and cached, and the reference page at `config.ui.path`. */
export function createOpenAPI(config: OpenAPIConfig = {}): OpenAPIServer {
  const ui = checkConfig(config)
  const path = config.path ?? DEFAULT_PATH
  let body: Promise<string> | undefined
  return {
    path,
    ...(ui
      ? {
          ui: {
            provider: ui.provider,
            path: ui.path,
            serve(event, baseURL) {
              const nonce = requestNonce(event) ?? createNonce()
              const page = openAPIUIPage({
                provider: ui.provider,
                title: config.info?.title ?? "Hamur app",
                documentURL: `${baseURL.replace(/\/+$/, "")}${path}`,
                nonce,
              })
              const response = new Response(event.method === "HEAD" ? null : page, {
                headers: { "content-type": HTML_TYPE, "content-security-policy": openAPIUIPolicy(nonce) },
              })
              return markNonce(toResponse(response, event))
            },
          },
        }
      : {}),
    async serve(event, routes, baseURL) {
      if (!body) {
        const pending = getOpenAPIDocument({ routes, baseURL, config }).then((document) => JSON.stringify(document))
        pending.catch(() => {
          if (body === pending) body = undefined
        })
        body = pending
      }
      const json = await body
      return toResponse(
        new Response(event.method === "HEAD" ? null : json, { headers: { "content-type": JSON_TYPE } }),
        event,
      )
    },
  }
}
