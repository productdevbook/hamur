import type { ToolAnnotations } from "../../shared/tool-annotations.ts"
import {
  INTERNAL_ERROR,
  INVALID_PARAMS,
  INVALID_REQUEST,
  METHOD_NOT_FOUND,
  PARSE_ERROR,
  readJsonRpcMessage,
  type JsonRpcId,
} from "../json-rpc.ts"
import { MCP_PROTOCOL_VERSIONS } from "./protocol.ts"

export type JsonObject = Record<string, unknown>

export type McpEra = "modern" | "legacy"

/** A property of a tool's input that a modern client mirrors into `Mcp-Param-<name>`. */
export interface McpParamHeader {
  name: string
  path: string[]
}

/** What a tool's call answers: an error line, text, an image or audio, or a JSON value. */
export type McpToolValue =
  | { error: string }
  | { text: string }
  | { media: { type: "image" | "audio"; data: string; mimeType: string } }
  | { json: unknown }

/** One tool of an endpoint, whatever answers it. */
export interface McpServerTool {
  name: string
  title?: string
  description: string
  inputSchema: JsonObject
  outputSchema?: JsonObject
  annotations?: ToolAnnotations
  headers?: McpParamHeader[]
  call(input: unknown, signal: AbortSignal): Promise<McpToolValue>
}

/** What an endpoint serves: its tools, and for the app's endpoint the methods of resources and prompts. */
export interface McpServer {
  info: { name: string; version: string }
  instructions?: string
  /** `hamur dev`: lists are never cached (`ttlMs: 0`) and an internal error shows its message. */
  dev: boolean
  tools?: ReadonlyMap<string, McpServerTool>
  capabilities?: JsonObject
  /** A method the protocol code does not answer itself; `undefined` is "Method not found". */
  method?(name: string, params: JsonObject, era: McpEra): Promise<JsonObject | undefined>
}

/** What answers around the protocol: the body, the HTTP refusals, the Origin check and what happens to a thrown error. */
export interface McpHost {
  request: Request
  body(): Promise<string>
  /** 405, 415 or 406 with these headers; the app's endpoint throws its own error answer instead of returning. */
  refuse(status: number, headers: Record<string, string>, message?: string): Response
  /** Without it no Origin is checked. */
  allowOrigin?(origin: string): boolean
  /** Throws for a result that is not a JSON value. */
  checkResult?(result: unknown, method: string): void
  report(error: unknown): Promise<void>
}

/** An answer the checks give instead of a result: its HTTP status and its JSON-RPC error. */
export class McpRefusal {
  readonly status: number
  readonly code: number
  readonly message: string
  readonly data?: unknown
  constructor(status: number, code: number, message: string, data?: unknown) {
    this.status = status
    this.code = code
    this.message = message
    this.data = data
  }
}

const LEGACY = MCP_PROTOCOL_VERSIONS[1]
const HEADER_MISMATCH = -32020
const UNSUPPORTED_VERSION = -32022
const VERSION_KEY = "io.modelcontextprotocol/protocolVersion"
const CAPABILITIES_KEY = "io.modelcontextprotocol/clientCapabilities"
const SERVER_INFO_KEY = "io.modelcontextprotocol/serverInfo"
const JSON_TYPE = "application/json"
const LIST_TTL = 300_000
const SENTINEL = /^=\?base64\?([\s\S]*)\?=$/
const INTEGER_TEXT = /^-?\d+$/

export const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

const answer = (status: number, body: JsonObject) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": JSON_TYPE } })
const errorBody = (id: JsonRpcId | undefined, code: number, message: string, data?: unknown): JsonObject => ({
  jsonrpc: "2.0",
  ...(id === undefined || id === null ? {} : { id }),
  error: { code, message, ...(data !== undefined ? { data } : {}) },
})
const mismatch = (header: string, sent: string, body: unknown) =>
  new McpRefusal(
    400,
    HEADER_MISMATCH,
    "Header mismatch: " + header + " header value '" + sent + "' does not match body value '" + String(body) + "'",
  )
const missing = (header: string) =>
  new McpRefusal(400, HEADER_MISMATCH, "Header mismatch: " + header + " header is missing")

/** A header value with the `=?base64?…?=` form decoded; `undefined` when that form holds no base64 of UTF-8. */
function headerText(value: string): string | undefined {
  const found = SENTINEL.exec(value)
  if (!found) return value
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(atob(found[1]!), (char) => char.charCodeAt(0)),
    )
  } catch {
    return undefined
  }
}

