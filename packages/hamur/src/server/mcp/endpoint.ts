import { isActionFailure, issuePath } from "../../app/action.ts"
import { createError, isHamurError, statusText } from "../../app/error.ts"
import type { Handler } from "../../app/server-function.ts"
import { checkJsonValue } from "../../runtime/function-route.ts"
import {
  callInProcess,
  functionInternals,
  isStreamResult,
  nameListedHandler,
  setMcpEndpoint,
  type HandlerContext,
  type HandlerOptions,
  type McpHandlerOptions,
} from "../../runtime/function.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2091 } from "../../shared/diagnostics/server/HAMUR_E2091.ts"
import { HAMUR_E2092 } from "../../shared/diagnostics/server/HAMUR_E2092.ts"
import { HAMUR_E2093 } from "../../shared/diagnostics/server/HAMUR_E2093.ts"
import { HAMUR_E2600 } from "../../shared/diagnostics/server/HAMUR_E2600.ts"
import { HAMUR_E2601 } from "../../shared/diagnostics/server/HAMUR_E2601.ts"
import { HAMUR_E2602 } from "../../shared/diagnostics/server/HAMUR_E2602.ts"
import { HAMUR_E2604 } from "../../shared/diagnostics/server/HAMUR_E2604.ts"
import { HAMUR_E2605 } from "../../shared/diagnostics/server/HAMUR_E2605.ts"
import { HAMUR_E2607 } from "../../shared/diagnostics/server/HAMUR_E2607.ts"
import { HAMUR_E2608 } from "../../shared/diagnostics/server/HAMUR_E2608.ts"
import { HAMUR_E2609 } from "../../shared/diagnostics/server/HAMUR_E2609.ts"
import { HAMUR_E1084 } from "../../shared/diagnostics/build/HAMUR_E1084.ts"
import { HAMUR_E2610 } from "../../shared/diagnostics/server/HAMUR_E2610.ts"
import { HAMUR_E2611 } from "../../shared/diagnostics/server/HAMUR_E2611.ts"
import { HAMUR_E2612 } from "../../shared/diagnostics/server/HAMUR_E2612.ts"
import { HAMUR_E2613 } from "../../shared/diagnostics/server/HAMUR_E2613.ts"
import { HAMUR_E2614 } from "../../shared/diagnostics/server/HAMUR_E2614.ts"
import { HAMUR_E2615 } from "../../shared/diagnostics/server/HAMUR_E2615.ts"
import { HAMUR_E2616 } from "../../shared/diagnostics/server/HAMUR_E2616.ts"
import { TOOL_ANNOTATION_KEYS, type ToolAnnotations } from "../../shared/tool-annotations.ts"
import { eventInternals, reportError, useLogger, type HamurEvent } from "../event.ts"
import { INTERNAL_ERROR, INVALID_PARAMS, readBodyText } from "../json-rpc.ts"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "../standard-schema.ts"
import { taintCheck } from "../taint.ts"
import { sameRequestOrigin } from "../origin.ts"
import { listedRequestHost } from "../utils.ts"
import {
  answerMcpRequest,
  cacheable,
  isObject,
  McpRefusal as Refusal,
  unpaged,
  type JsonObject,
  type McpParamHeader as ParamHeader,
  type McpServer,
  type McpServerTool,
  type McpToolValue,
} from "./answer.ts"
import type { McpEndpoint } from "./protocol.ts"
import {
  isDynamicRoute,
  matchUriTemplate,
  metadataRouteError,
  parseUriTemplate,
  resourceMetadataError,
  type UriTemplate,
} from "./rules.ts"

interface McpTool {
  name: string
  fn: Handler<unknown, unknown>
  title?: string
  description: string
  inputSchema: JsonObject
  hasInput: boolean
  outputSchema?: JsonObject
  annotations?: ToolAnnotations
  headers: ParamHeader[]
}

interface McpListed {
  name: string
  fn: Handler<unknown, unknown>
  title?: string
  description?: string
}

interface McpResourceEntry extends McpListed {
  uri?: string
  uriTemplate?: string
  template?: UriTemplate
  mimeType?: string
}

interface McpPromptEntry extends McpListed {
  arguments: JsonObject[]
}

interface Endpoint {
  tools?: Map<string, McpTool>
  resources?: McpResourceEntry[]
  prompts?: Map<string, McpPromptEntry>
  instructions?: string
}

