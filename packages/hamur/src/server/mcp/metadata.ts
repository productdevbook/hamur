import { createError } from "../../app/error.ts"
import { stripBase } from "../../shared/url.ts"
import { eventInternals, type HamurEvent } from "../event.ts"
import { cdnMixesHosts, getRequestURL } from "../utils.ts"
import type { McpResourceMetadata } from "./protocol.ts"

/** An endpoint with `resourceMetadata`, as the build read it from the definition. */
export interface McpMetadataRecord extends McpResourceMetadata {
  route: string
}

/** What the app handler asks of the endpoints that serve protected-resource metadata. */
export interface McpMetadata {
  /** The RFC 9728 document for its path, `undefined` for any other path. */
  serve(event: HamurEvent, pathname: string, baseURL: string): Response | undefined
  /** The `WWW-Authenticate` value a 401 for an endpoint's path gets, `undefined` for any other path. */
  challenge(event: HamurEvent, pathname: string, baseURL: string): string | undefined
}

const WELL_KNOWN = "/.well-known/oauth-protected-resource"

const endpointPath = (baseURL: string, route: string) => baseURL.replace(/\/+$/, "") + route
const metadataPath = (baseURL: string, route: string) => (WELL_KNOWN + endpointPath(baseURL, route)).replace(/\/+$/, "")
const quoted = (text: string) => '"' + text.replace(/[\\"]/g, "\\$&") + '"'

/** `getRequestURL` gives `app.origin` when it is set, so an untrusted `Host` never names the resource. */
const originOf = (event: HamurEvent) => getRequestURL(event).origin

export function createMcpMetadata(records: readonly McpMetadataRecord[]): McpMetadata {
  return {
    serve(event, pathname, baseURL) {
      const record = records.find(({ route }) => metadataPath(baseURL, route) === pathname)
      if (!record) return undefined
      const { method } = event.request
      if (method !== "GET" && method !== "HEAD") {
        event.response.headers.set("allow", "GET, HEAD")
        throw createError({ status: 405 })
      }
      const document = {
        resource: originOf(event) + endpointPath(baseURL, record.route),
        authorization_servers: record.authorizationServers,
        ...(record.scopesSupported !== undefined ? { scopes_supported: record.scopesSupported } : {}),
        bearer_methods_supported: ["header"],
      }
      // without app.origin the document names the request's own host, so no shared cache may hand it to another host
      const shared = eventInternals(event).settings.origin !== undefined && !cdnMixesHosts(event)
      const cacheControl = shared ? "public, max-age=3600" : "private, max-age=3600"
      return new Response(JSON.stringify(document), {
        headers: { "content-type": "application/json", "cache-control": cacheControl },
      })
    },
    challenge(event, pathname, baseURL) {
      const below = stripBase(pathname, baseURL)
      const record = records.find(({ route }) => route === below)
      return record && "Bearer resource_metadata=" + quoted(originOf(event) + metadataPath(baseURL, record.route))
    },
  }
}
