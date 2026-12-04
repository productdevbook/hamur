import { getOpenAPIDocument } from "../server/openapi.ts"
import type { LazyServerMiddleware, LazyServerRoute } from "../server/routes.ts"
import type { DevServerRoutes } from "./protocol.ts"

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value)

const MAX_REF_DEPTH = 8

/** `schema` with each `#/components/schemas/<name>` reference replaced by its schema; a cycle or depth past `MAX_REF_DEPTH` is left as the reference. */
export function inlineRefs(schema: unknown, schemas: Json, depth = 0, seen: string[] = []): unknown {
  if (Array.isArray(schema)) return schema.map((item) => inlineRefs(item, schemas, depth, seen))
  if (!isObject(schema)) return schema
  const ref = schema.$ref
  if (typeof ref === "string") {
    const name = ref.startsWith("#/components/schemas/") ? ref.slice("#/components/schemas/".length) : undefined
    if (name === undefined || seen.includes(name) || depth >= MAX_REF_DEPTH || !isObject(schemas[name])) return schema
    return inlineRefs(schemas[name], schemas, depth + 1, [...seen, name])
  }
  return Object.fromEntries(Object.entries(schema).map(([key, item]) => [key, inlineRefs(item, schemas, depth, seen)]))
}

/** The JSON Schema each handler's `schema.body` gives the OpenAPI document, read from the handler itself; a route whose document fails is left out. */
export async function devServerRoutes(
  routes: LazyServerRoute[],
  serverMiddleware: LazyServerMiddleware[],
  baseURL: string,
): Promise<DevServerRoutes> {
  const bodySchemas: DevServerRoutes["bodySchemas"] = {}
  for (const route of routes) {
    try {
      const document = await getOpenAPIDocument({ routes: [route], baseURL })
      const schemas = isObject(document.components?.schemas) ? document.components.schemas : {}
      for (const item of Object.values(document.paths)) {
        for (const operation of Object.values(item)) {
          const body = isObject(operation) && isObject(operation.requestBody) ? operation.requestBody : undefined
          const json =
            isObject(body?.content) && isObject(body.content["application/json"])
              ? body.content["application/json"]
              : undefined
          if (json && isObject(json.schema))
            bodySchemas[`${route.method ?? "*"} ${route.path}`] = inlineRefs(json.schema, schemas) as Json
        }
      }
    } catch {
      continue
    }
  }
  return { middleware: serverMiddleware.map((entry) => entry.name), bodySchemas }
}