const JSON_TYPE = "application/json"
const ANSWER_KEYS = [
  "handler",
  "input",
  "output",
  "raw",
  "status",
  "events",
  "cache",
  "prerender",
  "batch",
  "live",
  "jsonRpc",
  "websocket",
]
const TOOL_REFUSED = ["route", "raw", "websocket", "batch", "live", "jsonRpc", "mcp"]
const TOOL_NAME = /^[A-Za-z0-9_.-]{1,128}$/
const HTTP_TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/
const HEADER_TYPES = new Set(["string", "integer", "boolean"])
const LOOPBACK = /^(?:localhost|.+\.localhost|127(?:\.\d{1,3}){3}|::1)$/

const isDev = (import.meta as { dev?: boolean }).dev === true
const given = (value: unknown) => value !== undefined && value !== false
const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))
const pointerKey = (key: string) => key.replaceAll("~", "~0").replaceAll("/", "~1")

let serverInfo = { name: "hamur-app", version: "0.0.0" }

/** What `#hamur/mcp` runs in a server entry whose app has an `mcp` key; `info` is the app's `package.json` name and version. */
export function installMcp(info: { name?: string; version?: string } = {}): void {
  serverInfo = { name: info.name ?? "hamur-app", version: info.version ?? "0.0.0" }
  setMcpEndpoint(mcpOptions)
}

/** The definition checks; the endpoint is a `POST` handler whose answer is the protocol's. */
function mcpOptions(options: McpHandlerOptions): HandlerOptions<unknown, unknown, any> {
  const { route, method, mcp } = options
  const keys = options as unknown as JsonObject
  if (route === undefined) throw new DiagnosticError(HAMUR_E2093, { option: "mcp", route: "a route" })
  if (ANSWER_KEYS.some((key) => given(keys[key])))
    throw new DiagnosticError(HAMUR_E2092, {
      option: "mcp",
      others: "handler, input, output, raw, status, events, cache, prerender, batch, live, jsonRpc or websocket",
      reason: "its tools answer",
    })
  if (method !== undefined && method !== "POST")
    throw new DiagnosticError(HAMUR_E2091, { option: "mcp", method: "POST" })
  const endpoint = endpointOf(mcp)
  if (isObject(mcp) && mcp.resourceMetadata !== undefined && isDynamicRoute(route))
    throw new DiagnosticError("HAMUR_E2603", metadataRouteError(route))
  return {
    ...options,
    method: "POST",
    handler: (_: unknown, { event }: HandlerContext) => answerMcp(event, endpoint),
  } as unknown as HandlerOptions<unknown, unknown, any>
}

function endpointOf(mcp: McpEndpoint): Endpoint {
  if (!isObject(mcp))
    throw new DiagnosticError(HAMUR_E2602, {
      option: "mcp",
      kind: "an object of tools, resources, prompts, instructions and resourceMetadata",
    })
  const { tools, resources, prompts, instructions, resourceMetadata } = mcp
  if (instructions !== undefined && typeof instructions !== "string")
    throw new DiagnosticError(HAMUR_E2602, { option: "mcp.instructions", kind: "a string" })
  if (resourceMetadata !== undefined) {
    const wrong = resourceMetadataError(resourceMetadata)
    if (wrong) throw new DiagnosticError("HAMUR_E2603", wrong)
  }
  const endpoint: Endpoint = instructions !== undefined ? { instructions } : {}
  if (tools !== undefined) {
    if (!isObject(tools))
      throw new DiagnosticError(HAMUR_E2602, {
        option: "mcp.tools",
        kind: "an object of handlers made with defineHandler",
      })
    endpoint.tools = new Map(Object.entries(tools).map(([name, entry]) => [name, toolOf(name, entry)]))
  }
  if (resources !== undefined) {
    if (!isObject(resources))
      throw new DiagnosticError(HAMUR_E2602, {
        option: "mcp.resources",
        kind: "an object of { uri | uriTemplate, mimeType?, handler }",
      })
    endpoint.resources = resourcesOf(resources)
  }
  if (prompts !== undefined) {
    if (!isObject(prompts))
      throw new DiagnosticError(HAMUR_E2602, {
        option: "mcp.prompts",
        kind: "an object of handlers made with defineHandler",
      })
    endpoint.prompts = new Map(Object.entries(prompts).map(([name, entry]) => [name, promptOf(name, entry)]))
  }
  return endpoint
}

