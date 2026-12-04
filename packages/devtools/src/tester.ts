export const REQUESTS_KEY = "hamur:devtools:requests"

const MAX_SAVED = 20
const MAX_DEPTH = 6

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value)

/** A value that satisfies `schema`, the way a person would start typing one: an `example`, `default`, `const` or first `enum` entry wins, else the type's empty value; an object holds each of its properties. */
export function prefillBody(schema: unknown, depth = 0): unknown {
  if (!isObject(schema) || depth > MAX_DEPTH) return null
  if (Array.isArray(schema.examples) && schema.examples.length) return schema.examples[0]
  for (const key of ["example", "default", "const"]) if (key in schema) return schema[key]
  if (Array.isArray(schema.enum) && schema.enum.length) return schema.enum[0]
  for (const key of ["oneOf", "anyOf"]) {
    const options = schema[key]
    if (Array.isArray(options) && options.length) return prefillBody(options[0], depth + 1)
  }
  if (Array.isArray(schema.allOf))
    return Object.assign({}, ...schema.allOf.map((part) => (isObject(part) ? prefillBody(part, depth + 1) : {})))
  const declared = Array.isArray(schema.type) ? schema.type.find((type) => type !== "null") : schema.type
  const type = declared ?? (isObject(schema.properties) ? "object" : undefined)
  if (type === "object") {
    const properties = isObject(schema.properties) ? schema.properties : {}
    return Object.fromEntries(
      Object.entries(properties).map(([key, property]) => [key, prefillBody(property, depth + 1)]),
    )
  }
  if (type === "array") return []
  if (type === "string") return ""
  if (type === "number" || type === "integer") return typeof schema.minimum === "number" ? schema.minimum : 0
  if (type === "boolean") return false
  return null
}

const PARAM = /(\*\*)?:([A-Za-z_]\w*)(\([^)]*\))?/g

/** The names a server route pattern (`/api/users/:id`, `/api/**:rest`) reads from the path. */
export function paramNames(pattern: string): string[] {
  return [...pattern.matchAll(PARAM)].map((match) => match[2]!)
}

/** `pattern` with each `:name` replaced by its value, percent-encoded (a `**:name` keeps its slashes); a name with no value stays as written. */
export function fillPattern(pattern: string, params: Record<string, string>): string {
  return pattern.replace(PARAM, (whole, rest: string | undefined, name: string) => {
    const value = params[name]
    if (!value) return whole
    return rest ? value.split("/").map(encodeURIComponent).join("/") : encodeURIComponent(value)
  })
}

export type Pairs = Array<[string, string]>

/** `path` with `query` appended after any query it already has; empty names are left out. */
export function withQuery(path: string, query: Pairs): string {
  const at = path.indexOf("?")
  const base = at === -1 ? path : path.slice(0, at)
  const search = new URLSearchParams(at === -1 ? "" : path.slice(at + 1))
  for (const [name, value] of query) if (name) search.append(name, value)
  const text = search.toString()
  return text ? `${base}?${text}` : base
}

/** The URL `typed` names on `origin`; a URL of another host (a full URL, `//host/…`, a different port or scheme) is refused. */
export function sameOriginURL(typed: string, origin: string): URL {
  let url: URL
  try {
    url = new URL(typed, origin)
  } catch {
    throw new Error(`"${typed}" is not a URL`)
  }
  if (url.origin !== origin)
    throw new Error(`Only paths of this server can be sent; "${typed}" points at ${url.origin}`)
  return url
}

export type BodyKind = "none" | "json" | "form"

export interface TesterState {
  method: string
  url: string
  params: Record<string, string>
  query: Pairs
  headers: Pairs
  bodyKind: BodyKind
  json: string
  form: Pairs
  cookies: Pairs
}

export interface BuiltRequest {
  url: URL
  init: RequestInit
}

const BODYLESS = ["GET", "HEAD", "OPTIONS", "TRACE"]

/** The `fetch` arguments of a form state; throws a message for a URL of another origin or a JSON body that does not parse. */
export function buildRequest(state: TesterState, origin: string): BuiltRequest {
  const url = sameOriginURL(state.url, origin)
  const headers = new Headers()
  for (const [name, value] of state.headers) if (name.trim()) headers.set(name.trim(), value)
  const init: RequestInit = { method: state.method, headers, redirect: "manual", credentials: "same-origin" }
  if (!BODYLESS.includes(state.method) && state.bodyKind === "json") {
    try {
      JSON.parse(state.json)
    } catch (error) {
      throw new Error(`The body must be JSON: ${error instanceof Error ? error.message : String(error)}`)
    }
    if (!headers.has("content-type")) headers.set("content-type", "application/json")
    init.body = state.json
  } else if (!BODYLESS.includes(state.method) && state.bodyKind === "form") {
    const form = new URLSearchParams()
    for (const [name, value] of state.form) if (name) form.append(name, value)
    if (!headers.has("content-type")) headers.set("content-type", "application/x-www-form-urlencoded")
    init.body = form.toString()
  }
  return { url, init }
}

/** The `name=value` cookies to set before a request, as `document.cookie` writes them. */
export function cookieWrites(cookies: Pairs): string[] {
  return cookies
    .filter(([name]) => name.trim())
    .map(([name, value]) => `${encodeURIComponent(name.trim())}=${encodeURIComponent(value)}; path=/; SameSite=Lax`)
}

export interface SavedRequest {
  savedAt: string
  state: TesterState
}

export type SavedRequests = Record<string, SavedRequest[]>

export const routeKey = (method: string, path: string): string => `${method} ${path}`

/** The saved requests of every route; anything that is not the saved shape reads as none. */
export function readSaved(storage: Pick<Storage, "getItem"> | undefined): SavedRequests {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(REQUESTS_KEY) ?? "{}")
    if (!isObject(parsed)) return {}
    return Object.fromEntries(Object.entries(parsed).filter(([, list]) => Array.isArray(list))) as SavedRequests
  } catch {
    return {}
  }
}

/** `saved` with `request` added first under `key`, at most `MAX_SAVED` kept. */
export function addSaved(saved: SavedRequests, key: string, request: SavedRequest): SavedRequests {
  return { ...saved, [key]: [request, ...(saved[key] ?? [])].slice(0, MAX_SAVED) }
}

export function writeSaved(storage: Pick<Storage, "setItem"> | undefined, saved: SavedRequests): void {
  try {
    storage?.setItem(REQUESTS_KEY, JSON.stringify(saved))
  } catch {}
}
