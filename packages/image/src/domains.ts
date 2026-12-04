const LABEL = "[a-z0-9](?:[a-z0-9-]*[a-z0-9])?"
const HOST = new RegExp(`^(?:\\*{1,2}\\.)?${LABEL}(?:\\.${LABEL})*$`, "i")
const URL_PATTERN = /^(https?):\/\/([^/?#:]+)(?::(\d{1,5}))?(\/[^?#]*)?$/i

export type DomainKind = "ok" | "invalid" | "every"

export interface DomainMatcher {
  protocol: string
  host: RegExp
  port: string
  path?: RegExp
}

function escaped(text: string): string {
  return text.replace(/[.+?^${}()|[\]\\]/g, "\\$&")
}

/** The regular expression source of a lower-case host pattern: `*.` one label, `**.` one label or more. */
export function hostSource(host: string): string {
  if (host.startsWith("**.")) return `(?:[^.]+\\.)+${escaped(host.slice(3))}`
  if (host.startsWith("*.")) return `[^.]+\\.${escaped(host.slice(2))}`
  return escaped(host)
}

/** The regular expression source of a path pattern: `*` one segment, `**` anything. */
export function pathSource(path: string): string {
  return path
    .split("**")
    .map((part) => part.split("*").map(escaped).join("[^/]*"))
    .join(".*")
}

export interface DomainParts {
  protocol: "http:" | "https:"
  /** Lower case, with its wildcards. */
  host: string
  /** `""` for the scheme's default port. */
  port: string
  /** Absent for a host pattern. */
  path?: string
}

/** `pattern` passed `checkDomain` as `"ok"`. */
export function parseDomain(pattern: string): DomainParts {
  const url = URL_PATTERN.exec(pattern)
  if (!url) return { protocol: "https:", host: pattern.toLowerCase(), port: "" }
  const protocol = `${url[1]!.toLowerCase()}:` as DomainParts["protocol"]
  const defaultPort = protocol === "https:" ? "443" : "80"
  return {
    protocol,
    host: url[2]!.toLowerCase(),
    port: url[3] === undefined || url[3] === defaultPort ? "" : url[3],
    ...(url[4] === undefined ? {} : { path: url[4] }),
  }
}

/** `domains` takes a host pattern (`cdn.example.com`, `*.example.com`, `**.example.com`) or a URL pattern (`http://cdn.example.com:8080/img/**`). */
export function checkDomain(pattern: string): DomainKind {
  if (pattern === "*" || pattern === "**") return "every"
  const url = URL_PATTERN.exec(pattern)
  const host = url ? url[2]! : pattern
  if (host === "*" || host === "**") return "every"
  return HOST.test(host) ? "ok" : "invalid"
}

/** `pattern` passed `checkDomain` as `"ok"`. */
export function compileDomain(pattern: string): DomainMatcher {
  const { protocol, host, port, path } = parseDomain(pattern)
  return {
    protocol,
    host: new RegExp(`^${hostSource(host)}$`),
    port,
    ...(path === undefined ? {} : { path: new RegExp(`^${pathSource(path)}$`) }),
  }
}

export function matchesDomain(matcher: DomainMatcher, url: URL): boolean {
  return (
    url.protocol === matcher.protocol &&
    url.port === matcher.port &&
    matcher.host.test(url.hostname) &&
    (matcher.path === undefined || matcher.path.test(url.pathname))
  )
}