/** A tool, resource or prompt is a handler without a route-shaped key. */
function listedHandler(
  label: string,
  value: unknown,
): { fn: Handler<unknown, unknown>; options: HandlerOptions<unknown, unknown> & JsonObject } {
  const fn = value as Handler<unknown, unknown>
  const state = typeof fn === "function" ? functionInternals(fn) : undefined
  if (!state) throw new DiagnosticError(HAMUR_E2600, { label })
  const options = state.options as unknown as HandlerOptions<unknown, unknown> & JsonObject
  if (TOOL_REFUSED.some((key) => given(options[key]))) throw new DiagnosticError(HAMUR_E2601, { label })
  return { fn, options }
}

/** `name`, then `title` and `description` from the handler's `meta`. */
function listedOf(name: string, fn: Handler<unknown, unknown>, options: HandlerOptions<unknown, unknown>): McpListed {
  const { meta } = options
  nameListedHandler(fn, name)
  return {
    name,
    fn,
    ...(typeof meta?.summary === "string" ? { title: meta.summary } : {}),
    ...(typeof meta?.description === "string" && meta.description !== "" ? { description: meta.description } : {}),
  }
}

function resourcesOf(resources: JsonObject): McpResourceEntry[] {
  const found: McpResourceEntry[] = []
  const owners = new Map<string, string>()
  for (const [name, entry] of Object.entries(resources)) {
    const label = `mcp resource ${JSON.stringify(name)}`
    const fields: JsonObject = isObject(entry) ? entry : {}
    const { uri, uriTemplate, mimeType } = fields
    if ((uri === undefined) === (uriTemplate === undefined)) throw new DiagnosticError(HAMUR_E2604, { label })
    const { fn, options } = listedHandler(label, fields.handler)
    const key = uri !== undefined ? "uri" : "uriTemplate"
    const written = uri ?? uriTemplate
    if (typeof written !== "string") throw new DiagnosticError(HAMUR_E2605, { label, key })
    if (mimeType !== undefined && typeof mimeType !== "string")
      throw new DiagnosticError(HAMUR_E2605, { label, key: "mimeType" })
    const parsed = key === "uriTemplate" ? parseUriTemplate(written) : undefined
    if (typeof parsed === "string") throw new DiagnosticError("HAMUR_E2606", `${label}: ${parsed}`)
    const template = parsed
    const owner = owners.get(key + " " + written)
    if (owner !== undefined)
      throw new DiagnosticError(HAMUR_E2607, {
        label,
        key,
        written: JSON.stringify(written),
        owner: JSON.stringify(owner),
      })
    owners.set(key + " " + written, name)
    found.push({
      ...listedOf(name, fn, options),
      ...(template ? { uriTemplate: written, template } : { uri: written }),
      ...(mimeType !== undefined ? { mimeType } : {}),
    })
  }
  return found
}

/** One argument per property of the input's JSON Schema, each a string. */
function promptOf(name: string, entry: unknown): McpPromptEntry {
  const label = `mcp prompt ${JSON.stringify(name)}`
  const { fn, options } = listedHandler(label, entry)
  const { input } = options
  const schema: JsonObject | undefined = input === undefined ? { type: "object" } : jsonSchemaOf(input, "input", label)
  if (schema === undefined) throw new DiagnosticError(HAMUR_E2608, { label })
  if (schema.type !== "object") throw new DiagnosticError(HAMUR_E2609, { label, kind: "prompt" })
  const required = Array.isArray(schema.required) ? schema.required : []
  const properties = isObject(schema.properties) ? schema.properties : {}
  const args = Object.entries(properties).map(([argument, property]) => {
    if (!isObject(property) || property.type !== "string")
      throw new DiagnosticError(HAMUR_E2610, { label, argument: JSON.stringify(argument) })
    return {
      name: argument,
      ...(typeof property.description === "string" ? { description: property.description } : {}),
      required: required.includes(argument),
    }
  })
  return { ...listedOf(name, fn, options), arguments: args }
}

