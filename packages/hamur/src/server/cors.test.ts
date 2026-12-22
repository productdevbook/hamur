import { describe, expect, spyOn, test } from "bun:test"
import { handleCors } from "./cors.ts"
import type { CorsOptions } from "../shared/cors-plan.ts"
import { createEvent } from "./event.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

function event(method: string, headers: Record<string, string> = {}) {
  return createEvent(new Request("https://api.example.com/x", { method, headers }))
}

const preflight = (origin: string | undefined, extra: Record<string, string> = {}) =>
  event("OPTIONS", { ...(origin === undefined ? {} : { origin }), "access-control-request-method": "PUT", ...extra })

function simple(options: CorsOptions, origin?: string) {
  const e = event("GET", origin === undefined ? {} : { origin })
  expect(handleCors(e, options)).toBeUndefined()
  return e.response.headers
}

describe("handleCors: simple requests", () => {
  test('origin "*" (default) answers * without vary', () => {
    const headers = simple({}, "https://a.test")
    expect(headers.get("access-control-allow-origin")).toBe("*")
    expect(headers.get("vary")).toBeNull()
    expect(headers.get("access-control-allow-credentials")).toBeNull()
  })

  test("a listed origin is reflected with vary: Origin and credentials", () => {
    const headers = simple(
      { origin: ["https://a.test", "http://localhost:3000"], credentials: true },
      "http://localhost:3000",
    )
    expect(headers.get("access-control-allow-origin")).toBe("http://localhost:3000")
    expect(headers.get("access-control-allow-credentials")).toBe("true")
    expect(headers.get("vary")).toBe("Origin")
  })

  test("an unlisted origin gets no allow headers but still vary: Origin", () => {
    const headers = simple({ origin: "https://a.test", credentials: true }, "https://evil.test")
    expect(headers.get("access-control-allow-origin")).toBeNull()
    expect(headers.get("access-control-allow-credentials")).toBeNull()
    expect(headers.get("vary")).toBe("Origin")
  })

  test("a missing Origin is not a CORS request", () => {
    const headers = simple({ origin: "https://a.test" })
    expect(headers.get("access-control-allow-origin")).toBeNull()
    expect(headers.get("vary")).toBe("Origin")
    expect(simple({}).get("access-control-allow-origin")).toBeNull()
  })

  test('a "null" Origin matches only when "null" is listed', () => {
    expect(simple({ origin: "https://a.test" }, "null").get("access-control-allow-origin")).toBeNull()
    expect(simple({ origin: ["https://a.test", "null"] }, "null").get("access-control-allow-origin")).toBe("null")
    expect(simple({ origin: () => false }, "null").get("access-control-allow-origin")).toBeNull()
  })

  test("hosts compare case-insensitively; scheme, port and suffixes must match", () => {
    const options = { origin: ["https://App.Example.com"] }
    expect(simple(options, "https://app.example.com").get("access-control-allow-origin")).toBe(
      "https://app.example.com",
    )
    expect(simple(options, "https://APP.example.COM").get("access-control-allow-origin")).toBe(
      "https://app.example.com",
    )
    expect(simple(options, "http://app.example.com").get("access-control-allow-origin")).toBeNull()
    expect(simple(options, "https://app.example.com:8443").get("access-control-allow-origin")).toBeNull()
    expect(simple(options, "https://app.example.com.evil.test").get("access-control-allow-origin")).toBeNull()
    expect(simple(options, "https://evilapp.example.com").get("access-control-allow-origin")).toBeNull()
    expect(simple(options, "https://app.example.com/").get("access-control-allow-origin")).toBeNull()
    expect(simple(options, "https://app.example.com:443").get("access-control-allow-origin")).toBeNull()
    expect(simple({ origin: "https://a.test:8443" }, "https://a.test:8443").get("access-control-allow-origin")).toBe(
      "https://a.test:8443",
    )
    expect(simple({ origin: "https://a.test:8443" }, "https://a.test").get("access-control-allow-origin")).toBeNull()
    expect(simple({ origin: "https://a.test:443" }, "https://a.test").get("access-control-allow-origin")).toBe(
      "https://a.test",
    )
  })

  test("a function decides and gets the raw Origin", () => {
    const seen: string[] = []
    const options = { origin: (origin: string) => (seen.push(origin), origin.endsWith(".a.test")), credentials: true }
    expect(simple(options, "https://x.a.test").get("access-control-allow-origin")).toBe("https://x.a.test")
    expect(simple(options, "https://a.test.evil").get("access-control-allow-origin")).toBeNull()
    expect(seen).toEqual(["https://x.a.test", "https://a.test.evil"])
  })

  test("vary is appended to an existing value once", () => {
    const e = event("GET", { origin: "https://a.test" })
    e.response.headers.set("vary", "Accept-Encoding")
    handleCors(e, { origin: "https://a.test" })
    handleCors(e, { origin: "https://a.test" })
    expect(e.response.headers.get("vary")).toBe("Accept-Encoding, Origin")
  })
})

