/** An RFC 6570 level 1 template, its variable names in written order and the pattern that matches a URI. */
export interface UriTemplate {
  names: string[]
  pattern: RegExp
}

const VARCHAR = "(?:[A-Za-z0-9_]|%[0-9A-Fa-f]{2})"
const VARNAME = new RegExp("^" + VARCHAR + "+(?:\\." + VARCHAR + "+)*$")
const METADATA_KEYS = ["authorizationServers", "scopesSupported"]

export const TEMPLATE_LEVEL = "uriTemplate supports {name} expressions only (RFC 6570 level 1)"
export const TEMPLATE_SEGMENT =
  'uriTemplate has two {name} expressions between one pair of "/"; give each its own path segment'
/** A longer URI matches no template, so matching stays linear in a bounded length. */
export const MAX_TEMPLATE_URI = 2048
export const SERVERS_NEEDED = "mcp.resourceMetadata.authorizationServers must list at least one https: URL"

const escaped = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")

/**
 * The template, or `TEMPLATE_LEVEL` for an operator, a modifier, a list of variables or an unbalanced brace, or `TEMPLATE_SEGMENT`
 * for two variables in one segment, which `[^/]+` could split in many ways (a backtracking pattern on a long URI).
 */
export function parseUriTemplate(template: string): UriTemplate | typeof TEMPLATE_LEVEL | typeof TEMPLATE_SEGMENT {
  const names: string[] = []
  const segments = new Set<number>()
  let pattern = ""
  let at = 0
  while (at < template.length) {
    const open = template.indexOf("{", at)
    const stray = template.indexOf("}", at)
    if (open === -1) {
      if (stray !== -1) return TEMPLATE_LEVEL
      pattern += escaped(template.slice(at))
      break
    }
    if (stray !== -1 && stray < open) return TEMPLATE_LEVEL
    const close = template.indexOf("}", open)
    if (close === -1) return TEMPLATE_LEVEL
    const name = template.slice(open + 1, close)
    if (!VARNAME.test(name)) return TEMPLATE_LEVEL
    const segment = template.slice(0, open).split("/").length
    if (segments.has(segment)) return TEMPLATE_SEGMENT
    segments.add(segment)
    pattern += escaped(template.slice(at, open)) + "([^/]+)"
    names.push(name)
    at = close + 1
  }
  return { names, pattern: new RegExp("^" + pattern + "$") }
}

/** Each `{name}` matches one or more characters other than `/`, percent-decoded, and decodes to no `/`; a name used twice must match one value. */
export function matchUriTemplate(template: UriTemplate, uri: string): Record<string, string> | undefined {
  if (uri.length > MAX_TEMPLATE_URI) return undefined
  const found = template.pattern.exec(uri)
  if (!found) return undefined
  const values = new Map<string, string>()
  for (const [index, name] of template.names.entries()) {
    let value: string
    try {
      value = decodeURIComponent(found[index + 1]!)
    } catch {
      return undefined
    }
    if (value.includes("/") || (values.has(name) && values.get(name) !== value)) return undefined
    values.set(name, value)
  }
  return Object.fromEntries(values)
}

function isHttpsUrl(value: unknown): boolean {
  if (typeof value !== "string") return false
  try {
    return new URL(value).protocol === "https:"
  } catch {
    return false
  }
}

/** A route with a `:param` or `*` segment has no one resource URL for its metadata. */
export const isDynamicRoute = (route: string) =>
  route.split("/").some((part) => part.startsWith(":") || part.includes("*"))

export const metadataRouteError = (route: string) =>
  "mcp.resourceMetadata needs a route without parameters or wildcards (got " + JSON.stringify(route) + ")"

/** What is wrong with `mcp.resourceMetadata`, read at definition and, from the literal, at build. */
export function resourceMetadataError(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return "mcp.resourceMetadata must be an object: { authorizationServers, scopesSupported? }"
  for (const key of Object.keys(value)) {
    if (!METADATA_KEYS.includes(key))
      return (
        "mcp.resourceMetadata has no key " + JSON.stringify(key) + "; it takes authorizationServers, scopesSupported"
      )
  }
  const { authorizationServers: servers, scopesSupported: scopes } = value as {
    authorizationServers?: unknown
    scopesSupported?: unknown
  }
  if (!Array.isArray(servers) || servers.length === 0 || !servers.every(isHttpsUrl)) return SERVERS_NEEDED
  if (scopes !== undefined && (!Array.isArray(scopes) || !scopes.every((scope) => typeof scope === "string")))
    return "mcp.resourceMetadata.scopesSupported must be a list of strings"
  return undefined
}
