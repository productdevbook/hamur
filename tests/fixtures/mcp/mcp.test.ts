import { afterAll, describe, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const MODERN = "2026-07-28"
const LEGACY = "2025-11-25"
const VERSION_KEY = "io.modelcontextprotocol/protocolVersion"
const CAPABILITIES_KEY = "io.modelcontextprotocol/clientCapabilities"
const META = { [VERSION_KEY]: MODERN, [CAPABILITIES_KEY]: {} }
const SERVER_INFO = { "io.modelcontextprotocol/serverInfo": { name: "mcp-fixture", version: "1.2.3" } }
const INSTRUCTIONS = "Tools for the fixture's posts."

const RUN_QUERY_INPUT = {
  type: "object",
  properties: {
    region: { type: "string", description: "Where the query runs", "x-mcp-header": "Region" },
    query: { type: "string" },
  },
  required: ["region", "query"],
}
const LIST_POSTS_INPUT = {
  type: "object",
  properties: { limit: { type: "integer", maximum: 50 } },
  required: ["limit"],
}
const LIST_POSTS_OUTPUT = {
  type: "array",
  items: {
    type: "object",
    properties: { id: { type: "string" }, title: { type: "string" } },
    required: ["id", "title"],
  },
}
const RUN_QUERY = {
  name: "runQuery",
  title: "Run a query",
  description: "Runs a query in one region",
  inputSchema: RUN_QUERY_INPUT,
  annotations: { openWorldHint: false },
}
const LIST_POSTS = {
  name: "listPosts",
  description: "Lists the newest posts",
  inputSchema: LIST_POSTS_INPUT,
  annotations: { readOnlyHint: true },
}
const CAPABILITIES = { tools: {}, resources: {}, prompts: {} }
const LISTED = { ttlMs: 300000, cacheScope: "private" }
const READ = { ttlMs: 0, cacheScope: "private" }
const ABOUT = { uri: "fixture://about", name: "about", title: "About", description: "What the fixture is" }
const POST_TEMPLATE = {
  uriTemplate: "posts://{id}",
  name: "post",
  title: "Post",
  description: "One post as JSON",
  mimeType: "application/json",
}
const PROMPTS = [
  {
    name: "review",
    title: "Review",
    description: "Ask for a review of a draft",
    arguments: [
      { name: "id", description: "The post id", required: true },
      { name: "tone", required: false },
    ],
  },
  { name: "chat", description: "Starts a conversation", arguments: [] },
  { name: "broken", description: "Returns a number", arguments: [] },
]
const ABOUT_TEXT = { uri: "fixture://about", mimeType: "text/plain", text: "A fixture for MCP resources." }
const REVIEW = {
  description: "Ask for a review of a draft",
  messages: [{ role: "user", content: { type: "text", text: "Review post 1 in a kind tone." } }],
}
const METADATA_URL = "http://localhost/.well-known/oauth-protected-resource/mcp"

type HeaderMap = Record<string, string | null>

const fixtures: Fixture[] = []

afterAll(async () => {
  for (const fixture of fixtures) await fixture.close()
})

const base64 = (text: string) => "=?base64?" + btoa(String.fromCharCode(...new TextEncoder().encode(text))) + "?="

describe.each(["bun", "node", "cloudflare"])("%s preset", (preset) => {
  let app: Fixture

  const post = (body: unknown, headers: HeaderMap = {}, path = "/mcp") => {
    const sent = new Headers({ "content-type": "application/json", accept: "application/json, text/event-stream" })
    for (const [name, value] of Object.entries(headers)) {
      if (value === null) sent.delete(name)
      else sent.set(name, value)
    }
    return app.fetch(path, {
      method: "POST",
      headers: sent,
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  }
  const modern = (method: string, params: Record<string, unknown> = {}, headers: HeaderMap = {}, path?: string) => {
    const named =
      method === "tools/call" || method === "prompts/get"
        ? { "mcp-name": String(params.name) }
        : method === "resources/read"
          ? { "mcp-name": String(params.uri) }
          : {}
    return post(
      { jsonrpc: "2.0", id: 1, method, params: { ...params, _meta: META } },
      { "mcp-protocol-version": MODERN, "mcp-method": method, ...named, ...headers },
      path,
    )
  }
  const legacy = (method: string, params?: Record<string, unknown>, headers: HeaderMap = {}) =>
    post(
      { jsonrpc: "2.0", id: 1, method, ...(params ? { params } : {}) },
      { "mcp-protocol-version": LEGACY, ...headers },
    )
  const result = async (response: Response) => {
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/json")
    expect(response.headers.get("mcp-session-id")).toBeNull()
    const body = (await response.json()) as { jsonrpc: string; id: number; result: Record<string, unknown> }
    expect(body.jsonrpc).toBe("2.0")
    expect(body.id).toBe(1)
    return body.result
  }
  const refused = async (response: Response, status: number) => {
    expect(response.status).toBe(status)
    return response.json()
  }
  const call = (name: string, args: unknown, headers: HeaderMap = {}) =>
    modern("tools/call", { name, arguments: args }, headers)
  const read = (uri: string, headers: HeaderMap = {}) => modern("resources/read", { uri }, headers)
  const failure = (code: number, message: string, data?: unknown) => ({
    jsonrpc: "2.0",
    id: 1,
    error: { code, message, ...(data !== undefined ? { data } : {}) },
  })

  test("builds", async () => {
    app = await buildFixture("mcp", { preset })
    fixtures.push(app)
  }, 120_000)

  describe("modern requests", () => {
    test("server/discover answers the versions, the capabilities, the instructions and the cache fields", async () => {
      expect(await result(await modern("server/discover"))).toEqual({
        resultType: "complete",
        supportedVersions: [MODERN, LEGACY],
        capabilities: CAPABILITIES,
        instructions: INSTRUCTIONS,
        ttlMs: 300000,
        cacheScope: "private",
        _meta: SERVER_INFO,
      })
    })

    test("tools/list lists both tools in written order with their schemas and annotations", async () => {
      expect(await result(await modern("tools/list"))).toEqual({
        resultType: "complete",
        tools: [RUN_QUERY, { ...LIST_POSTS, outputSchema: LIST_POSTS_OUTPUT }],
        ttlMs: 300000,
        cacheScope: "private",
        _meta: SERVER_INFO,
      })
      expect(await (await modern("tools/list", { cursor: "x" })).json()).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32602, message: "Invalid cursor" },
      })
    })

    test("tools/call runs the tool with a matching Mcp-Param-* header, plain or base64", async () => {
      const args = { region: "us-west1", query: "SELECT 1" }
      const answer = {
        resultType: "complete",
        content: [{ type: "text", text: "us-west1: SELECT 1" }],
        _meta: SERVER_INFO,
      }
      expect(await result(await call("runQuery", args, { "mcp-param-region": "us-west1" }))).toEqual(answer)
      expect(
        await result(
          await call("runQuery", args, { "mcp-param-region": base64("us-west1"), "mcp-name": base64("runQuery") }),
        ),
      ).toEqual(answer)
    })

    test("an array output is text and structuredContent", async () => {
      expect(await result(await call("listPosts", { limit: 1 }))).toEqual({
        resultType: "complete",
        content: [{ type: "text", text: JSON.stringify([{ id: "1", title: "Hello" }]) }],
        structuredContent: [{ id: "1", title: "Hello" }],
        _meta: SERVER_INFO,
      })
    })

    test("input issues, a middleware refusal, a HamurError below 500 and a masked throw are isError results", async () => {
      const isError = (text: string) => ({
        resultType: "complete",
        content: [{ type: "text", text }],
        isError: true,
        _meta: SERVER_INFO,
      })
      expect(await result(await call("listPosts", { limit: 99 }))).toEqual(
        isError("limit: Number must be less than or equal to 50"),
      )
      expect(await result(await call("listPosts", { limit: 1 }, { "x-deny": "1" }))).toEqual(
        isError("Posts are closed"),
      )
      expect(
        await result(await call("runQuery", { region: "eu", query: "missing" }, { "mcp-param-region": "eu" })),
      ).toEqual(isError("No such table"))
      const masked = await call("runQuery", { region: "eu", query: "boom" }, { "mcp-param-region": "eu" })
      const text = await masked.text()
      expect(text).not.toContain("s3cret")
      expect(JSON.parse(text).result).toEqual(isError("Internal error"))
    })

    test("an unknown tool is -32602 with 200", async () => {
      expect(await refused(await call("deletePosts", {}), 200)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32602, message: "Unknown tool: deletePosts" },
      })
    })

    test("a missing or different Mcp-Param-* header is 400 -32020", async () => {
      const args = { region: "us-west1", query: "SELECT 1" }
      expect(await refused(await call("runQuery", args), 400)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32020, message: "Header mismatch: Mcp-Param-Region header is missing" },
      })
      expect(await refused(await call("runQuery", args, { "mcp-param-region": "us-east1" }), 400)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: {
          code: -32020,
          message: "Header mismatch: Mcp-Param-Region header value 'us-east1' does not match body value 'us-west1'",
        },
      })
    })

    test("ping and any other unknown method are 404 -32601", async () => {
      expect(await refused(await modern("ping"), 404)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32601, message: "Method not found: ping" },
      })
      expect(await refused(await modern("logging/setLevel", { level: "info" }), 404)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32601, message: "Method not found: logging/setLevel" },
      })
    })

    test("the version header: missing -32020, unsupported -32022, different from _meta -32020", async () => {
      expect(await refused(await modern("tools/list", {}, { "mcp-protocol-version": null }), 400)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32020, message: "Header mismatch: MCP-Protocol-Version header is missing" },
      })
      expect(await refused(await modern("tools/list", {}, { "mcp-protocol-version": "2025-06-18" }), 400)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: {
          code: -32022,
          message: "Unsupported protocol version",
          data: { supported: [MODERN, LEGACY], requested: "2025-06-18" },
        },
      })
      const other = await post(
        { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: { ...META, [VERSION_KEY]: "2027-01-01" } } },
        { "mcp-protocol-version": MODERN, "mcp-method": "tools/list" },
      )
      expect(await refused(other, 400)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: {
          code: -32020,
          message:
            "Header mismatch: MCP-Protocol-Version header value '2026-07-28' does not match body value '2027-01-01'",
        },
      })
    })

    test("a missing _meta field is 400 -32602", async () => {
      const without = (meta: Record<string, unknown>) =>
        post(
          { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: meta } },
          { "mcp-protocol-version": MODERN, "mcp-method": "tools/list" },
        )
      expect(await refused(await without({ [CAPABILITIES_KEY]: {} }), 400)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: {
          code: -32602,
          message: 'Invalid params: _meta["io.modelcontextprotocol/protocolVersion"] is required',
        },
      })
      expect(await refused(await without({ [VERSION_KEY]: MODERN }), 400)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: {
          code: -32602,
          message: 'Invalid params: _meta["io.modelcontextprotocol/clientCapabilities"] must be an object',
        },
      })
    })

    test("a missing or wrong Mcp-Method or Mcp-Name is 400 -32020, plain and base64", async () => {
      const mismatch = (message: string) => ({ jsonrpc: "2.0", id: 1, error: { code: -32020, message } })
      expect(await refused(await modern("tools/list", {}, { "mcp-method": null }), 400)).toEqual(
        mismatch("Header mismatch: Mcp-Method header is missing"),
      )
      expect(
        await refused(
          await modern("tools/call", { name: "listPosts", arguments: { limit: 1 } }, { "mcp-method": "tools/list" }),
          400,
        ),
      ).toEqual(
        mismatch("Header mismatch: Mcp-Method header value 'tools/list' does not match body value 'tools/call'"),
      )
      expect(await refused(await call("listPosts", { limit: 1 }, { "mcp-name": null }), 400)).toEqual(
        mismatch("Header mismatch: Mcp-Name header is missing"),
      )
      expect(await refused(await call("listPosts", { limit: 1 }, { "mcp-name": "runQuery" }), 400)).toEqual(
        mismatch("Header mismatch: Mcp-Name header value 'runQuery' does not match body value 'listPosts'"),
      )
      expect(await refused(await call("listPosts", { limit: 1 }, { "mcp-name": base64("runQuery") }), 400)).toEqual(
        mismatch("Header mismatch: Mcp-Name header value 'runQuery' does not match body value 'listPosts'"),
      )
      expect(await refused(await call("listPosts", { limit: 1 }, { "mcp-name": "=?base64?***?=" }), 400)).toEqual(
        mismatch("Header mismatch: Mcp-Name header value is not valid base64"),
      )
    })
  })

  describe("modern resources and prompts", () => {
    test("each list carries its entries in written order, resultType, ttlMs, cacheScope and serverInfo", async () => {
      expect(await result(await modern("resources/list"))).toEqual({
        resultType: "complete",
        resources: [ABOUT],
        ...LISTED,
        _meta: SERVER_INFO,
      })
      expect(await result(await modern("resources/templates/list"))).toEqual({
        resultType: "complete",
        resourceTemplates: [POST_TEMPLATE],
        ...LISTED,
        _meta: SERVER_INFO,
      })
      expect(await result(await modern("prompts/list"))).toEqual({
        resultType: "complete",
        prompts: PROMPTS,
        ...LISTED,
        _meta: SERVER_INFO,
      })
      for (const method of ["resources/list", "resources/templates/list", "prompts/list"])
        expect(await (await modern(method, { cursor: "x" })).json()).toEqual(failure(-32602, "Invalid cursor"))
    })

    test("resources/read answers a uri entry and a template match, with ttlMs 0", async () => {
      expect(await result(await read("fixture://about"))).toEqual({
        resultType: "complete",
        contents: [ABOUT_TEXT],
        ...READ,
        _meta: SERVER_INFO,
      })
      expect(await result(await read("posts://1"))).toEqual({
        resultType: "complete",
        contents: [
          { uri: "posts://1", mimeType: "application/json", text: JSON.stringify({ id: "1", title: "Hello" }) },
        ],
        ...READ,
        _meta: SERVER_INFO,
      })
      expect(await result(await read("posts://a%20b"))).toEqual({
        resultType: "complete",
        contents: [
          { uri: "posts://a%20b", mimeType: "application/json", text: JSON.stringify({ id: "a b", title: "Spaced" }) },
        ],
        ...READ,
        _meta: SERVER_INFO,
      })
    })

    test("a miss is -32602 with data.uri, whether no entry matches or the handler throws a 404", async () => {
      for (const uri of ["posts://9", "fixture://nope", "posts://1/more"])
        expect(await refused(await read(uri), 200)).toEqual(failure(-32602, "Resource not found: " + uri, { uri }))
    })

    test("a refusal is its status as the code; input issues -32602; a throw -32603 masked", async () => {
      expect(await refused(await read("posts://1", { "x-deny": "1" }), 200)).toEqual(
        failure(403, "Posts are closed", { status: 403 }),
      )
      expect(await refused(await read("posts://teapot"), 200)).toEqual(failure(418, "I am a teapot", { status: 418 }))
      expect(await refused(await read("posts://x"), 200)).toEqual(
        failure(-32602, 'Invalid arguments for resource "post"', {
          issues: [{ path: ["id"], message: "Reserved id" }],
        }),
      )
      const masked = await read("posts://boom")
      const text = await masked.text()
      expect(text).not.toContain("s3cret")
      expect(JSON.parse(text)).toEqual(failure(-32603, "Internal error"))
    })

    test("an encoded / in a template variable is a miss", async () => {
      expect(await refused(await read("posts://1%2Fmore"), 200)).toEqual(
        failure(-32602, "Resource not found: posts://1%2Fmore", { uri: "posts://1%2Fmore" }),
      )
    })

    test("a tool's JSON text is taint-checked: a tainted object inside the value is -32603, never sent", async () => {
      const response = await modern("tools/call", { name: "leak", arguments: {} }, {}, "/mcp-leak")
      const text = await response.text()
      expect(response.status).toBe(200)
      expect(text).not.toContain("sk-live")
      expect(JSON.parse(text)).toEqual(failure(-32603, "Internal error"))
    })

    test("resources/read checks Mcp-Name against the uri", async () => {
      expect(await refused(await read("posts://1", { "mcp-name": "posts://2" }), 400)).toEqual(
        failure(-32020, "Header mismatch: Mcp-Name header value 'posts://2' does not match body value 'posts://1'"),
      )
      expect(await refused(await read("posts://1", { "mcp-name": null }), 400)).toEqual(
        failure(-32020, "Header mismatch: Mcp-Name header is missing"),
      )
    })

    test("prompts/get answers a string as one user message and messages as they are", async () => {
      expect(
        await result(await modern("prompts/get", { name: "review", arguments: { id: "1", tone: "kind" } })),
      ).toEqual({ resultType: "complete", ...REVIEW, _meta: SERVER_INFO })
      expect(await result(await modern("prompts/get", { name: "chat" }))).toEqual({
        resultType: "complete",
        description: "Starts a conversation",
        messages: [
          { role: "user", content: { type: "text", text: "Hello" } },
          { role: "assistant", content: { type: "text", text: "Hi, which post?" } },
        ],
        _meta: SERVER_INFO,
      })
    })

    test("prompts/get: unknown -32602, input issues -32602, another shape -32603", async () => {
      expect(await refused(await modern("prompts/get", { name: "nope" }), 200)).toEqual(
        failure(-32602, "Unknown prompt: nope"),
      )
      expect(await refused(await modern("prompts/get", { name: "review", arguments: {} }), 200)).toEqual(
        failure(-32602, 'Invalid arguments for prompt "review": id: Required', {
          issues: [{ path: ["id"], message: "Required" }],
        }),
      )
      expect(await refused(await modern("prompts/get", { name: "broken" }), 200)).toEqual(
        failure(-32603, "Internal error"),
      )
    })
  })

  describe("legacy requests", () => {
    test("initialize answers 2025-11-25 whatever the client asked, without a version header", async () => {
      const response = await post(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "client", version: "1" } },
        },
        {},
      )
      expect(await result(response)).toEqual({
        resultType: "complete",
        protocolVersion: LEGACY,
        capabilities: CAPABILITIES,
        serverInfo: { name: "mcp-fixture", version: "1.2.3" },
        instructions: INSTRUCTIONS,
        _meta: SERVER_INFO,
      })
    })

    test("ping answers an empty result", async () => {
      expect(await result(await legacy("ping"))).toEqual({ resultType: "complete", _meta: SERVER_INFO })
    })

    test("tools/list leaves out the array outputSchema", async () => {
      expect(await result(await legacy("tools/list"))).toEqual({
        resultType: "complete",
        tools: [RUN_QUERY, LIST_POSTS],
        ttlMs: 300000,
        cacheScope: "private",
        _meta: SERVER_INFO,
      })
    })

    test("tools/call needs no Mcp-* header and gives no structuredContent for an array output", async () => {
      expect(
        await result(await legacy("tools/call", { name: "runQuery", arguments: { region: "eu", query: "SELECT 2" } })),
      ).toEqual({ resultType: "complete", content: [{ type: "text", text: "eu: SELECT 2" }], _meta: SERVER_INFO })
      expect(await result(await legacy("tools/call", { name: "listPosts", arguments: { limit: 2 } }))).toEqual({
        resultType: "complete",
        content: [
          {
            type: "text",
            text: JSON.stringify([
              { id: "1", title: "Hello" },
              { id: "2", title: "Again" },
            ]),
          },
        ],
        _meta: SERVER_INFO,
      })
      expect(await result(await legacy("tools/call", { name: "listPosts", arguments: { limit: "x" } }))).toEqual({
        resultType: "complete",
        content: [{ type: "text", text: "limit: Expected an integer" }],
        isError: true,
        _meta: SERVER_INFO,
      })
      expect(await refused(await legacy("tools/call", { name: "deletePosts" }), 200)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32602, message: "Unknown tool: deletePosts" },
      })
    })

    test("an Mcp-Method, Mcp-Name or Mcp-Param-* header a legacy client sends must match the body", async () => {
      const args = { name: "runQuery", arguments: { region: "eu", query: "SELECT 2" } }
      expect(await refused(await legacy("tools/call", args, { "mcp-method": "tools/list" }), 400)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: {
          code: -32020,
          message: "Header mismatch: Mcp-Method header value 'tools/list' does not match body value 'tools/call'",
        },
      })
      expect(await refused(await legacy("tools/call", args, { "mcp-name": "listPosts" }), 400)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: {
          code: -32020,
          message: "Header mismatch: Mcp-Name header value 'listPosts' does not match body value 'runQuery'",
        },
      })
      expect(await refused(await legacy("tools/call", args, { "mcp-param-region": "us" }), 400)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: {
          code: -32020,
          message: "Header mismatch: Mcp-Param-Region header value 'us' does not match body value 'eu'",
        },
      })
      expect(
        await result(
          await legacy("tools/call", args, {
            "mcp-method": "tools/call",
            "mcp-name": "runQuery",
            "mcp-param-region": "eu",
          }),
        ),
      ).toEqual({ resultType: "complete", content: [{ type: "text", text: "eu: SELECT 2" }], _meta: SERVER_INFO })
    })

    test("resources and prompts answer as in the modern era, without Mcp-* headers", async () => {
      expect(await result(await legacy("resources/list"))).toEqual({
        resultType: "complete",
        resources: [ABOUT],
        ...LISTED,
        _meta: SERVER_INFO,
      })
      expect(await result(await legacy("resources/templates/list"))).toEqual({
        resultType: "complete",
        resourceTemplates: [POST_TEMPLATE],
        ...LISTED,
        _meta: SERVER_INFO,
      })
      expect(await result(await legacy("resources/read", { uri: "fixture://about" }))).toEqual({
        resultType: "complete",
        contents: [ABOUT_TEXT],
        ...READ,
        _meta: SERVER_INFO,
      })
      expect(await refused(await legacy("resources/read", { uri: "posts://9" }), 200)).toEqual(
        failure(-32602, "Resource not found: posts://9", { uri: "posts://9" }),
      )
      expect(await result(await legacy("prompts/list"))).toEqual({
        resultType: "complete",
        prompts: PROMPTS,
        ...LISTED,
        _meta: SERVER_INFO,
      })
      expect(
        await result(await legacy("prompts/get", { name: "review", arguments: { id: "1", tone: "kind" } })),
      ).toEqual({ resultType: "complete", ...REVIEW, _meta: SERVER_INFO })
    })

    test("server/discover is not a legacy method", async () => {
      expect(await refused(await legacy("server/discover"), 404)).toEqual({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32601, message: "Method not found: server/discover" },
      })
    })
  })

  describe("both eras", () => {
    test("a notification answers 202 with no body", async () => {
      for (const version of [MODERN, LEGACY]) {
        const response = await post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          { "mcp-protocol-version": version },
        )
        expect(response.status).toBe(202)
        expect(await response.text()).toBe("")
      }
      expect(
        (await post({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 1 } }, {})).status,
      ).toBe(202)
    })

    test("GET and DELETE answer 405 with Allow: POST", async () => {
      for (const method of ["GET", "DELETE"]) {
        const response = await app.fetch("/mcp", { method, headers: { "mcp-session-id": "abc" } })
        expect(response.status).toBe(405)
        expect(response.headers.get("allow")).toBe("POST")
      }
    })

    test("a foreign Origin answers 403; the request's own origin passes", async () => {
      for (const version of [MODERN, LEGACY]) {
        const response = await modern(
          "tools/list",
          {},
          { origin: "https://evil.test", "mcp-protocol-version": version },
        )
        expect(response.status).toBe(403)
        expect(await response.text()).toBe(
          '{"jsonrpc":"2.0","error":{"code":-32600,"message":"Origin https://evil.test is not allowed"}}',
        )
      }
      expect((await modern("tools/list", {}, { origin: "http://localhost" })).status).toBe(200)
      expect((await modern("tools/list", {}, { origin: null })).status).toBe(200)
    })

    test("Origin: null, another port and a host that is neither loopback nor in server.allowedHosts answer 403", async () => {
      for (const origin of ["null", "http://localhost:8080"]) {
        expect(await refused(await modern("tools/list", {}, { origin }), 403)).toEqual({
          jsonrpc: "2.0",
          error: { code: -32600, message: "Origin " + origin + " is not allowed" },
        })
      }
      const rebound = await modern("tools/list", {}, { origin: "http://rebind.test" }, "http://rebind.test/mcp")
      expect(await refused(rebound, 403)).toEqual({
        jsonrpc: "2.0",
        error: { code: -32600, message: "Origin http://rebind.test is not allowed" },
      })
      expect((await modern("tools/list", {}, { origin: "http://rebind.test" }, "http://127.0.0.1/mcp")).status).toBe(
        403,
      )
    })

    test("the endpoint's middleware answers before any MCP message is read", async () => {
      expect((await modern("tools/list", {}, { "x-token": "wrong" })).status).toBe(401)
      expect((await post("{", { "x-token": "wrong" })).status).toBe(401)
    })

    test("the protected-resource metadata is served at the well-known path, GET and HEAD only", async () => {
      const response = await app.fetch("/.well-known/oauth-protected-resource/mcp")
      expect(response.status).toBe(200)
      expect(response.headers.get("content-type")).toBe("application/json")
      expect(response.headers.get("cache-control")).toBe("private, max-age=3600")
      expect(await response.json()).toEqual({
        resource: "http://localhost/mcp",
        authorization_servers: ["https://auth.example.com"],
        scopes_supported: ["posts:read"],
        bearer_methods_supported: ["header"],
      })
      const posted = await app.fetch("/.well-known/oauth-protected-resource/mcp", { method: "POST" })
      expect(posted.status).toBe(405)
      expect(posted.headers.get("allow")).toBe("GET, HEAD")
    })

    test("a 401 for the endpoint, from either middleware list, names the metadata unless it sets WWW-Authenticate itself", async () => {
      const challenge = 'Bearer resource_metadata="' + METADATA_URL + '"'
      for (const version of [MODERN, LEGACY]) {
        const endpoint = await modern("tools/list", {}, { "x-token": "wrong", "mcp-protocol-version": version })
        expect(endpoint.status).toBe(401)
        expect(endpoint.headers.get("www-authenticate")).toBe(challenge)
      }
      const step = await modern("tools/list", {}, { "x-gate": "closed" })
      expect(step.status).toBe(401)
      expect(step.headers.get("www-authenticate")).toBe(challenge)
      const own = await modern("tools/list", {}, { "x-gate": "own" })
      expect(own.status).toBe(401)
      expect(own.headers.get("www-authenticate")).toBe('Bearer error="invalid_token"')
      const metadata = await app.fetch("/.well-known/oauth-protected-resource/mcp", { headers: { "x-gate": "token" } })
      expect(metadata.status).toBe(200)
      expect(((await metadata.json()) as { resource: string }).resource).toBe("http://localhost/mcp")
      const tokenless = await modern("tools/list", {}, { "x-gate": "token" })
      expect(tokenless.status).toBe(401)
      expect(tokenless.headers.get("www-authenticate")).toBe(challenge)
      const elsewhere = await app.fetch("/other", { headers: { "x-gate": "closed" } })
      expect(elsewhere.status).toBe(401)
      expect(elsewhere.headers.get("www-authenticate")).toBeNull()
    })

    test("array params are 400 -32602", async () => {
      expect(
        await refused(
          await post({ jsonrpc: "2.0", id: 1, method: "tools/list", params: [] }, { "mcp-protocol-version": LEGACY }),
          400,
        ),
      ).toEqual({ jsonrpc: "2.0", id: 1, error: { code: -32602, message: "Invalid params: params must be an object" } })
    })

    test("a batch is 400 -32600 without an id; text that is not JSON is 400 -32700; a null id is 400 -32600", async () => {
      expect(
        await refused(
          await post([{ jsonrpc: "2.0", id: 1, method: "tools/list" }], { "mcp-protocol-version": LEGACY }),
          400,
        ),
      ).toEqual({
        jsonrpc: "2.0",
        error: { code: -32600, message: "MCP has no batches: send one JSON-RPC message per request" },
      })
      expect(await refused(await post("{", { "mcp-protocol-version": MODERN }), 400)).toEqual({
        jsonrpc: "2.0",
        error: { code: -32700, message: "Parse error" },
      })
      expect(
        await refused(
          await post({ jsonrpc: "2.0", id: null, method: "tools/list" }, { "mcp-protocol-version": LEGACY }),
          400,
        ),
      ).toEqual({ jsonrpc: "2.0", error: { code: -32600, message: "Invalid Request" } })
    })

    test("another content type answers 415 and an Accept without JSON 406", async () => {
      expect((await modern("tools/list", {}, { "content-type": "text/plain" })).status).toBe(415)
      const response = await modern("tools/list", {}, { accept: "text/event-stream" })
      expect(response.status).toBe(406)
      expect(await response.text()).toContain("MCP needs accept: application/json")
    })
  })
})
