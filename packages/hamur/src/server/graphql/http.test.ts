import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { createError } from "../../app/error.ts"
import { resolveGraphQL, type GraphQLConfig, type ResolvedGraphQLConfig } from "../../config/graphql.ts"
import { createConsoleSink, createLogger } from "../../log/index.ts"
import type { ErrorReporter } from "../error-context.ts"
import { createEvent, setServerLogger } from "../event.ts"
import { GraphQLError } from "./errors.ts"
import { createGraphQL, type CreateGraphQLOptions } from "./http.ts"
import { parse } from "./parser.ts"
import { defineGraphQLContext, defineResolvers, defineScalar } from "./resolvers.ts"
import { buildSchema } from "./schema.ts"
import { validate } from "./validate.ts"

const sdl = `
type Query {
  hello(name: String): String!
  posts(first: Int): [Post!]!
  boom: String
  denied: String
  kept: String
  me: String
  nope: Int!
}
type Mutation { rename(title: String!): String! }
type Post { id: ID! title: String! author: Author! }
type Author { name: String! }
`

const built = buildSchema([{ file: "schema.graphql", document: parse(sdl) }])
const compact = built.compact!

const calls: string[] = []

function resolvers() {
  return defineResolvers({
    Query: {
      hello: (_p, { name }: { name?: string }) => `Hello ${name ?? "world"}`,
      posts: (_p, { first }: { first?: number }) =>
        Array.from({ length: first ?? 2 }, (_, i) => ({ id: String(i), title: `Post ${i}`, author: { name: "A" } })),
      boom: () => {
        throw new Error("password=hunter2 at db.internal")
      },
      denied: () => {
        throw createError({ status: 403, message: "Not allowed", data: { why: "role" } })
      },
      kept: () => {
        throw new GraphQLError("Kept message", { extensions: { code: "KEPT" } })
      },
      me: (_p, _a, context) => String((context as { user?: string }).user),
      nope: () => null as never,
    },
    Mutation: {
      rename: (_p, { title }: { title: string }) => {
        calls.push("rename")
        return title
      },
    },
  })
}

interface Setup {
  config?: GraphQLConfig
  dev?: boolean
  options?: Partial<CreateGraphQLOptions>
  onError?: (error: unknown) => void
  report?: ErrorReporter
}

function setup({ config = {}, dev = false, options = {}, onError, report }: Setup = {}) {
  const resolved = resolveGraphQL(
    { maskErrors: false, ...config },
    { dev, maxBodySize: 1048576 },
  ) as ResolvedGraphQLConfig
  const counts = { parse: 0, validate: 0 }
  const server = createGraphQL({
    config: resolved,
    schema: compact,
    resolvers: { resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: resolvers() }) }] },
    parse: ((...args: Parameters<typeof parse>) => {
      counts.parse++
      return parse(...args)
    }) as typeof parse,
    validate: ((...args: Parameters<typeof validate>) => {
      counts.validate++
      return validate(...args)
    }) as typeof validate,
    onError,
    dev,
    ...options,
  })
  async function call(
    input: string | Request,
    init?: RequestInit & { maxBodySize?: number },
    mutate?: (event: ReturnType<typeof createEvent>) => void,
  ) {
    const request = typeof input === "string" ? new Request(`http://localhost${input}`, init) : input
    const event = createEvent(request, {
      maxBodySize: init?.maxBodySize,
      ...(report
        ? { telemetry: { logger: createLogger({ sink: false }), requestIdHeader: "x-request-id", report } }
        : {}),
    })
    mutate?.(event)
    const response = await server.serve(event)
    const text = await response.text()
    return {
      response,
      text,
      json: () => JSON.parse(text) as Record<string, any>,
      status: response.status,
      type: response.headers.get("content-type"),
    }
  }
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    call("/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    })
  const get = (query: string, headers: Record<string, string> = {}) => call(`/api/graphql?${query}`, { headers })
  return { server, call, post, get, counts }
}

const MODERN = "application/graphql-response+json"
const modern = { accept: MODERN }
const legacy = { accept: "application/json" }

let errorLog: ReturnType<typeof spyOn>
beforeEach(() => {
  calls.length = 0
  setServerLogger(createLogger({ sink: createConsoleSink("json") }))
  errorLog = spyOn(console, "error").mockImplementation(() => {})
})
afterEach(() => errorLog.mockRestore())