describe("handleCors: preflight", () => {
  test("answers 204 with methods, echoed headers and max-age", async () => {
    const response = handleCors(
      preflight("https://a.test", { "access-control-request-headers": "Content-Type, X-Token" }),
      {
        origin: "https://a.test",
        credentials: true,
        maxAge: 600,
      },
    )!
    expect(response.status).toBe(204)
    expect(await response.text()).toBe("")
    expect(response.headers.get("access-control-allow-origin")).toBe("https://a.test")
    expect(response.headers.get("access-control-allow-credentials")).toBe("true")
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, HEAD, PUT, PATCH, POST, DELETE")
    expect(response.headers.get("access-control-allow-headers")).toBe("Content-Type, X-Token")
    expect(response.headers.get("access-control-max-age")).toBe("600")
    expect(response.headers.get("vary")).toBe("Origin, Access-Control-Request-Headers")
  })

  test("a 204 has no content-length, a 200 says its body is empty", () => {
    const length = (options: CorsOptions) =>
      handleCors(preflight("https://a.test"), options)!.headers.get("content-length")
    expect(length({})).toBeNull()
    expect(length({ preflight: { status: 200 } })).toBe("0")
  })

  test("a preflight asking for QUERY is refused by default and allowed when methods lists it", () => {
    const asking = () => preflight("https://a.test", { "access-control-request-method": "QUERY" })
    const refused = handleCors(asking(), { origin: "https://a.test", credentials: true })!
    expect(refused.headers.get("access-control-allow-methods")!.split(", ")).not.toContain("QUERY")
    const allowed = handleCors(asking(), {
      origin: "https://a.test",
      credentials: true,
      methods: ["GET", "POST", "QUERY"],
    })!
    expect(allowed.status).toBe(204)
    expect(allowed.headers.get("access-control-allow-methods")).toBe("GET, POST, QUERY")
  })

  test("configured methods and headers replace the defaults", () => {
    const response = handleCors(preflight("https://a.test", { "access-control-request-headers": "x-other" }), {
      methods: ["GET", "POST"],
      headers: ["Content-Type"],
    })!
    expect(response.headers.get("access-control-allow-origin")).toBe("*")
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, POST")
    expect(response.headers.get("access-control-allow-headers")).toBe("Content-Type")
    expect(response.headers.get("vary")).toBeNull()
  })

  test("a requested header list that is not a token list is not echoed", () => {
    const response = handleCors(preflight("https://a.test", { "access-control-request-headers": "a b, (c)" }), {})!
    expect(response.headers.get("access-control-allow-headers")).toBeNull()
  })

  test("a disallowed origin gets 204 without any allow header", () => {
    const response = handleCors(preflight("https://evil.test"), { origin: "https://a.test", credentials: true })!
    expect(response.status).toBe(204)
    for (const name of ["origin", "credentials", "methods", "headers", "max-age"]) {
      expect(response.headers.get(`access-control-allow-${name}`)).toBeNull()
    }
    expect(response.headers.get("access-control-max-age")).toBeNull()
  })

  test("OPTIONS without Origin or without Access-Control-Request-Method is not a preflight", () => {
    expect(handleCors(preflight(undefined), {})).toBeUndefined()
    expect(handleCors(event("OPTIONS", { origin: "https://a.test" }), {})).toBeUndefined()
  })

  test("the preflight response leaves event.response alone", () => {
    const e = preflight("https://a.test")
    handleCors(e, { origin: "https://a.test" })
    expect([...e.response.headers]).toEqual([])
  })
})