function toolOf(name: string, entry: unknown): McpTool {
  if (!TOOL_NAME.test(name)) throw new DiagnosticError(HAMUR_E1084, { name: JSON.stringify(name).slice(1, -1) })
  const label = `mcp tool ${JSON.stringify(name)}`
  const wrapped = isObject(entry) && Object.hasOwn(entry, "handler")
  const { fn, options } = listedHandler(label, wrapped ? (entry as { handler: unknown }).handler : entry)
  const { meta, input, output, method } = options
  if (typeof meta?.description !== "string" || meta.description === "")
    throw new DiagnosticError(HAMUR_E2611, { label })
  const inputSchema = input === undefined ? { type: "object" } : jsonSchemaOf(input, "input", label)
  if (inputSchema === undefined) throw new DiagnosticError(HAMUR_E2608, { label })
  if (inputSchema.type !== "object") throw new DiagnosticError(HAMUR_E2609, { label, kind: "tool" })
  const outputSchema = output === undefined ? undefined : jsonSchemaOf(output, "output", label)
  const annotations =
    (wrapped ? annotationsOf((entry as { annotations?: unknown }).annotations, label) : undefined) ??
    derivedAnnotations(method)
  nameListedHandler(fn, name)
  return {
    name,
    fn,
    ...(typeof meta.summary === "string" ? { title: meta.summary } : {}),
    description: meta.description,
    inputSchema,
    hasInput: input !== undefined,
    ...(outputSchema ? { outputSchema } : {}),
    ...(annotations ? { annotations } : {}),
    headers: paramHeaders(inputSchema, label),
  }
}

/** The schema converter, taken once at definition; `undefined` for a schema without one. */
function jsonSchemaOf(schema: StandardSchemaV1, direction: "input" | "output", label: string): JsonObject | undefined {
  const converter = (schema as unknown as StandardJSONSchemaV1)["~standard"]?.jsonSchema
  if (!isObject(converter) || typeof converter[direction] !== "function") return undefined
  const value: unknown = JSON.parse(JSON.stringify(converter[direction]({ target: "draft-2020-12" })))
  if (!isObject(value)) throw new DiagnosticError(HAMUR_E2612, { label, direction })
  return value
}

function annotationsOf(value: unknown, label: string): ToolAnnotations | undefined {
  if (value === undefined) return undefined
  if (!isObject(value)) throw new DiagnosticError(HAMUR_E2613, { label, keys: TOOL_ANNOTATION_KEYS.join(", ") })
  for (const key of Object.keys(value)) {
    if (!(TOOL_ANNOTATION_KEYS as readonly string[]).includes(key))
      throw new DiagnosticError(HAMUR_E2614, {
        label,
        key: JSON.stringify(key),
        keys: TOOL_ANNOTATION_KEYS.join(", "),
      })
  }
  return value as ToolAnnotations
}

/** The hints a handler's `method` gives. */
function derivedAnnotations(method: string | undefined): ToolAnnotations | undefined {
  if (method === "GET" || method === "HEAD" || method === "QUERY") return { readOnlyHint: true }
  if (method === "PUT") return { idempotentHint: true }
  if (method === "DELETE") return { destructiveHint: true, idempotentHint: true }
  return undefined
}

/** Every `x-mcp-header` of the input schema, checked by the rules of MCP 2026-07-28. */
function paramHeaders(schema: JsonObject, label: string): ParamHeader[] {
  const found: ParamHeader[] = []
  const names = new Set<string>()
  const check = (node: JsonObject, pointer: string, path: string[] | undefined) => {
    const value = node["x-mcp-header"]
    const invalid = (reason: string): never => {
      throw new DiagnosticError(HAMUR_E2615, {
        label,
        value: JSON.stringify(value),
        pointer: pointer || "/",
        reason,
      })
    }
    if (typeof value !== "string" || !HTTP_TOKEN.test(value)) invalid("the name must be an HTTP token")
    if (path === undefined || path.length === 0) invalid("it must be reached from the root through properties only")
    const types = (Array.isArray(node.type) ? node.type : [node.type]).filter((type) => type !== "null")
    if (types.length !== 1 || !HEADER_TYPES.has(types[0] as string))
      invalid("the property must be a string, integer or boolean")
    const key = (value as string).toLowerCase()
    if (names.has(key)) invalid("the name is used twice (names compare without case)")
    names.add(key)
    found.push({ name: value as string, path: path! })
  }
  const visit = (node: unknown, pointer: string, path: string[] | undefined) => {
    if (Array.isArray(node)) {
      node.forEach((item, index) => visit(item, pointer + "/" + index, undefined))
      return
    }
    if (!isObject(node)) return
    if (Object.hasOwn(node, "x-mcp-header")) check(node, pointer, path)
    for (const [key, value] of Object.entries(node)) {
      if (key === "properties" && isObject(value)) {
        for (const [property, child] of Object.entries(value))
          visit(child, pointer + "/properties/" + pointerKey(property), path && [...path, property])
      } else visit(value, pointer + "/" + pointerKey(key), undefined)
    }
  }
  visit(schema, "", [])
  return found
}