describe("methods", () => {
  test("GET runs a query from the query string", async () => {
    const { get } = setup()
    const result = await get("query=%7Bhello%7D")
    expect(result.status).toBe(200)
    expect(result.json()).toEqual({ data: { hello: "Hello world" } })
  })

  test("GET takes variables and operationName as JSON and strings; an empty string is absent", async () => {
    const { get } = setup()
    const query = encodeURIComponent("query A($n: String) { hello(name: $n) } query B { hello }")
    const result = await get(
      `query=${query}&operationName=A&variables=${encodeURIComponent('{"n":"Ada"}')}&extensions=`,
    )
    expect(result.json()).toEqual({ data: { hello: "Hello Ada" } })
    expect((await get(`query=${query}&operationName=B`)).json()).toEqual({ data: { hello: "Hello world" } })
  })

  test("a mutation over GET is 405 with allow: POST and is not executed", async () => {
    const { get } = setup()
    const result = await get("query=" + encodeURIComponent('mutation { rename(title: "x") }'))
    expect(result.status).toBe(405)
    expect(result.response.headers.get("allow")).toBe("POST")
    expect(calls).toEqual([])
  })

  test("a mutation over POST runs", async () => {
    const { post } = setup()
    const result = await post({ query: 'mutation { rename(title: "x") }' })
    expect(result.json()).toEqual({ data: { rename: "x" } })
    expect(calls).toEqual(["rename"])
  })

  test("another method is 405 with allow: GET, POST", async () => {
    const { call } = setup()
    for (const method of ["PUT", "DELETE", "PATCH", "HEAD"]) {
      const result = await call("/api/graphql", { method })
      expect(result.status).toBe(405)
      expect(result.response.headers.get("allow")).toBe("GET, POST")
    }
  })
})

describe("POST body", () => {
  test("no content type or another content type is 415", async () => {
    const { call } = setup()
    expect((await call("/api/graphql", { method: "POST", body: '{"query":"{hello}"}' })).status).toBe(415)
    for (const type of [
      "text/plain",
      "application/x-www-form-urlencoded",
      "application/graphql",
      "application/json; charset=latin1",
    ]) {
      const result = await call("/api/graphql", {
        method: "POST",
        headers: { "content-type": type },
        body: '{"query":"{hello}"}',
      })
      expect(result.status).toBe(415)
    }
  })

  test("a utf-8 charset is accepted", async () => {
    const { post } = setup()
    const result = await post({ query: "{ hello }" }, { "content-type": "application/json; charset=UTF-8" })
    expect(result.status).toBe(200)
  })

  test("bad JSON, an empty body, an array and a non-object are 400", async () => {
    const { call } = setup()
    const send = (body?: string) =>
      call("/api/graphql", { method: "POST", headers: { "content-type": "application/json" }, body })
    expect((await send("{not json")).status).toBe(400)
    expect((await send()).status).toBe(400)
    expect((await send('[{"query":"{hello}"}]')).status).toBe(400)
    expect((await send('"{hello}"')).status).toBe(400)
  })

  test("parameter errors are 400", async () => {
    const { post, get } = setup()
    for (const body of [
      {},
      { query: "{hello}", documentId: "sha256:x" },
      { query: 5 },
      { query: "{hello}", variables: '{"a":1}' },
      { query: "{hello}", variables: [] },
      { query: "{hello}", extensions: [] },
      { query: "{hello}", operationName: 5 },
    ]) {
      const result = await post(body)
      expect(result.status, JSON.stringify(body)).toBe(400)
      expect(result.json().message).toBeString()
    }
    expect((await get("")).status).toBe(400)
    expect((await get("query=%7Bhello%7D&documentId=a")).status).toBe(400)
    expect((await get("query=%7Bhello%7D&variables=%5B%5D")).status).toBe(400)
    expect((await get("query=%7Bhello%7D&variables=nope")).status).toBe(400)
  })

  test("null parameters and unknown keys are ignored", async () => {
    const { post } = setup()
    const result = await post({ query: "{ hello }", operationName: null, variables: null, extensions: null, other: 1 })
    expect(result.json()).toEqual({ data: { hello: "Hello world" } })
  })

  test("a body above server.maxBodySize is 413", async () => {
    const { call } = setup()
    const result = await call("/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: `{ hello }${" ".repeat(200)}` }),
      maxBodySize: 50,
    })
    expect(result.status).toBe(413)
  })
})

