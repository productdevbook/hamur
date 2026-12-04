import type { StandardJSONSchemaV1, StandardSchemaV1 } from "./standard-schema.ts"

export interface CursorPage<T> {
  items: T[]
  nextCursor: string | null
}

export interface OffsetPage<T> {
  items: T[]
  page: number
  perPage: number
  total: number
  pages: number
}

type Json = Record<string, unknown>
type Issue = StandardSchemaV1.Issue
type Schema<I, O> = StandardSchemaV1<I, O> & StandardJSONSchemaV1<I, O>

const CURSOR_PATTERN = /^[A-Za-z0-9_-]+$/
const CURSOR_MAX_LENGTH = 1024
const DEFAULT_SIZE = 20
const MAX_SIZE = 100

function schema<I, O>(
  validate: (value: unknown) => StandardSchemaV1.Result<O> | Promise<StandardSchemaV1.Result<O>>,
  input: (options: StandardJSONSchemaV1.Options) => Json,
  output: (options: StandardJSONSchemaV1.Options) => Json = input,
): Schema<I, O> {
  return { "~standard": { version: 1, vendor: "hamur", validate, jsonSchema: { input, output } } }
}

function integer(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isInteger(value) ? value : undefined
  if (typeof value === "string" && /^-?\d+$/.test(value)) {
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) ? parsed : undefined
  }
  return undefined
}

function fields(value: unknown): Json {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : {}
}

function bounded(
  source: Json,
  key: string,
  fallback: number,
  min: number,
  max: number,
  message: string,
  issues: Issue[],
): number {
  const raw = source[key]
  if (raw === undefined) return fallback
  const parsed = integer(raw)
  if (parsed === undefined || parsed < min || parsed > max) {
    issues.push({ message, path: [key] })
    return fallback
  }
  return parsed
}

function sizeOptions(options: { default?: number; max?: number } | undefined): { fallback: number; max: number } {
  const max = options?.max ?? MAX_SIZE
  return { fallback: Math.min(options?.default ?? DEFAULT_SIZE, max), max }
}

export function cursorInput(options?: {
  limit?: { default?: number; max?: number }
}): StandardSchemaV1<unknown, { cursor?: string; limit: number }> {
  const { fallback, max } = sizeOptions(options?.limit)
  return schema<unknown, { cursor?: string; limit: number }>(
    (value) => {
      const source = fields(value)
      const issues: Issue[] = []
      const limit = bounded(source, "limit", fallback, 1, max, `limit must be an integer from 1 to ${max}`, issues)
      const cursor = source.cursor
      if (cursor !== undefined) {
        if (typeof cursor !== "string" || cursor.length > CURSOR_MAX_LENGTH || !CURSOR_PATTERN.test(cursor))
          issues.push({ message: "cursor must be a cursor this API returned", path: ["cursor"] })
      }
      if (issues.length > 0) return { issues }
      return { value: typeof cursor === "string" ? { cursor, limit } : { limit } }
    },
    () => ({
      type: "object",
      properties: {
        cursor: { type: "string", maxLength: CURSOR_MAX_LENGTH },
        limit: { type: "integer", minimum: 1, maximum: max, default: fallback },
      },
    }),
  )
}

export function offsetInput(options?: {
  perPage?: { default?: number; max?: number }
}): StandardSchemaV1<unknown, { page: number; perPage: number }> {
  const { fallback, max } = sizeOptions(options?.perPage)
  return schema<unknown, { page: number; perPage: number }>(
    (value) => {
      const source = fields(value)
      const issues: Issue[] = []
      const page = bounded(source, "page", 1, 1, Number.MAX_SAFE_INTEGER, "page must be an integer from 1", issues)
      const perPage = bounded(
        source,
        "perPage",
        fallback,
        1,
        max,
        `perPage must be an integer from 1 to ${max}`,
        issues,
      )
      return issues.length > 0 ? { issues } : { value: { page, perPage } }
    },
    () => ({
      type: "object",
      properties: {
        page: { type: "integer", minimum: 1, default: 1 },
        perPage: { type: "integer", minimum: 1, maximum: max, default: fallback },
      },
    }),
  )
}