function acceptsJson(accept: string): boolean {
  return accept.split(",").some((range) => {
    const type = range.split(";")[0]!.trim().toLowerCase()
    return type === JSON_TYPE || type === "*/*"
  })
}

/** One stateless `POST`, checked in the order of the chapter; each check answers before the next runs. */
export async function answerMcpRequest(server: McpServer, host: McpHost): Promise<Response> {
  const { request } = host
  const { headers } = request
  if (request.method !== "POST") return host.refuse(405, { allow: "POST" })
  const origin = headers.get("origin")
  if (origin !== null && host.allowOrigin && !host.allowOrigin(origin))
    return answer(403, errorBody(undefined, INVALID_REQUEST, "Origin " + origin + " is not allowed"))
  if ((headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase() !== JSON_TYPE)
    return host.refuse(415, { "accept-post": JSON_TYPE })
  const accept = headers.get("accept")
  if (accept !== null && !acceptsJson(accept)) return host.refuse(406, {}, "MCP needs accept: application/json")
  const text = await host.body()
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return answer(400, errorBody(undefined, PARSE_ERROR, "Parse error"))
  }
  if (Array.isArray(body))
    return answer(
      400,
      errorBody(undefined, INVALID_REQUEST, "MCP has no batches: send one JSON-RPC message per request"),
    )
  const message = readJsonRpcMessage(body)
  if (message.kind === "notification" || message.kind === "response") return new Response(null, { status: 202 })
  if (message.kind === "invalid" || message.id === null)
    return answer(400, errorBody(message.id, INVALID_REQUEST, "Invalid Request"))
  const { id, method } = message
  if (Array.isArray(message.params))
    return answer(400, errorBody(id, INVALID_PARAMS, "Invalid params: params must be an object"))
  const params = isObject(message.params) ? message.params : {}
  try {
    const result = await dispatch(
      server,
      host,
      method,
      params,
      method === "initialize" ? "legacy" : checkedEra(headers, method, params),
    )
    host.checkResult?.(result, method)
    return answer(200, { jsonrpc: "2.0", id, result })
  } catch (error) {
    if (error instanceof McpRefusal) return answer(error.status, errorBody(id, error.code, error.message, error.data))
    await host.report(error)
    return answer(200, errorBody(id, INTERNAL_ERROR, server.dev ? errorMessage(error) : "Internal error"))
  }
}

/** The era of a request other than `initialize`; a legacy request needs no `Mcp-*` header, but one it sends must match. */
function checkedEra(headers: Headers, method: string, params: JsonObject): McpEra {
  const version = headers.get("mcp-protocol-version")
  if (version === null) throw missing("MCP-Protocol-Version")
  if (!(MCP_PROTOCOL_VERSIONS as readonly string[]).includes(version))
    throw new McpRefusal(400, UNSUPPORTED_VERSION, "Unsupported protocol version", {
      supported: [...MCP_PROTOCOL_VERSIONS],
      requested: version,
    })
  const meta = isObject(params._meta) ? params._meta : {}
  const stated = meta[VERSION_KEY]
  if (stated !== undefined && stated !== version) throw mismatch("MCP-Protocol-Version", version, stated)
  const era: McpEra = version === LEGACY ? "legacy" : "modern"
  if (era === "modern" && stated === undefined)
    throw new McpRefusal(400, INVALID_PARAMS, 'Invalid params: _meta["' + VERSION_KEY + '"] is required')
  if (era === "modern" && !isObject(meta[CAPABILITIES_KEY]))
    throw new McpRefusal(400, INVALID_PARAMS, 'Invalid params: _meta["' + CAPABILITIES_KEY + '"] must be an object')
  const sentMethod = headers.get("mcp-method")
  if (sentMethod === null && era === "modern") throw missing("Mcp-Method")
  if (sentMethod !== null && sentMethod !== method) throw mismatch("Mcp-Method", sentMethod, method)
  const named = method === "tools/call" || method === "resources/read" || method === "prompts/get"
  const sentName = named ? headers.get("mcp-name") : null
  if (named && sentName === null && era === "modern") throw missing("Mcp-Name")
  if (sentName !== null) {
    const name = headerText(sentName)
    if (name === undefined)
      throw new McpRefusal(400, HEADER_MISMATCH, "Header mismatch: Mcp-Name header value is not valid base64")
    const body = method === "resources/read" ? params.uri : params.name
    if (name !== body) throw mismatch("Mcp-Name", name, body)
  }
  return era
}

/** Lists are never paged, so no cursor was ever issued. */
export function unpaged(params: JsonObject): void {
  if (params.cursor !== undefined) throw new McpRefusal(200, INVALID_PARAMS, "Invalid cursor")
}