describe("handleCors: options", () => {
  test('credentials with origin "*" throws', () => {
    expect(() => handleCors(event("GET"), { credentials: true })).toThrow(/^HAMUR_E2311 /)
    expect(() => handleCors(event("GET"), { origin: "*", credentials: true })).toThrow(/^HAMUR_E2311 /)
  })

  test("an entry that is not an origin throws", () => {
    for (const origin of ["example.com", "ftp://a.test", "*.a.test", ["https://a.test", "*"]]) {
      expect(() => handleCors(event("GET"), { origin: origin as string })).toThrow(/^HAMUR_E2312 /)
    }
  })

  test("invalid methods, headers or maxAge throw", () => {
    expect(() => handleCors(event("GET"), { methods: ["GET\r\nX: y"] })).toThrow(/^HAMUR_E2313 /)
    expect(() => handleCors(event("GET"), { headers: ["a b"] })).toThrow(/^HAMUR_E2313 /)
    expect(() => handleCors(event("GET"), { maxAge: -1 })).toThrow(/^HAMUR_E2314 /)
    expect(() => handleCors(event("GET"), { maxAge: 1.5 })).toThrow(/^HAMUR_E2314 /)
  })
})

describe("handleCors: exposed headers, RegExp origins, preflight status", () => {
  const subdomains = /^https:\/\/([a-z0-9-]+\.)?example\.com$/

  test("an allowed answer has access-control-expose-headers; a preflight and a refused origin do not", () => {
    const options = { origin: "https://a.test", exposeHeaders: ["X-Total", "ETag"] }
    expect(simple(options, "https://a.test").get("access-control-expose-headers")).toBe("X-Total, ETag")
    expect(simple(options, "https://evil.test").get("access-control-expose-headers")).toBeNull()
    expect(simple({ exposeHeaders: ["X-Total"] }, "https://b.test").get("access-control-expose-headers")).toBe(
      "X-Total",
    )
    expect(handleCors(preflight("https://a.test"), options)!.headers.get("access-control-expose-headers")).toBeNull()
  })

  test("an exposed header that is not a token throws", () => {
    expect(() => handleCors(event("GET"), { exposeHeaders: ["x\r\ny: z"] })).toThrow(
      new DiagnosticError("HAMUR_E2313", 'handleCors: invalid exposed header "x\\r\\ny: z"'),
    )
  })

  test("an anchored RegExp matches the serialized origin and reflects it", () => {
    const allow = (origin: string) =>
      simple({ origin: [subdomains], credentials: true }, origin).get("access-control-allow-origin")
    expect(allow("https://a.example.com")).toBe("https://a.example.com")
    expect(allow("https://example.com")).toBe("https://example.com")
    expect(allow("https://A.Example.com")).toBe("https://a.example.com")
    expect(allow("https://evilexample.com")).toBeNull()
    expect(allow("https://example.com.evil")).toBeNull()
    expect(allow("http://a.example.com")).toBeNull()
    expect(allow("https://a.example.com/")).toBeNull()
    expect(
      simple({ origin: ["https://a.test", subdomains] }, "https://a.test").get("access-control-allow-origin"),
    ).toBe("https://a.test")
    expect(simple({ origin: subdomains }, "https://b.example.com").get("vary")).toBe("Origin")
  })

  test("a RegExp not anchored at both ends throws", () => {
    expect(() => handleCors(event("GET"), { origin: [/example\.com$/] })).toThrow(
      new DiagnosticError("HAMUR_E2312", "handleCors: origin /example\\.com$/ must start with ^ and end with $"),
    )
    expect(() => handleCors(event("GET"), { origin: /^https:\/\/example\.com/ })).toThrow(
      new DiagnosticError(
        "HAMUR_E2312",
        "handleCors: origin /^https:\\/\\/example\\.com/ must start with ^ and end with $",
      ),
    )
    for (const origin of [/^https:\/\/a\.test\$/, /^https:\/\/a\.test|evil\.test$/]) {
      expect(() => handleCors(event("GET"), { origin })).toThrow(
        new DiagnosticError("HAMUR_E2312", `handleCors: origin ${origin} must start with ^ and end with $`),
      )
    }
    expect(simple({ origin: /^https:\/\/(a|b)\.test$/ }, "https://b.test").get("access-control-allow-origin")).toBe(
      "https://b.test",
    )
    expect(simple({ origin: /^https:\/\/[|a]\.test$/ }, "https://a.test").get("access-control-allow-origin")).toBe(
      "https://a.test",
    )
  })

  test("a RegExp with the g or y flag throws", () => {
    expect(() => handleCors(event("GET"), { origin: [/^https:\/\/a\.test$/g] })).toThrow(
      new DiagnosticError("HAMUR_E2312", "handleCors: origin /^https:\\/\\/a\\.test$/g must not use the g or y flag"),
    )
    expect(() => handleCors(event("GET"), { origin: [/^https:\/\/a\.test$/y] })).toThrow(
      new DiagnosticError("HAMUR_E2312", "handleCors: origin /^https:\\/\\/a\\.test$/y must not use the g or y flag"),
    )
  })

  test("with credentials, a RegExp not starting ^https: warns once per options object", () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      const options = { origin: /^.*\.example\.com$/, credentials: true }
      simple(options, "http://a.example.com")
      simple(options, "https://a.example.com")
      simple({ origin: /^https:\/\/.*\.example\.com$/, credentials: true }, "https://a.example.com")
      simple({ origin: /^.*\.other\.com$/ }, "https://a.other.com")
      expect(warn).toHaveBeenCalledTimes(1)
      expect(JSON.parse(String(warn.mock.calls[0]![0]))).toMatchObject({
        level: "warn",
        name: "hamur",
        msg: diagnostic(
          "HAMUR_W2005",
          "handleCors: origin /^.*\\.example\\.com$/ with credentials also matches http: origins; start it with ^https:",
        ),
      })
    } finally {
      warn.mockRestore()
    }
  })

  test("a RegExp with the v flag throws", () => {
    expect(() => handleCors(event("GET"), { origin: [new RegExp("^https://[[a-z]--[x]]\\.test$", "v")] })).toThrow(
      new DiagnosticError(
        "HAMUR_E2312",
        "handleCors: origin /^https:\\/\\/[[a-z]--[x]]\\.test$/v must not use the v flag",
      ),
    )
  })

  test("preflight.status 200 answers 200; the default is 204; another status throws", () => {
    expect(handleCors(preflight("https://a.test"), { preflight: { status: 200 } })!.status).toBe(200)
    expect(
      handleCors(preflight("https://evil.test"), { origin: "https://a.test", preflight: { status: 200 } })!.status,
    ).toBe(200)
    expect(handleCors(preflight("https://a.test"), { preflight: {} })!.status).toBe(204)
    expect(() => handleCors(event("GET"), { preflight: { status: 201 as 200 } })).toThrow(
      new DiagnosticError("HAMUR_E2315", "handleCors: preflight.status must be 200 or 204"),
    )
  })
})

