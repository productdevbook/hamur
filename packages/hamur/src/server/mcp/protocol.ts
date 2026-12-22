import type { Handler } from "../../app/server-function.ts"
import type { ToolAnnotations } from "../../shared/tool-annotations.ts"

/**
 * The MCP revisions an endpoint answers, newest first: the modern era, then the last legacy one.
 * @experimental experimental.mcp
 */
export const MCP_PROTOCOL_VERSIONS = ["2026-07-28", "2025-11-25"] as const

/**
 * One resource, read by a handler; a `uriTemplate`'s variables are the handler's input.
 * @experimental experimental.mcp
 */
export type McpResource = ({ uri: string; uriTemplate?: never } | { uriTemplate: string; uri?: never }) & {
  mimeType?: string
  handler: Handler<any, any>
}

/**
 * The content of a prompt message.
 * @experimental experimental.mcp
 */
export type McpContent = { type: "text"; text: string } | { type: "image" | "audio"; data: string; mimeType: string }

/**
 * A message a prompt handler may return; a string `content` is text.
 * @experimental experimental.mcp
 */
export interface McpPromptMessage {
  role: "user" | "assistant"
  content: string | McpContent
}

/**
 * The RFC 9728 metadata the endpoint serves.
 * @experimental experimental.mcp
 */
export interface McpResourceMetadata {
  authorizationServers: string[]
  scopesSupported?: string[]
}

/**
 * A prompt is a handler that answers a string or messages.
 * @experimental experimental.mcp
 */
export type McpPromptHandler = Handler<any, string | McpPromptMessage[]>

/** @experimental experimental.mcp */
type InputOf<H> = H extends (...args: infer A) => unknown ? Exclude<A[0], undefined> : never
/**
 * Mapped, so an interface input gets the implicit index signature a type literal has.
 * @experimental experimental.mcp
 */
type PromptInput<H> = unknown extends InputOf<H> ? unknown : { [K in keyof InputOf<H>]: InputOf<H>[K] }

/**
 * `H` when its input's fields are strings (or it takes no input), else `never`, so `tsc -b` refuses the prompt.
 * @experimental experimental.mcp
 */
export type McpPromptChecked<H> =
  unknown extends PromptInput<H> ? H : PromptInput<H> extends Record<string, string | undefined> ? H : never

/**
 * The `mcp` key of `defineHandler`.
 * @experimental experimental.mcp
 */
export interface McpEndpoint<P extends Record<string, McpPromptHandler> = Record<string, McpPromptHandler>> {
  /** Each a handler made with `defineHandler`, or `{ handler, annotations }`; the key is the tool's name. */
  tools?: Record<string, Handler<any, any> | { handler: Handler<any, any>; annotations?: ToolAnnotations }>
  /** The key is the resource's name. */
  resources?: Record<string, McpResource>
  /** Handlers whose input fields are strings; the key is the prompt's name. */
  prompts?: P & { [K in keyof P]: McpPromptChecked<P[K]> }
  /** What `server/discover` and `initialize` answer as `instructions`. */
  instructions?: string
  /** Serves `/.well-known/oauth-protected-resource<baseURL><route>` and names it in a 401's `WWW-Authenticate`. */
  resourceMetadata?: McpResourceMetadata
}