describe("Accept", () => {
  test("the new media type, application/json, none and */*", async () => {
    const { get } = setup()
    const q = "query=%7Bhello%7D"
    expect((await get(q, modern)).type).toBe("application/graphql-response+json; charset=utf-8")
    expect((await get(q, legacy)).type).toBe("application/json; charset=utf-8")
    expect((await get(q)).type).toBe("application/json; charset=utf-8")
    expect((await get(q, { accept: "*/*" })).type).toBe("application/graphql-response+json; charset=utf-8")
    expect((await get(q, { accept: "application/*" })).type).toBe("application/graphql-response+json; charset=utf-8")
    expect((await get(q, { accept: "application/json, application/graphql-response+json" })).type).toBe(
      "application/graphql-response+json; charset=utf-8",
    )
  })

  test("neither acceptable is 406", async () => {
    const { get } = setup()
    const q = "query=%7Bhello%7D"
    expect((await get(q, { accept: "text/html" })).status).toBe(406)
    expect((await get(q, { accept: "application/xml, text/plain" })).status).toBe(406)
    expect((await get(q, { accept: "application/json;q=0, application/graphql-response+json;q=0" })).status).toBe(406)
    expect((await get(q, { accept: "*/*;q=0" })).status).toBe(406)
  })
})

describe("status codes", () => {
  type Row = [
    title: string,
    request: (s: ReturnType<typeof setup>, headers: Record<string, string>) => Promise<{ status: number; json(): any }>,
    modern: number,
    legacy: number,
    code?: string,
    config?: GraphQLConfig,
  ]
  const table: Row[] = [
    ["executed", (s, h) => s.post({ query: "{ hello }" }, h), 200, 200],
    ["executed with a field error", (s, h) => s.post({ query: "{ boom hello }" }, h), 200, 200],
    ["a parse error", (s, h) => s.post({ query: "{ hello" }, h), 400, 200, "GRAPHQL_PARSE_FAILED"],
    [
      "an unknown operationName",
      (s, h) => s.post({ query: "query A { hello }", operationName: "B" }, h),
      400,
      200,
      "OPERATION_NOT_FOUND",
    ],
    [
      "a missing operationName with several operations",
      (s, h) => s.post({ query: "query A { hello } query B { hello }" }, h),
      400,
      200,
      "OPERATION_NOT_FOUND",
    ],
    [
      "an unknown documentId",
      (s, h) => s.post({ documentId: "sha256:none" }, h),
      400,
      200,
      "PERSISTED_DOCUMENT_NOT_FOUND",
    ],
    [
      "a query refused by trusted documents",
      (s, h) => s.post({ query: "{ hello }" }, h),
      400,
      200,
      "PERSISTED_DOCUMENT_REQUIRED",
      { documents: "trusted" },
    ],
    ["a validation error", (s, h) => s.post({ query: "{ nothing }" }, h), 422, 200, "GRAPHQL_VALIDATION_FAILED"],
    [
      "a depth limit",
      (s, h) => s.post({ query: "{ posts { id } }" }, h),
      422,
      200,
      "DEPTH_LIMIT",
      { limits: { depth: 1 } },
    ],
    [
      "an alias limit",
      (s, h) => s.post({ query: "{ a: hello b: hello }" }, h),
      422,
      200,
      "ALIAS_LIMIT",
      { limits: { aliases: 1 } },
    ],
    [
      "a cost limit",
      (s, h) => s.post({ query: "{ posts(first: 50) { author { name } } }" }, h),
      422,
      200,
      "COST_LIMIT",
      { limits: { cost: 20 } },
    ],
    [
      "a variable coercion error",
      (s, h) => s.post({ query: "query($n: String!) { hello(name: $n) }" }, h),
      422,
      200,
      "BAD_USER_INPUT",
    ],
  ]

  for (const [title, request, modernStatus, legacyStatus, code, config] of table) {
    test(`${title}: ${modernStatus} / ${legacyStatus}`, async () => {
      const s = setup({ config })
      const a = await request(s, modern)
      const b = await request(s, legacy)
      expect([a.status, b.status]).toEqual([modernStatus, legacyStatus])
      if (code) {
        expect(a.json().errors[0].extensions.code).toBe(code)
        expect(Object.keys(a.json())).toEqual(["errors"])
        expect(Object.keys(b.json())).toEqual(["errors"])
      }
    })
  }

  test("resolvers that fail to load answer 500 under both media types, logged each time", async () => {
    const broken = setup({
      options: {
        resolvers: {
          resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: { Query: { hello: () => "x" } } }) }],
        },
      },
    })
    for (const headers of [modern, legacy]) {
      const result = await broken.post({ query: "{ hello }" }, headers)
      expect(result.status).toBe(500)
      expect(result.json().errors[0].extensions.code).toBe("INTERNAL_SERVER_ERROR")
      expect(result.json().errors[0].message).toBe("Internal server error")
    }
    expect(errorLog).toHaveBeenCalledTimes(2)
  })

  test("a load failure is not kept: the next request loads again", async () => {
    let attempts = 0
    const flaky = setup({
      options: {
        resolvers: {
          resolvers: [
            {
              file: "a.resolver.ts",
              load: async () => {
                if (attempts++ === 0) throw new Error("env not ready")
                return { default: resolvers() }
              },
            },
          ],
        },
      },
    })
    expect((await flaky.post({ query: "{ hello }" })).status).toBe(500)
    const second = await flaky.post({ query: "{ hello }" })
    expect(second.status).toBe(200)
    expect(second.json()).toEqual({ data: { hello: "Hello world" } })
    expect((await flaky.post({ query: "{ hello }" })).status).toBe(200)
    expect(attempts).toBe(2)
  })

  test("in dev the load error names the problem", async () => {
    const broken = setup({
      dev: true,
      options: {
        resolvers: {
          resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: { Query: { hello: () => "x" } } }) }],
        },
      },
    })
    const result = await broken.post({ query: "{ hello }" })
    expect(result.json().errors[0].message).toContain("The root field Query.posts has no resolver")
  })
})