describe("handleCors: error responses", () => {
  test("a 404 or 422 from a CORS route keeps the CORS headers", async () => {
    const { createAppHandler } = await import("../runtime/handler.ts")
    const { createError } = await import("../app/error.ts")
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) } as never,
      rootId: "r",
      serverMiddleware: [
        {
          name: "cors",
          handler: async () => ({
            default: (e: Parameters<typeof handleCors>[0]) =>
              handleCors(e, { origin: "https://a.test", credentials: true }),
          }),
        },
      ],
      serverRoutes: rawRoutes([
        {
          name: "api-x",
          path: "/api/x",
          handler: async () => ({
            default: () => {
              throw createError({ status: 422, message: "bad" })
            },
          }),
        },
      ]),
    })
    const headers = { origin: "https://a.test", accept: "application/json" }
    const invalid = await handler.fetch(new Request("http://localhost/api/x", { headers }))
    expect(invalid.status).toBe(422)
    expect(invalid.headers.get("access-control-allow-origin")).toBe("https://a.test")
    expect(invalid.headers.get("access-control-allow-credentials")).toBe("true")
    expect(invalid.headers.get("vary")).toBe("Origin, accept")
    const missing = await handler.fetch(
      new Request("http://localhost/api/none", { headers: { ...headers, accept: "text/html" } }),
    )
    expect(missing.status).toBe(404)
    expect(missing.headers.get("access-control-allow-origin")).toBe("https://a.test")
  })
})