/**
 * An entry of `server.originCheck.allow`, or the request's own host (`sameRequestOrigin`). Without
 * `app.origin` the request's host is what the client sent, which a DNS rebinding page shares, so that host must also be a
 * loopback name or one `server.allowedHosts` lists.
 */
function allowedOrigin(event: HamurEvent, origin: string): boolean {
  const state = eventInternals(event)
  if (state.originAllow?.includes(origin)) return true
  if (!sameRequestOrigin(event, origin)) return false
  if (state.origin) return true
  const name = new URL(origin).hostname.toLowerCase().replace(/^\[(.*)\]$/, "$1")
  return LOOPBACK.test(name) || listedRequestHost(event, name)
}

const listedFields = (entry: McpListed) => ({
  name: entry.name,
  ...(entry.title !== undefined ? { title: entry.title } : {}),
  ...(entry.description !== undefined ? { description: entry.description } : {}),
})
const mimeField = (entry: McpResourceEntry) => (entry.mimeType !== undefined ? { mimeType: entry.mimeType } : {})

/** The app's endpoint as the protocol code serves it, for one request. */
function serverOf(event: HamurEvent, endpoint: Endpoint): McpServer {
  const tools = endpoint.tools && new Map([...endpoint.tools].map(([name, tool]) => [name, appTool(event, tool)]))
  return {
    info: { ...serverInfo },
    dev: isDev,
    ...(endpoint.instructions !== undefined ? { instructions: endpoint.instructions } : {}),
    ...(tools ? { tools } : {}),
    capabilities: { ...(endpoint.resources ? { resources: {} } : {}), ...(endpoint.prompts ? { prompts: {} } : {}) },
    method: (method, params) => otherMethod(event, endpoint, method, params),
  }
}

function answerMcp(event: HamurEvent, endpoint: Endpoint): Promise<Response> {
  const server = serverOf(event, endpoint)
  return answerMcpRequest(server, {
    request: event.request,
    body: () => readBodyText(event),
    refuse: (status, headers, message) => {
      for (const [name, value] of Object.entries(headers)) event.response.headers.set(name, value)
      throw createError({ status, ...(message !== undefined ? { message } : {}) })
    },
    allowOrigin: (origin) => allowedOrigin(event, origin),
    checkResult: (result, method) => checkJsonValue(result, "result", "mcp " + method, taintCheck(event, isDev)),
    report: (error) => reportError(event, error, "function"),
  })
}

async function otherMethod(
  event: HamurEvent,
  endpoint: Endpoint,
  method: string,
  params: JsonObject,
): Promise<JsonObject | undefined> {
  const resources = endpoint.resources ?? []
  if (method === "resources/list") {
    unpaged(params)
    return {
      resources: resources.flatMap((entry) =>
        entry.uri !== undefined ? [{ uri: entry.uri, ...listedFields(entry), ...mimeField(entry) }] : [],
      ),
      ...cacheable(isDev),
    }
  }
  if (method === "resources/templates/list") {
    unpaged(params)
    return {
      resourceTemplates: resources.flatMap((entry) =>
        entry.uriTemplate !== undefined
          ? [{ uriTemplate: entry.uriTemplate, ...listedFields(entry), ...mimeField(entry) }]
          : [],
      ),
      ...cacheable(isDev),
    }
  }
  if (method === "resources/read")
    return { ...(await readResource(event, resources, params)), ttlMs: 0, cacheScope: "private" }
  if (method === "prompts/list") {
    unpaged(params)
    return {
      prompts: [...(endpoint.prompts?.values() ?? [])].map((prompt) => ({
        ...listedFields(prompt),
        arguments: prompt.arguments,
      })),
      ...cacheable(isDev),
    }
  }
  if (method === "prompts/get") return getPrompt(event, endpoint, params)
  return undefined
}