describe("response body", () => {
  test("errors come before data", async () => {
    const { post } = setup()
    const result = await post({ query: "{ hello boom }" })
    expect(result.text.startsWith('{"errors":[')).toBe(true)
    expect(Object.keys(result.json())).toEqual(["errors", "data"])
  })

  test("a request error has errors and no data; the rule of a validation error is not written", async () => {
    const { post } = setup()
    const result = await post({ query: "{ nothing }" }, modern)
    expect(result.json()).toEqual({
      errors: [
        {
          message: 'Cannot query field "nothing" on type "Query".',
          locations: [{ line: 1, column: 3 }],
          extensions: { code: "GRAPHQL_VALIDATION_FAILED" },
        },
      ],
    })
    expect(result.text).not.toContain('"rule"')
  })

  test("headers set on the event are merged into the response", async () => {
    const { call } = setup()
    const result = await call("/api/graphql?query=%7Bhello%7D", {}, (event) =>
      event.response.headers.set("x-from-middleware", "yes"),
    )
    expect(result.response.headers.get("x-from-middleware")).toBe("yes")
    expect(result.type).toBe("application/json; charset=utf-8")
    const bad = await call("/api/graphql?query=%7Bhello", {}, (event) =>
      event.response.headers.set("x-from-middleware", "yes"),
    )
    expect(bad.response.headers.get("x-from-middleware")).toBe("yes")
    const notAllowed = await call("/api/graphql", { method: "PUT" }, (event) =>
      event.response.headers.set("x-from-middleware", "yes"),
    )
    expect(notAllowed.response.headers.get("x-from-middleware")).toBe("yes")
  })

  test("suggestions follow the config", async () => {
    const withSuggestions = await setup({ config: { suggestions: true } }).post({ query: "{ helo }" })
    expect(withSuggestions.json().errors[0].message).toContain('Did you mean "hello"?')
    const without = await setup({ config: { suggestions: false } }).post({ query: "{ helo }" })
    expect(without.json().errors[0].message).not.toContain("Did you mean")
  })
})

