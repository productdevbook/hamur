/**
 * The hints an agent reads about a tool; Hamur enforces nothing by them.
 * @experimental experimental.webmcp, experimental.mcp
 */
export interface ToolAnnotations {
  title?: string
  readOnlyHint?: boolean
  destructiveHint?: boolean
  idempotentHint?: boolean
  openWorldHint?: boolean
}

export const TOOL_ANNOTATION_KEYS = [
  "title",
  "readOnlyHint",
  "destructiveHint",
  "idempotentHint",
  "openWorldHint",
] as const