/** A handler as a tool of the protocol code; it answers in the request's own context. */
function appTool(event: HamurEvent, tool: McpTool): McpServerTool {
  return {
    name: tool.name,
    ...(tool.title !== undefined ? { title: tool.title } : {}),
    description: tool.description,
    inputSchema: tool.inputSchema,
    ...(tool.outputSchema ? { outputSchema: tool.outputSchema } : {}),
    ...(tool.annotations ? { annotations: tool.annotations } : {}),
    headers: tool.headers,
    async call(args) {
      if (!tool.hasInput && args !== undefined && !isObject(args)) return { error: "arguments must be an object" }
      const outcome = await callInProcess(tool.fn, args, event)
      if (!("value" in outcome)) return { error: thrownText(outcome.raw, outcome.shown, outcome.refusedInput) }
      return toolValue(event, tool, outcome.value)
    },
  }
}

const issuesOf = (raw: { data?: unknown }) =>
  (raw.data as { issues?: readonly StandardSchemaV1.Issue[] } | undefined)?.issues ?? []

function issueLines(issues: readonly StandardSchemaV1.Issue[]): string[] {
  return issues.map(({ path, message }) => {
    const at = issuePath(path).join(".")
    return at === "" ? message : at + ": " + message
  })
}

/** Input issues one per line, a `HamurError` below 500 its message, anything else masked as a handler error is. */
function thrownText(raw: unknown, shown: unknown, refusedInput: boolean): string {
  if (refusedInput && isHamurError(raw)) {
    const issues = issuesOf(raw)
    return issues.length ? issueLines(issues).join("\n") : raw.message
  }
  if (isActionFailure(raw)) return statusText(raw.status)
  if (isHamurError(raw) && raw.status < 500) return (isHamurError(shown) ? shown : raw).message
  return isDev ? errorMessage(raw) : "Internal error"
}

function base64(bytes: Uint8Array): string {
  let text = ""
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return btoa(text)
}

/** What a tool's value answers. */
async function toolValue(event: HamurEvent, tool: McpTool, value: unknown): Promise<McpToolValue> {
  if (isActionFailure(value)) return { error: statusText(value.status) }
  if (value instanceof Response || isStreamResult(value))
    return { error: `Tool ${JSON.stringify(tool.name)} returned a stream; an MCP tool answers one result` }
  if (typeof value === "string") return { text: value }
  if (value instanceof Blob && /^(image|audio)\//.test(value.type)) {
    return {
      media: {
        type: value.type.startsWith("image/") ? "image" : "audio",
        data: base64(new Uint8Array(await value.arrayBuffer())),
        mimeType: value.type,
      },
    }
  }
  const json = value === undefined ? null : value
  checkJsonValue(json, "content", "mcp tool " + JSON.stringify(tool.name), taintCheck(event, isDev))
  return { json }
}

/**
 * What a resource or prompt handler's throw answers: input issues `-32602`, a 404 `missing` when given, another
 * `HamurError` below 500 (or `fail()`) its status as the code, anything else `-32603`, masked; `callInProcess` reported it.
 */
function handlerRefusal(
  raw: unknown,
  shown: unknown,
  refusedInput: boolean,
  label: string,
  missing?: () => Refusal,
): Refusal {
  if (refusedInput && isHamurError(raw)) {
    const issues = issuesOf(raw)
    const lines = issues.length ? issueLines(issues) : [raw.message]
    const message = "Invalid arguments for " + label + (label.startsWith("prompt") ? ": " + lines.join("; ") : "")
    return new Refusal(200, INVALID_PARAMS, message, {
      issues: issues.length
        ? issues.map(({ path, message: text }) => ({ path: issuePath(path), message: text }))
        : [{ path: [], message: raw.message }],
    })
  }
  if (isActionFailure(raw)) return new Refusal(200, raw.status, statusText(raw.status), { status: raw.status })
  if (isHamurError(raw) && raw.status < 500) {
    if (raw.status === 404 && missing) return missing()
    const error = isHamurError(shown) ? shown : raw
    return new Refusal(200, error.status, error.message, { status: error.status })
  }
  return new Refusal(200, INTERNAL_ERROR, isDev ? errorMessage(raw) : "Internal error")
}

/** An exact `uri` first, then the templates in written order. */
function resourceFor(
  resources: McpResourceEntry[],
  uri: string,
): { entry: McpResourceEntry; input: Record<string, string> | undefined } | undefined {
  const exact = resources.find((entry) => entry.uri === uri)
  if (exact) return { entry: exact, input: undefined }
  for (const entry of resources) {
    const values = entry.template ? matchUriTemplate(entry.template, uri) : undefined
    if (values) return { entry, input: values }
  }
  return undefined
}