describe("masking", () => {
  test("with maskErrors on, an unexpected error is masked, logged and passed to the hook", async () => {
    const seen: unknown[] = []
    const { post } = setup({ config: { maskErrors: true }, onError: (error) => void seen.push(error) })
    const result = await post({ query: "{ boom hello }" })
    expect(result.status).toBe(200)
    expect(result.json()).toEqual({
      errors: [
        {
          message: "Internal server error",
          locations: [{ line: 1, column: 3 }],
          path: ["boom"],
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        },
      ],
      data: { boom: null, hello: "Hello world" },
    })
    expect(result.text).not.toContain("hunter2")
    expect(seen).toHaveLength(1)
    expect((seen[0] as Error).message).toBe("password=hunter2 at db.internal")
  })

  test("without a hook an unexpected error is reported to the error hook with phase graphql and its cause; the client gets only the masked answer", async () => {
    const reports: Array<{ error: unknown; phase: string; handled: boolean | undefined }> = []
    const { post } = setup({
      config: { maskErrors: true },
      report: async (error, _event, phase, options) => void reports.push({ error, phase, handled: options?.handled }),
    })
    const result = await post({ query: "{ boom denied hello }" })
    expect(result.text).not.toContain("hunter2")
    expect(reports).toHaveLength(1)
    expect(reports[0]).toMatchObject({ phase: "graphql", handled: undefined })
    expect((reports[0]!.error as Error).message).toBe("password=hunter2 at db.internal")
  })

  test("with maskErrors off the message is the error's own and the stack is an extension", async () => {
    const seen: unknown[] = []
    const { post } = setup({ config: { maskErrors: false }, onError: (error) => void seen.push(error) })
    const result = await post({ query: "{ boom }" })
    const [error] = result.json().errors
    expect(error.message).toBe("password=hunter2 at db.internal")
    expect(error.extensions.stack).toContain("password=hunter2")
    expect(seen).toHaveLength(1)
  })

  test("GraphQLError and HamurError are kept and do not reach the hook", async () => {
    const seen: unknown[] = []
    const { post } = setup({ config: { maskErrors: true }, onError: (error) => void seen.push(error) })
    const result = await post({ query: "{ denied kept }" })
    expect(result.status).toBe(200)
    expect(result.json().errors).toEqual([
      {
        message: "Not allowed",
        locations: [{ line: 1, column: 3 }],
        path: ["denied"],
        extensions: { status: 403, data: { why: "role" } },
      },
      { message: "Kept message", locations: [{ line: 1, column: 10 }], path: ["kept"], extensions: { code: "KEPT" } },
    ])
    expect(seen).toEqual([])
    expect(errorLog).not.toHaveBeenCalled()
  })

  test("a failing hook does not change the response", async () => {
    const { post } = setup({
      config: { maskErrors: true },
      onError: () => {
        throw new Error("hook failed")
      },
    })
    const result = await post({ query: "{ boom }" })
    expect(result.json().data).toEqual({ boom: null })
  })
})

describe("document cache and limits", () => {
  test("a document is parsed and validated once; invalid documents are cached too", async () => {
    const { post, counts } = setup()
    for (let i = 0; i < 3; i++) await post({ query: "{ hello }" })
    for (let i = 0; i < 3; i++) await post({ query: "{ nothing }" })
    for (let i = 0; i < 3; i++) await post({ query: "{ hello" })
    expect(counts).toEqual({ parse: 3, validate: 2 })
  })

  test("the cache holds cache.documents entries and drops the oldest", async () => {
    const { post, counts } = setup({ config: { cache: { documents: 2 } } })
    await post({ query: "{ a: hello }" })
    await post({ query: "{ b: hello }" })
    await post({ query: "{ a: hello }" })
    await post({ query: "{ c: hello }" })
    await post({ query: "{ b: hello }" })
    expect(counts.parse).toBe(4)
  })

  test("cache.documents 0 turns the cache off", async () => {
    const { post, counts } = setup({ config: { cache: { documents: 0 } } })
    await post({ query: "{ hello }" })
    await post({ query: "{ hello }" })
    expect(counts.parse).toBe(2)
  })

  test("documentBytes is refused before parsing", async () => {
    const { post, counts } = setup({ config: { limits: { documentBytes: 20 } } })
    const result = await post({ query: "{ hello  }  # padding padding" }, modern)
    expect(result.status).toBe(400)
    expect(result.json().errors[0].extensions.code).toBe("GRAPHQL_PARSE_FAILED")
    expect(counts.parse).toBe(0)
  })

  test("documentBytes counts UTF-8 bytes", async () => {
    const { post, counts } = setup({ config: { limits: { documentBytes: 20 } } })
    const result = await post({ query: "{ hello } # ççççççç" }, modern)
    expect(result.status).toBe(400)
    expect(counts.parse).toBe(0)
  })

  test("tokens stop the parser before validation and execution", async () => {
    const { post, counts } = setup({ config: { limits: { tokens: 3 } } })
    const result = await post({ query: "{ hello hello hello }" }, modern)
    expect(result.status).toBe(400)
    expect(result.json().errors[0].message).toContain("more than 3 tokens")
    expect(result.json().errors[0].extensions.code).toBe("GRAPHQL_PARSE_FAILED")
    expect(counts.validate).toBe(0)
  })
})