function itemSchema(
  item: StandardSchemaV1,
  direction: "input" | "output",
  options: StandardJSONSchemaV1.Options,
): Json {
  const converter = (item as unknown as Partial<StandardJSONSchemaV1>)["~standard"]?.jsonSchema
  return converter?.[direction]?.(options) ?? {}
}

async function validateItems(item: StandardSchemaV1, items: unknown[], issues: Issue[]): Promise<unknown[]> {
  const out: unknown[] = []
  for (const [index, entry] of items.entries()) {
    const result = await item["~standard"].validate(entry)
    if (result.issues) {
      for (const issue of result.issues) issues.push({ ...issue, path: ["items", index, ...(issue.path ?? [])] })
    } else out.push(result.value)
  }
  return out
}

function count(source: Json, key: string, min: number, issues: Issue[]): number {
  const value = source[key]
  if (typeof value !== "number" || !Number.isInteger(value) || value < min) {
    issues.push({ message: `${key} must be an integer from ${min}`, path: [key] })
    return min
  }
  return value
}

export function cursorPage<S extends StandardSchemaV1>(
  item: S,
): StandardSchemaV1<unknown, CursorPage<StandardSchemaV1.InferOutput<S>>> {
  const build = (direction: "input" | "output") => (options: StandardJSONSchemaV1.Options) => ({
    type: "object",
    required: ["items", "nextCursor"],
    properties: {
      items: { type: "array", items: itemSchema(item, direction, options) },
      nextCursor: { type: ["string", "null"] },
    },
  })
  return schema<unknown, CursorPage<StandardSchemaV1.InferOutput<S>>>(
    async (value) => {
      const source = fields(value)
      const issues: Issue[] = []
      if (!Array.isArray(source.items)) issues.push({ message: "items must be an array", path: ["items"] })
      const nextCursor = source.nextCursor
      if (nextCursor !== null && typeof nextCursor !== "string")
        issues.push({ message: "nextCursor must be a string or null", path: ["nextCursor"] })
      const items = Array.isArray(source.items) ? await validateItems(item, source.items, issues) : []
      if (issues.length > 0) return { issues }
      return {
        value: { items, nextCursor: nextCursor as string | null } as CursorPage<StandardSchemaV1.InferOutput<S>>,
      }
    },
    build("input"),
    build("output"),
  )
}

export function offsetPage<S extends StandardSchemaV1>(
  item: S,
): StandardSchemaV1<unknown, OffsetPage<StandardSchemaV1.InferOutput<S>>> {
  const build = (direction: "input" | "output") => (options: StandardJSONSchemaV1.Options) => ({
    type: "object",
    required: ["items", "page", "perPage", "total", "pages"],
    properties: {
      items: { type: "array", items: itemSchema(item, direction, options) },
      page: { type: "integer", minimum: 1 },
      perPage: { type: "integer", minimum: 1 },
      total: { type: "integer", minimum: 0 },
      pages: { type: "integer", minimum: 0 },
    },
  })
  return schema<unknown, OffsetPage<StandardSchemaV1.InferOutput<S>>>(
    async (value) => {
      const source = fields(value)
      const issues: Issue[] = []
      if (!Array.isArray(source.items)) issues.push({ message: "items must be an array", path: ["items"] })
      const page = count(source, "page", 1, issues)
      const perPage = count(source, "perPage", 1, issues)
      const total = count(source, "total", 0, issues)
      const pages = count(source, "pages", 0, issues)
      const items = Array.isArray(source.items) ? await validateItems(item, source.items, issues) : []
      if (issues.length > 0) return { issues }
      return { value: { items, page, perPage, total, pages } as OffsetPage<StandardSchemaV1.InferOutput<S>> }
    },
    build("input"),
    build("output"),
  )
}
