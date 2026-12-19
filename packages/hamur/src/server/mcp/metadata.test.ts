import { describe, expect, test } from "bun:test"
import { isHamurError } from "../../app/error.ts"
import { createEvent, eventInternals } from "../event.ts"
import type { TenantResolver } from "../tenant-source.ts"
import { createMcpMetadata } from "./metadata.ts"
import {
  isDynamicRoute,
  MAX_TEMPLATE_URI,
  matchUriTemplate,
  parseUriTemplate,
  resourceMetadataError,
  TEMPLATE_LEVEL,
  TEMPLATE_SEGMENT,
  type UriTemplate,
} from "./rules.ts"

const parsed = (template: string) => parseUriTemplate(template) as UriTemplate

const metadata = createMcpMetadata([{ route: "/mcp", authorizationServers: ["https://auth.example.com"] }])
const eventOf = (url: string, init: RequestInit & { origin?: string } = {}) =>
  createEvent(new Request(url, init), init.origin === undefined ? {} : { origin: init.origin })

describe("protected-resource metadata", () => {
  test("the document names the endpoint below the base, after the well-known segment", async () => {
    const path = "/.well-known/oauth-protected-resource/app/mcp"
    const answer = metadata.serve(eventOf("http://localhost:3000" + path), path, "/app/")!
    expect(answer.headers.get("cache-control")).toBe("private, max-age=3600")
    expect(await answer.json()).toEqual({
      resource: "http://localhost:3000/app/mcp",
      authorization_servers: ["https://auth.example.com"],
      bearer_methods_supported: ["header"],
    })
    expect(
      metadata.serve(
        eventOf("http://localhost/.well-known/oauth-protected-resource/mcp"),
        "/.well-known/oauth-protected-resource/mcp",
        "/app/",
      ),
    ).toBeUndefined()
    expect(metadata.serve(eventOf("http://localhost/mcp"), "/mcp", "/")).toBeUndefined()
  })

  test("with app.origin set, a forged Host names neither the resource nor the challenge", async () => {
    const path = "/.well-known/oauth-protected-resource/mcp"
    const forged = { headers: { host: "evil.test" }, origin: "https://mcp.example.com" }
    const answer = metadata.serve(eventOf("http://evil.test" + path, forged), path, "/")!
    expect(answer.headers.get("cache-control")).toBe("public, max-age=3600")
    expect(((await answer.json()) as { resource: string }).resource).toBe("https://mcp.example.com/mcp")
    expect(metadata.challenge(eventOf("http://evil.test/mcp", forged), "/mcp", "/")).toBe(
      'Bearer resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource/mcp"',
    )
  })

  test("on netlify an app with tenants keeps the document from the CDN, which may not tell its hosts apart", () => {
    const path = "/.well-known/oauth-protected-resource/mcp"
    const event = createEvent(new Request("http://a.com" + path), {
      origin: "https://mcp.example.com",
      runtime: { name: "netlify" },
    })
    expect(metadata.serve(event, path, "/")!.headers.get("cache-control")).toBe("public, max-age=3600")
    eventInternals(event).tenantResolver = { active: true } as TenantResolver
    expect(metadata.serve(event, path, "/")!.headers.get("cache-control")).toBe("private, max-age=3600")
  })

  test("another method is 405 with Allow: GET, HEAD; the challenge names only the endpoint's path", () => {
    const event = eventOf("http://localhost/.well-known/oauth-protected-resource/mcp", { method: "POST" })
    let status: number | undefined
    try {
      metadata.serve(event, "/.well-known/oauth-protected-resource/mcp", "/")
    } catch (error) {
      status = isHamurError(error) ? error.status : undefined
    }
    expect(status).toBe(405)
    expect(event.response.headers.get("allow")).toBe("GET, HEAD")
    expect(metadata.challenge(eventOf("http://localhost/other"), "/other", "/")).toBeUndefined()
    expect(metadata.challenge(eventOf("http://localhost/app/mcp"), "/app/mcp", "/app/")).toBe(
      'Bearer resource_metadata="http://localhost/.well-known/oauth-protected-resource/app/mcp"',
    )
  })

  test("resourceMetadata needs https: servers and string scopes", () => {
    expect(
      resourceMetadataError({ authorizationServers: ["https://auth.example.com"], scopesSupported: ["a"] }),
    ).toBeUndefined()
    for (const servers of [[], ["http://auth.example.com"], ["not a url"], "https://auth.example.com"])
      expect(resourceMetadataError({ authorizationServers: servers })).toBe(
        "mcp.resourceMetadata.authorizationServers must list at least one https: URL",
      )
    expect(resourceMetadataError({ authorizationServers: ["https://a.test"], scopesSupported: [1] })).toBe(
      "mcp.resourceMetadata.scopesSupported must be a list of strings",
    )
    expect(resourceMetadataError({ authorizationServers: ["https://a.test"], scopes: [] })).toBe(
      'mcp.resourceMetadata has no key "scopes"; it takes authorizationServers, scopesSupported',
    )
  })
})