/** The `ttlMs` and `cacheScope` of a list. */
export const cacheable = (dev: boolean) => ({ ttlMs: dev ? 0 : LIST_TTL, cacheScope: "private" })

async function dispatch(
  server: McpServer,
  host: McpHost,
  method: string,
  params: JsonObject,
  era: McpEra,
): Promise<JsonObject> {
  const complete = (fields: JsonObject): JsonObject => ({
    resultType: "complete",
    ...fields,
    _meta: { [SERVER_INFO_KEY]: { ...server.info } },
  })
  const capabilities = { ...(server.tools ? { tools: {} } : {}), ...server.capabilities }
  const instructions = server.instructions !== undefined ? { instructions: server.instructions } : {}
  if (method === "initialize")
    return complete({ protocolVersion: LEGACY, capabilities, serverInfo: { ...server.info }, ...instructions })
  if (method === "server/discover" && era === "modern")
    return complete({
      supportedVersions: [...MCP_PROTOCOL_VERSIONS],
      capabilities,
      ...instructions,
      ...cacheable(server.dev),
    })
  if (method === "ping" && era === "legacy") return complete({})
  if (method === "tools/list") {
    unpaged(params)
    return complete({
      tools: [...(server.tools?.values() ?? [])].map((tool) => listedTool(tool, era)),
      ...cacheable(server.dev),
    })
  }
  if (method === "tools/call") return complete(await callTool(server, host, params, era))
  const other = await server.method?.(method, params, era)
  if (other) return complete(other)
  throw new McpRefusal(404, METHOD_NOT_FOUND, "Method not found: " + method)
}

/** A legacy answer lists an output schema only when it is an object schema, which `2025-11-25` requires. */
function listedOutput(tool: McpServerTool, era: McpEra): JsonObject | undefined {
  if (!tool.outputSchema) return undefined
  return era === "modern" || tool.outputSchema.type === "object" ? tool.outputSchema : undefined
}

function listedTool(tool: McpServerTool, era: McpEra): JsonObject {
  const outputSchema = listedOutput(tool, era)
  return {
    name: tool.name,
    ...(tool.title !== undefined ? { title: tool.title } : {}),
    description: tool.description,
    inputSchema: tool.inputSchema,
    ...(outputSchema ? { outputSchema } : {}),
    ...(tool.annotations ? { annotations: tool.annotations } : {}),
  }
}

/** Each annotated property with a value needs its `Mcp-Param-<name>` header, equal after decoding. */
function checkParamHeaders(headers: Headers, tool: McpServerTool, args: unknown, era: McpEra): void {
  for (const { name, path } of tool.headers ?? []) {
    let value: unknown = args
    for (const key of path) value = isObject(value) ? value[key] : undefined
    if (value === undefined || value === null) continue
    const header = "Mcp-Param-" + name
    const sent = headers.get(header)
    if (sent === null && era === "legacy") continue
    if (sent === null) throw missing(header)
    const text = headerText(sent)
    if (text === undefined)
      throw new McpRefusal(400, HEADER_MISMATCH, "Header mismatch: " + header + " header value is not valid base64")
    const same =
      typeof value === "number"
        ? INTEGER_TEXT.test(text) && String(value) === text
        : typeof value === "boolean"
          ? text === String(value)
          : text === value
    if (!same)
      throw mismatch(
        header,
        text,
        typeof value === "string" || typeof value === "number" || typeof value === "boolean"
          ? value
          : JSON.stringify(value),
      )
  }
}

async function callTool(server: McpServer, host: McpHost, params: JsonObject, era: McpEra): Promise<JsonObject> {
  const { name } = params
  const tool = typeof name === "string" ? server.tools?.get(name) : undefined
  if (!tool) throw new McpRefusal(200, INVALID_PARAMS, "Unknown tool: " + String(name))
  const args = params.arguments
  checkParamHeaders(host.request.headers, tool, args, era)
  const value = await tool.call(args, host.request.signal)
  if ("error" in value) return { content: [{ type: "text", text: value.error }], isError: true }
  if ("text" in value) return { content: [{ type: "text", text: value.text }] }
  if ("media" in value) return { content: [{ ...value.media }] }
  const json = value.json === undefined ? null : value.json
  const structured = listedOutput(tool, era) !== undefined && (era === "modern" || isObject(json))
  return { content: [{ type: "text", text: JSON.stringify(json) }], ...(structured ? { structuredContent: json } : {}) }
}
