import type { PlanStep } from "../runtime/handler/compose.ts"
import type { PlatformContext } from "../runtime/handler/platform-steps.ts"
import { fill } from "../shared/diagnostics/row.ts"
import { HAMUR_W1228 } from "../shared/diagnostics/build/HAMUR_W1228.ts"

/** The env variable `hamur preview` sets on a bun or node preset server: the JSON of `HostOptions`. */
export const PREVIEW_HOSTS_ENV = "HAMUR_PREVIEW_HOSTS"

export interface HostOptions {
  allowedHosts: string[] | true
  /** The `--host` flag, else `devServer.host`. */
  host?: string
}

const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/
const WILDCARDS = new Set(["0.0.0.0", "::", "[::]"])

export const bare = (hostname: string) => hostname.toLowerCase().replace(/^\[(.*)\]$/, "$1")

export const isLoopback = (name: string) => (IPV4.test(name) && name.startsWith("127.")) || name === "::1"

function isListed(name: string, options: HostOptions): boolean {
  if (options.host && !WILDCARDS.has(options.host) && bare(options.host) === name) return true
  return (
    options.allowedHosts === true ||
    options.allowedHosts.some((entry) => {
      const allowed = entry.toLowerCase()
      return allowed === name || (allowed.startsWith(".") && (allowed === `.${name}` || name.endsWith(allowed)))
    })
  )
}

/** Whether the dev and preview servers answer a request whose URL has this hostname. */
export function isAllowedHost(hostname: string, options: HostOptions): boolean {
  const name = bare(hostname)
  if (name === "localhost" || name.endsWith(".localhost") || IPV4.test(name) || name.includes(":")) return true
  return isListed(name, options)
}

/** Whether an `Origin` with this hostname may reach a dev endpoint: like `isAllowedHost`, but of IP literals only loopback. */
export function isAllowedOriginHost(hostname: string, options: HostOptions): boolean {
  const name = bare(hostname)
  if (name === "localhost" || name.endsWith(".localhost") || isLoopback(name)) return true
  return isListed(name, options)
}

export const blockedHostMessage = (hostname: string) =>
  fill(HAMUR_W1228.code, HAMUR_W1228.message, { host: JSON.stringify(hostname) })

/** The hostname of a request whose host is not allowed, else `undefined`. */
export function blockedHost(request: Request, options: HostOptions): string | undefined {
  const { hostname } = new URL(request.url)
  return isAllowedHost(hostname, options) ? undefined : bare(hostname)
}

export const blockedHostResponse = (hostname: string) =>
  new Response(blockedHostMessage(hostname), {
    status: 403,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  })

/** The 403 for a request whose host is not allowed, else `undefined`. */
export function refuseHost(request: Request, options: HostOptions): Response | undefined {
  const hostname = blockedHost(request, options)
  return hostname === undefined ? undefined : blockedHostResponse(hostname)
}

/** The options `hamur preview` passed in `HAMUR_PREVIEW_HOSTS`, else `undefined`. */
function previewHosts(env: Record<string, string | undefined>): HostOptions | undefined {
  const value = env[PREVIEW_HOSTS_ENV]
  return value ? (JSON.parse(value) as HostOptions) : undefined
}

/** The hostname of a raw `Host` header that is not allowed, else `undefined`; a missing header passes. */
export function blockedHostHeader(host: string | undefined, options: HostOptions): string | undefined {
  if (host === undefined) return undefined
  const hostname = host.match(/^(\[[^\]]*\]|[^:]*)(?::\d*)?$/)?.[1] ?? host
  return isAllowedHost(hostname, options) ? undefined : bare(hostname)
}

/** The step that refuses a host `hamur preview` does not allow; none when `HAMUR_PREVIEW_HOSTS` is unset. */
export function previewHostSteps(env: Record<string, string | undefined>): PlanStep<PlatformContext>[] {
  const options = previewHosts(env)
  if (!options) return []
  return [
    {
      name: "preview hosts",
      kind: "before",
      run({ request }) {
        // The header too: the node preset puts "localhost" in the URL in place of a malformed Host.
        const hostname =
          blockedHost(request, options) ?? blockedHostHeader(request.headers.get("host") ?? undefined, options)
        return hostname === undefined ? undefined : blockedHostResponse(hostname)
      },
    },
  ]
}

/** Whether a request to a dev endpoint comes from another site: `Sec-Fetch-Site: cross-site`, or an `Origin` that is neither `ownOrigin` nor an allowed host. */
export function isCrossSite(request: Request, ownOrigin: string, options: HostOptions, publicOrigin?: string): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return true
  const origin = request.headers.get("origin")
  if (origin === null || origin === ownOrigin || origin === publicOrigin) return false
  try {
    const url = new URL(origin)
    return !(
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.origin === origin &&
      isAllowedOriginHost(url.hostname, options)
    )
  } catch {
    return true
  }
}

export const crossSiteResponse = (pathname: string) =>
  new Response(`Cross-site request to ${pathname} refused`, {
    status: 403,
    headers: { "content-type": "text/plain; charset=utf-8" },
  })