async function readResource(event: HamurEvent, resources: McpResourceEntry[], params: JsonObject): Promise<JsonObject> {
  const { uri } = params
  const missing = () => new Refusal(200, INVALID_PARAMS, "Resource not found: " + String(uri), { uri })
  const found = typeof uri === "string" ? resourceFor(resources, uri) : undefined
  if (!found) throw missing()
  const { entry } = found
  const label = "resource " + JSON.stringify(entry.name)
  const outcome = await callInProcess(entry.fn, found.input, event)
  if (!("value" in outcome)) throw handlerRefusal(outcome.raw, outcome.shown, outcome.refusedInput, label, missing)
  const { value } = outcome
  if (isActionFailure(value)) throw handlerRefusal(value, value, false, label)
  return { contents: [await resourceContent(event, entry, uri as string, value)] }
}

/** A string is text, bytes are `blob`, any other value JSON text. */
async function resourceContent(
  event: HamurEvent,
  entry: McpResourceEntry,
  uri: string,
  value: unknown,
): Promise<JsonObject> {
  if (value instanceof Response || isStreamResult(value) || value instanceof ReadableStream)
    throw new DiagnosticError(HAMUR_E2616, { name: JSON.stringify(entry.name) })
  if (typeof value === "string") return { uri, mimeType: entry.mimeType ?? "text/plain", text: value }
  if (value instanceof Blob)
    return {
      uri,
      mimeType: entry.mimeType ?? (value.type || "application/octet-stream"),
      blob: base64(new Uint8Array(await value.arrayBuffer())),
    }
  if (value instanceof Uint8Array)
    return { uri, mimeType: entry.mimeType ?? "application/octet-stream", blob: base64(value) }
  const json = value === undefined ? null : value
  checkJsonValue(json, "contents", "mcp resource " + JSON.stringify(entry.name), taintCheck(event, isDev))
  return { uri, mimeType: entry.mimeType ?? JSON_TYPE, text: JSON.stringify(json) }
}

async function getPrompt(event: HamurEvent, endpoint: Endpoint, params: JsonObject): Promise<JsonObject> {
  const { name } = params
  const prompt = typeof name === "string" ? endpoint.prompts?.get(name) : undefined
  if (!prompt) throw new Refusal(200, INVALID_PARAMS, "Unknown prompt: " + String(name))
  const label = "prompt " + JSON.stringify(prompt.name)
  const outcome = await callInProcess(prompt.fn, params.arguments, event)
  if (!("value" in outcome)) throw handlerRefusal(outcome.raw, outcome.shown, outcome.refusedInput, label)
  const { value } = outcome
  if (isActionFailure(value)) throw handlerRefusal(value, value, false, label)
  const messages = promptMessages(value)
  if (!messages) {
    const message = "mcp " + label + " returned neither a string nor messages"
    warnOnce(message)
    throw new Refusal(200, INTERNAL_ERROR, isDev ? message : "Internal error")
  }
  return { ...(prompt.description !== undefined ? { description: prompt.description } : {}), messages }
}

const warned = new Set<string>()

function warnOnce(message: string): void {
  if (warned.has(message)) return
  warned.add(message)
  useLogger().child({ name: "hamur" }).warn(message)
}

function contentOf(value: unknown): JsonObject | undefined {
  if (typeof value === "string") return { type: "text", text: value }
  if (!isObject(value)) return undefined
  if (value.type === "text" && typeof value.text === "string") return { type: "text", text: value.text }
  if (
    (value.type === "image" || value.type === "audio") &&
    typeof value.data === "string" &&
    typeof value.mimeType === "string"
  )
    return { type: value.type, data: value.data, mimeType: value.mimeType }
  return undefined
}

/** A string is one user message; an array of `McpPromptMessage` is the messages; anything else `undefined`. */
function promptMessages(value: unknown): JsonObject[] | undefined {
  if (typeof value === "string") return [{ role: "user", content: { type: "text", text: value } }]
  if (!Array.isArray(value)) return undefined
  const messages: JsonObject[] = []
  for (const message of value) {
    if (!isObject(message) || (message.role !== "user" && message.role !== "assistant")) return undefined
    const content = contentOf(message.content)
    if (!content) return undefined
    messages.push({ role: message.role, content })
  }
  return messages
}
