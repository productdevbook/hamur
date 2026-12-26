import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2446 } from "../shared/diagnostics/texts/server.ts"
import { createRouter, parsePattern, splitPath, type RequestPath } from "../router/index.ts"
import { stripBase } from "../shared/url.ts"
import { toEventHandler, type EventHandler } from "./handler.ts"
import type { StandardJSONSchemaV1 } from "./standard-schema.ts"

export interface ServerModule {
  default?: unknown
}

/** A record of `#hamur/server-routes`. */
export interface LazyServerRoute {
  name: string
  path: string
  method?: string
  /** Source file relative to `rootDir`, for messages; absent in a hand-built list. */
  file?: string
  /** The handler this route answers. */
  fn: {
    id: string
    name: string
    file: string
    export: string
    raw: boolean
    status?: number
    websocket?: true
    jsonRpc?: true
    mcp?: true
    /** The action the handler checks. */
    authorize?: { action: string }
    /** The handler runs middleware, its own or a door's `handlerMiddleware`. */
    middleware?: true
  }
  handler: () => Promise<ServerModule>
}

/** A record of `#hamur/server-middleware`. */
export interface LazyServerMiddleware {
  name: string
  handler: () => Promise<ServerModule>
}

export interface ServerRouteMatch {
  route: LazyServerRoute
  params: Record<string, string | string[]>
}

export interface ServerRouter {
  /** Throws `MalformedPathError` for a bad escape, like the page router. */
  match(pathname: string, method: string): ServerRouteMatch | undefined
  /** The route pattern of a path with its params and its routes by method (`*` is a method-less handler), whatever the request method. */
  at(pathname: string, shared?: RequestPath): ServerPathMatch | undefined
}

export interface ServerPathMatch {
  path: string
  methods: ReadonlyMap<string, LazyServerRoute>
  params: Record<string, string | string[]>
}

const ANY = "*"

export function createServerRouter(routes: LazyServerRoute[], baseURL = "/"): ServerRouter {
  const router = createRouter<Omit<ServerPathMatch, "params">>({ escapes: false })
  const byPath = new Map<string, Map<string, LazyServerRoute>>()
  for (const route of routes) {
    let methods = byPath.get(route.path)
    if (!methods) {
      byPath.set(route.path, (methods = new Map()))
      router.insert(route.path, { path: route.path, methods })
    }
    methods.set(route.method ?? ANY, route)
  }
  const at = (pathname: string, shared?: RequestPath): ServerPathMatch | undefined => {
    const path = stripBase(pathname, baseURL)
    if (path === undefined || byPath.size === 0) return undefined
    const match = router.match(path, shared)
    return match && { path: match.data.path, methods: match.data.methods, params: match.params }
  }
  return {
    at,
    match(pathname, method) {
      const found = at(pathname)
      if (!found) return undefined
      const { methods, params } = found
      const route = methods.get(method) ?? (method === "HEAD" ? methods.get("GET") : undefined) ?? methods.get(ANY)
      return route && { route, params }
    },
  }
}

/** True when two route patterns match the same URLs (they differ at most in param names). */
export function sameShape(a: string, b: string): boolean {
  const shape = (path: string) => path.replace(/:[A-Za-z_][A-Za-z0-9_]*/g, ":")
  return shape(a) === shape(b)
}

const loaded = new WeakMap<LazyServerMiddleware, EventHandler | Promise<EventHandler>>()

export function loadHandler(entry: LazyServerMiddleware): EventHandler | Promise<EventHandler> {
  let handler = loaded.get(entry)
  if (!handler) {
    handler = entry.handler().then((mod) => toEventHandler(mod.default, `server middleware "${entry.name}"`))
    handler.then(
      (ready) => loaded.set(entry, ready),
      () => loaded.delete(entry),
    )
    loaded.set(entry, handler)
  }
  return handler
}

export function routeParams(path: string): string[] {
  return splitPath(path).flatMap((text) => {
    const segment = parsePattern(`/${text}`, { escapes: false })[0]!
    if (segment.kind === "static") return []
    if (segment.kind === "mixed") return segment.parts.flatMap((part) => (typeof part === "string" ? [] : [part.param]))
    return [segment.name]
  })
}

function paramsSchemaProperties(schema: unknown): string[] | undefined {
  const converter = (schema as StandardJSONSchemaV1 | undefined)?.["~standard"]?.jsonSchema
  if (typeof converter?.input !== "function") return undefined
  try {
    const properties = (converter.input({ target: "draft-2020-12" }) as { properties?: unknown } | null)?.properties
    return typeof properties === "object" && properties !== null && !Array.isArray(properties)
      ? Object.keys(properties)
      : undefined
  } catch {
    return undefined
  }
}

/** Third check: a handler route's `input` lists properties and lacks a parameter of the route, so a schema that strips unknown keys would drop it. */
export function checkHandlerRoute(route: LazyServerRoute, input: unknown): void {
  const named = paramsSchemaProperties(input)
  if (!named) return
  const missing = routeParams(route.path).find((param) => !named.includes(param))
  if (missing !== undefined)
    throw new DiagnosticError(HAMUR_E2446, {
      fn: route.fn.name,
      path: JSON.stringify(route.path),
      param: JSON.stringify(missing),
    })
}