describe("RFC 6570 level 1 templates", () => {
  test("only {name} expressions parse", () => {
    for (const good of ["posts://{id}", "file:///{dir}/{name}.txt", "fixed://x", "a://{a.b}/{%41}"])
      expect(typeof parseUriTemplate(good)).toBe("object")
    for (const bad of [
      "posts://{+id}",
      "posts://{#id}",
      "posts://{id*}",
      "posts://{id:3}",
      "posts://{a,b}",
      "posts://{id",
      "posts://id}",
      "posts://{}",
      "posts://{{id}}",
    ])
      expect(parseUriTemplate(bad)).toBe(TEMPLATE_LEVEL)
  })

  test("two variables in one segment are refused, so no URI can make the pattern backtrack", () => {
    for (const bad of ["posts://{a}{b}", "posts://{a}-{b}", "file:///x/{name}.{ext}"])
      expect(parseUriTemplate(bad)).toBe(TEMPLATE_SEGMENT)
    expect(TEMPLATE_SEGMENT).toBe(
      'uriTemplate has two {name} expressions between one pair of "/"; give each its own path segment',
    )
    expect(matchUriTemplate(parsed("x://{id}"), "x://" + "a".repeat(MAX_TEMPLATE_URI))).toBeUndefined()
    expect(matchUriTemplate(parsed("x://{id}"), "x://" + "a".repeat(MAX_TEMPLATE_URI - 4))).toEqual({
      id: "a".repeat(MAX_TEMPLATE_URI - 4),
    })
  })

  test("a route with a parameter or wildcard is dynamic", () => {
    for (const route of ["/mcp/:tenant", "/mcp/**", "/a/**:rest"]) expect(isDynamicRoute(route)).toBe(true)
    for (const route of ["/mcp", "/v1/mcp"]) expect(isDynamicRoute(route)).toBe(false)
  })

  test("a variable matches one or more characters other than /, percent-decoded", () => {
    const template = parsed("file:///{dir}/{name}.txt")
    expect(matchUriTemplate(template, "file:///docs/a%20b.txt")).toEqual({ dir: "docs", name: "a b" })
    expect(matchUriTemplate(template, "file:///docs/more/a.txt")).toBeUndefined()
    expect(matchUriTemplate(template, "file:////a.txt")).toBeUndefined()
    expect(matchUriTemplate(template, "file:///docs/%E0.txt")).toBeUndefined()
    expect(matchUriTemplate(template, "file:///docs/a%2Fb.txt")).toBeUndefined()
    const twice = parsed("x://{id}/{id}")
    expect(matchUriTemplate(twice, "x://1/1")).toEqual({ id: "1" })
    expect(matchUriTemplate(twice, "x://1/2")).toBeUndefined()
    expect(Object.keys(matchUriTemplate(parsed("x://{__proto__}"), "x://1")!)).toEqual(["__proto__"])
  })
})