describe("documents", () => {
  const document = parse("query Greeting { hello }")
  const greeting = { document, depth: 1, aliases: 0 }

  test("a documentId skips parse and validation", async () => {
    const { post, counts } = setup({ options: { documents: { "sha256:greeting": greeting } } })
    const result = await post({ documentId: "sha256:greeting" })
    expect(result.json()).toEqual({ data: { hello: "Hello world" } })
    expect(counts).toEqual({ parse: 0, validate: 0 })
  })

  test("documents: trusted refuses a query in a build and takes it in dev", async () => {
    const build = setup({ config: { documents: "trusted" }, options: { documents: { "sha256:greeting": greeting } } })
    expect((await build.post({ query: "{ hello }" }, modern)).status).toBe(400)
    expect((await build.post({ documentId: "sha256:greeting" })).status).toBe(200)
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    const dev = setup({ dev: true, config: { documents: "trusted" } })
    expect((await dev.post({ query: "{ hello }" })).status).toBe(200)
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  test("without parse and validate a query is PERSISTED_DOCUMENT_REQUIRED", async () => {
    const { post } = setup({ options: { parse: undefined, validate: undefined } })
    const result = await post({ query: "{ hello }" }, modern)
    expect(result.status).toBe(400)
    expect(result.json().errors[0].extensions.code).toBe("PERSISTED_DOCUMENT_REQUIRED")
  })

  test("a documentId is not held to depth and aliases again, since the build refuses a document over them", async () => {
    const { post } = setup({
      config: { limits: { depth: 3 } },
      options: { documents: { "sha256:deep": { document, depth: 4, aliases: 0 } } },
    })
    const result = await post({ documentId: "sha256:deep" }, modern)
    expect(result.status).toBe(200)
    expect(result.json().errors).toBeUndefined()
  })

  test("an id that is a property of Object is unknown", async () => {
    const { post } = setup({ options: { documents: {} } })
    const result = await post({ documentId: "constructor" }, modern)
    expect(result.json().errors[0].extensions.code).toBe("PERSISTED_DOCUMENT_NOT_FOUND")
  })
})

describe("introspection and context", () => {
  test("__schema and __type are refused until introspection ships, __typename works", async () => {
    for (const introspection of [true, false]) {
      const { post } = setup({ config: { introspection } })
      const refused = await post({ query: "{ __schema { types { name } } }" }, modern)
      expect(refused.status).toBe(422)
      expect(refused.json().errors[0].extensions.code).toBe("INTROSPECTION_DISABLED")
      expect((await post({ query: '{ __type(name: "Query") { name } }' }, modern)).status).toBe(422)
      expect((await post({ query: "{ __typename }" })).json()).toEqual({ data: { __typename: "Query" } })
    }
  })

  test("the context is { event } merged with the factory result", async () => {
    const factory = defineGraphQLContext((event) => ({ user: `user of ${event.method}` }))
    const { post } = setup({
      options: {
        resolvers: {
          resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: resolvers() }) }],
          context: async () => ({ default: factory }),
        },
      },
    })
    expect((await post({ query: "{ me }" })).json()).toEqual({ data: { me: "user of POST" } })
  })

  test("a HamurError from the context factory is not swallowed", async () => {
    const { post } = setup({
      options: {
        resolvers: {
          resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: resolvers() }) }],
          context: async () => ({
            default: defineGraphQLContext(() => {
              throw createError({ status: 401, message: "Sign in" })
            }),
          }),
        },
      },
    })
    await expect(post({ query: "{ hello }" })).rejects.toMatchObject({ status: 401 })
  })

  test("the path is the config's", () => {
    expect(setup({ config: { path: "/gql" } }).server.path).toBe("/gql")
    expect(setup().server.path).toBe("/api/graphql")
  })

  test("a custom scalar in the schema is accepted by the loader", () => {
    expect(defineScalar({ serialize: (v: number) => v, parseValue: (v) => Number(v) }).parseLiteral).toBeFunction()
  })
})
