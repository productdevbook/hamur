import { ConfigError } from "./errors.ts"
/** `server.graphql`. */
export interface GraphQLConfig {
  path?: string
  documents?: "any" | "trusted"
  introspection?: boolean
  suggestions?: boolean
  maskErrors?: boolean
  limits?: {
    depth?: number | false
    cost?: number | false
    aliases?: number | false
    tokens?: number | false
    documentBytes?: number
    listSize?: number
  }
  cost?: Record<string, number>
  cache?: { documents?: number }
  heartbeat?: number | false
}

export interface ResolvedGraphQLConfig {
  path: string
  documents: "any" | "trusted"
  introspection: boolean
  suggestions: boolean
  maskErrors: boolean
  limits: {
    depth: number | false
    cost: number | false
    aliases: number | false
    tokens: number | false
    documentBytes: number
    listSize: number
  }
  cost: Record<string, number>
  cache: { documents: number }
  heartbeat: number | false
}

export const DEFAULT_GRAPHQL_PATH = "/api/graphql"
const COORDINATE = /^[_A-Za-z][_0-9A-Za-z]*(\.[_A-Za-z][_0-9A-Za-z]*)?$/
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isPositiveInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value > 0

export interface ResolveGraphQLOptions {
  dev: boolean
  maxBodySize: number
  openapiPath?: string
}

/** Fills the defaults and fails the load on a bad value, naming the key. */
export function resolveGraphQL(
  value: unknown,
  { dev, maxBodySize, openapiPath }: ResolveGraphQLOptions,
): false | ResolvedGraphQLConfig {
  if (value === false || value === undefined) return false
  if (value !== true && !isObject(value))
    throw new ConfigError("HAMUR_E0252", "server.graphql must be true, false or an object")
  const config: GraphQLConfig = value === true ? {} : (value as GraphQLConfig)

  const path = config.path ?? DEFAULT_GRAPHQL_PATH
  if (typeof path !== "string" || !path.startsWith("/") || /[?#]/.test(path)) {
    throw new ConfigError(
      "HAMUR_E0253",
      `server.graphql.path must start with "/", hold no "?" or "#"; got ${JSON.stringify(path)}`,
    )
  }
  if (path === openapiPath)
    throw new ConfigError(
      "HAMUR_E0254",
      `server.graphql.path and server.openapi.path are both ${JSON.stringify(path)}; they must differ`,
    )

  const documents = config.documents ?? "any"
  if (documents !== "any" && documents !== "trusted")
    throw new ConfigError(
      "HAMUR_E0255",
      `server.graphql.documents must be "any" or "trusted"; got ${JSON.stringify(documents)}`,
    )

  for (const key of ["introspection", "suggestions", "maskErrors"] as const) {
    if (config[key] !== undefined && typeof config[key] !== "boolean")
      throw new ConfigError("HAMUR_E0252", `server.graphql.${key} must be a boolean`)
  }

  const given = config.limits ?? {}
  if (!isObject(given)) throw new ConfigError("HAMUR_E0252", "server.graphql.limits must be an object")
  const limit = (key: "depth" | "cost" | "aliases" | "tokens", fallback: number): number | false => {
    const entry = given[key]
    if (entry === undefined) return fallback
    if (entry !== false && !isPositiveInteger(entry))
      throw new ConfigError(
        "HAMUR_E0255",
        `server.graphql.limits.${key} must be a positive integer or false; got ${JSON.stringify(entry)}`,
      )
    return entry
  }
  const size = (key: "documentBytes" | "listSize", fallback: number): number => {
    const entry = given[key]
    if (entry === undefined) return fallback
    if (!isPositiveInteger(entry))
      throw new ConfigError(
        "HAMUR_E0255",
        `server.graphql.limits.${key} must be a positive integer; got ${JSON.stringify(entry)}`,
      )
    return entry
  }
  const limits = {
    depth: limit("depth", 12),
    cost: limit("cost", 2000),
    aliases: limit("aliases", 30),
    tokens: limit("tokens", 5000),
    documentBytes: size("documentBytes", 65536),
    listSize: size("listSize", 10),
  }
  if (limits.documentBytes > maxBodySize) {
    throw new ConfigError(
      "HAMUR_E0256",
      `server.graphql.limits.documentBytes (${limits.documentBytes}) is above server.maxBodySize (${maxBodySize})`,
    )
  }

  const cost = config.cost ?? {}
  if (!isObject(cost))
    throw new ConfigError("HAMUR_E0252", "server.graphql.cost must be an object of schema coordinate to cost")
  for (const [key, entry] of Object.entries(cost)) {
    if (!COORDINATE.test(key))
      throw new ConfigError(
        "HAMUR_E0257",
        `server.graphql.cost key ${JSON.stringify(key)} is not a schema coordinate; use "Type" or "Type.field"`,
      )
    if (typeof entry !== "number" || !Number.isFinite(entry) || entry < 0)
      throw new ConfigError(
        "HAMUR_E0255",
        `server.graphql.cost[${JSON.stringify(key)}] must be a number of 0 or more; got ${JSON.stringify(entry)}`,
      )
  }

  const cache = config.cache ?? {}
  if (!isObject(cache)) throw new ConfigError("HAMUR_E0252", "server.graphql.cache must be an object")
  const documentsCache = cache.documents ?? 1000
  if (typeof documentsCache !== "number" || !Number.isInteger(documentsCache) || documentsCache < 0) {
    throw new ConfigError(
      "HAMUR_E0255",
      `server.graphql.cache.documents must be an integer of 0 or more; got ${JSON.stringify(documentsCache)}`,
    )
  }

  const heartbeat = config.heartbeat ?? 15000
  if (
    heartbeat !== false &&
    (typeof heartbeat !== "number" || !Number.isInteger(heartbeat) || heartbeat < 0 || heartbeat > 2147483647)
  ) {
    throw new ConfigError(
      "HAMUR_E0255",
      `server.graphql.heartbeat must be false or an integer from 0 to 2147483647 milliseconds; got ${JSON.stringify(heartbeat)}`,
    )
  }

  return {
    path,
    documents,
    introspection: config.introspection ?? dev,
    suggestions: config.suggestions ?? dev,
    maskErrors: config.maskErrors ?? !dev,
    limits,
    cost: { ...cost },
    cache: { documents: documentsCache },
    heartbeat,
  }
}
