import type { AppContext } from "./app.ts"
import { createError } from "./error.ts"
import type { ToolAnnotations } from "../shared/tool-annotations.ts"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "../server/standard-schema.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3074 } from "../shared/diagnostics/client/HAMUR_E3074.ts"

/** @experimental experimental.webmcp */
type JsonType = "object" | "array" | "string" | "number" | "integer" | "boolean" | "null"

/**
 * A plain JSON Schema object, written by hand and serialisable by `JSON.stringify`.
 * @experimental experimental.webmcp
 */
export type JsonSchema = {
  type?: JsonType | JsonType[]
  description?: string
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  enum?: unknown[]
  [keyword: string]: unknown
}
/** @experimental experimental.webmcp */
export type ToolInputSchema = JsonSchema & { type: "object" }

/** @experimental experimental.webmcp */
export interface ToolContext {
  /** The draft's `options.signal`: aborted when the agent cancels the call. */
  signal?: AbortSignal
  /** The page's app context (state, head, hooks, config). */
  app: AppContext
}

/**
 * The type of the input a schema gives `execute`: its output when it validates, else its input.
 * @experimental experimental.webmcp
 */
export type ToolSchemaInput<S extends StandardJSONSchemaV1> = (
  S extends { "~standard": { validate: (...args: any[]) => unknown } }
    ? StandardSchemaV1.InferOutput<S>
    : StandardJSONSchemaV1.InferInput<S>
) extends infer I extends object
  ? I
  : Record<string, unknown>

/**
 * One `app/tools/*.ts` file's default export, or one entry of a page's `tools` export: a function the browser may hand to an AI agent (WebMCP).
 * @experimental experimental.webmcp
 */
export interface ToolDefinition<I extends object = Record<string, unknown>, R = unknown> {
  name?: string
  title?: string
  description: string
  inputSchema?: ToolInputSchema
  annotations?: ToolAnnotations
  /** Origins of the agents the browser may expose the tool to (the draft's `exposedTo`). */
  exposedTo?: string[]
  execute(input: I, context: ToolContext): R | Promise<R>
}

/**
 * A tool whose `inputSchema` is a Standard JSON Schema; `defineTool` turns it into the plain schema `ToolDefinition` holds.
 * @experimental experimental.webmcp
 */
export interface SchemaToolDefinition<S extends StandardJSONSchemaV1, R = unknown> extends Omit<
  ToolDefinition,
  "inputSchema" | "execute"
> {
  inputSchema: S
  execute(input: ToolSchemaInput<S>, context: ToolContext): R | Promise<R>
}

const issuePath = (path: ReadonlyArray<PropertyKey | { key: PropertyKey }> | undefined): string =>
  (path ?? []).map((segment) => String(typeof segment === "object" ? segment.key : segment)).join(".")

/**
 * With a Standard JSON Schema as `inputSchema` the browser gets `~standard.jsonSchema.input({ target: "draft-2020-12" })` and, when the schema also has `~standard.validate`, `execute` gets the validated output.
 * @experimental experimental.webmcp
 */
export function defineTool<S extends StandardJSONSchemaV1, R = unknown>(
  tool: SchemaToolDefinition<S, R>,
): ToolDefinition<ToolSchemaInput<S>, R>
/** @experimental experimental.webmcp */
export function defineTool<I extends Record<string, unknown> = Record<string, unknown>, R = unknown>(
  tool: ToolDefinition<I, R>,
): ToolDefinition<I, R>
export function defineTool(
  tool: ToolDefinition<any, any> | SchemaToolDefinition<StandardJSONSchemaV1, any>,
): ToolDefinition<any, any> {
  const standard = (tool.inputSchema as Partial<StandardJSONSchemaV1> | undefined)?.["~standard"] as
    (StandardJSONSchemaV1["~standard"] & Partial<StandardSchemaV1["~standard"]>) | undefined
  if (!standard) return tool as ToolDefinition<any, any>
  const label = tool.name === undefined ? "WebMCP tool" : `WebMCP tool "${tool.name}"`
  if (typeof standard.jsonSchema?.input !== "function") throw new DiagnosticError(HAMUR_E3074, { label })
  const { validate } = standard
  const run = tool.execute as (input: unknown, context: ToolContext) => unknown
  return {
    ...tool,
    inputSchema: standard.jsonSchema.input({ target: "draft-2020-12" }) as ToolInputSchema,
    execute: validate
      ? async (input, context) => {
          const result = await validate.call(standard, input)
          if (result.issues) {
            const [issue] = result.issues
            const at = issuePath(issue?.path)
            throw createError({
              status: 400,
              message: `Invalid input for ${label}: ${issue?.message}${at ? ` at ${at}` : ""}`,
            })
          }
          return run(result.value, context)
        }
      : (tool.execute as ToolDefinition<any, any>["execute"]),
  }
}
