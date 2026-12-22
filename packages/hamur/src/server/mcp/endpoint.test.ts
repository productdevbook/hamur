import { join } from "node:path"
import { afterEach, beforeAll, describe, expect, test } from "bun:test"
import { createApp, linkPackages, type FakeApp } from "../../../../../tests/utils/app.ts"
import type { Handler } from "../../app/server-function.ts"
import { buildClient } from "../../build/client.ts"
import { createContext } from "../../build/context.ts"
import { doorFiles, functionTableModule, metaWithoutRoute } from "../../build/functions.ts"
import { serverEntryOptions } from "../../build/modules/server-entry.ts"
import { defineHandler, functionInternals } from "../../runtime/function.ts"
import { createEvent, eventInternals } from "../event.ts"
import { getOpenAPIDocument } from "../openapi.ts"
import type { LazyServerRoute } from "../routes.ts"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "../standard-schema.ts"
import type { McpPromptMessage } from "./protocol.ts"
import { installMcp } from "./endpoint.ts"
import { MCP_PROTOCOL_VERSIONS } from "./protocol.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../config/use.ts"))

type Schema = StandardSchemaV1 & StandardJSONSchemaV1

const schema = (json: Record<string, unknown>): Schema =>
  ({
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value: unknown) => ({ value }),
      jsonSchema: { input: () => json, output: () => json },
    },
  }) as Schema
const plain: StandardSchemaV1 = {
  "~standard": { version: 1, vendor: "test", validate: (value: unknown) => ({ value }) },
}
const described = { meta: { description: "Searches the posts" } }
const typed = <T>(json: Record<string, unknown>) =>
  schema(json) as unknown as StandardSchemaV1<unknown, T> & StandardJSONSchemaV1<unknown, T>

beforeAll(() => installMcp({ name: "test-app", version: "1.0.0" }))

describe("mcp definition errors", () => {
  const define = (options: unknown) => () => defineHandler(options as never)
  const tool = (options: Record<string, unknown> = {}) =>
    defineHandler({ ...described, handler: () => "ok", ...options } as never) as unknown as Handler<any, any>
  const toolsOf = (tools: Record<string, unknown>) => define({ route: "/mcp", mcp: { tools } })
  const ANSWER =
    "mcp cannot be used with handler, input, output, raw, status, events, cache, prerender, batch, live, jsonRpc or websocket: its tools answer"

  test("MCP_PROTOCOL_VERSIONS is the modern revision, then the legacy one", () => {
    expect(MCP_PROTOCOL_VERSIONS).toEqual(["2026-07-28", "2025-11-25"])
  })

  test("the endpoint needs a route, POST and no answering key", () => {
    expect(define({ mcp: { tools: {} } })).toThrow(new DiagnosticError("HAMUR_E2093", "mcp needs a route"))
    for (const key of [
      { handler: () => 1 },
      { input: plain },
      { output: plain },
      { raw: true },
      { status: 201 },
      { events: plain },
      { cache: {} },
      { prerender: true },
      { batch: true },
      { live: true },
      { jsonRpc: { methods: {} } },
      { websocket: {} },
    ]) {
      expect(define({ route: "/mcp", mcp: { tools: {} }, ...key })).toThrow(new DiagnosticError("HAMUR_E2092", ANSWER))
    }
    for (const method of ["GET", "PUT"])
      expect(define({ route: "/mcp", method, mcp: { tools: {} } })).toThrow(
        new DiagnosticError("HAMUR_E2091", 'mcp needs method "POST"'),
      )
  })

  test("a tool must be a handler without a route-shaped key", () => {
    expect(toolsOf({ searchPosts: () => 1 })).toThrow(
      new DiagnosticError("HAMUR_E2330", 'mcp tool "searchPosts" must be a handler made with defineHandler'),
    )
    expect(toolsOf({ searchPosts: { handler: () => 1 } })).toThrow(
      new DiagnosticError("HAMUR_E2330", 'mcp tool "searchPosts" must be a handler made with defineHandler'),
    )
    const routed = defineHandler({ route: "/x", ...described, handler: () => 1 })
    const raw = defineHandler({ route: "/y", raw: true, handler: () => new Response() })
    const socket = defineHandler({ route: "/ws", websocket: {} })
    const batched = defineHandler({ batch: true, handler: (inputs: unknown[]) => inputs })
    const rpc = defineHandler({ route: "/rpc", jsonRpc: { methods: {} } })
    const mcp = defineHandler({ route: "/mcp2", mcp: { tools: {} } })
    for (const fn of [routed, raw, socket, batched, rpc, mcp])
      expect(toolsOf({ searchPosts: fn })).toThrow(
        new DiagnosticError(
          "HAMUR_E2331",
          'mcp tool "searchPosts" cannot have route, raw, websocket, batch, live, jsonRpc or mcp',
        ),
      )
  })

  test("a tool needs meta.description", () => {
    expect(toolsOf({ searchPosts: defineHandler({ handler: () => 1 }) })).toThrow(
      new DiagnosticError("HAMUR_E2341", 'mcp tool "searchPosts" needs meta.description'),
    )
    expect(toolsOf({ searchPosts: defineHandler({ meta: { summary: "Search" }, handler: () => 1 }) })).toThrow(
      new DiagnosticError("HAMUR_E2341", 'mcp tool "searchPosts" needs meta.description'),
    )
  })

  test("a tool's input has a JSON Schema of type object", () => {
    expect(toolsOf({ searchPosts: tool({ input: plain }) })).toThrow(
      new DiagnosticError(
        "HAMUR_E2338",
        'mcp tool "searchPosts": its input schema has no ~standard.jsonSchema; use a library that implements Standard JSON Schema',
      ),
    )
    for (const json of [{ type: "string" }, { type: "array", items: {} }, {}]) {
      expect(toolsOf({ searchPosts: tool({ input: schema(json) }) })).toThrow(
        new DiagnosticError(
          "HAMUR_E2339",
          'mcp tool "searchPosts": input must be an object schema (MCP tool arguments are an object)',
        ),
      )
    }
  })

  test("a tool name follows the MCP tool name rule", () => {
    expect(toolsOf({ "my tool": tool() })).toThrow(
      new DiagnosticError(
        "HAMUR_E1084",
        'tool name "my tool" must be 1 to 128 characters of A-Z, a-z, 0-9, "_", "-", "."',
      ),
    )
    expect(toolsOf({ ["a".repeat(129)]: tool() })).toThrow(/^HAMUR_E1084 tool name "a+" must be 1 to 128 characters/)
  })

  test("each broken x-mcp-header names its pointer and its reason", () => {
    const header = (properties: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
      toolsOf({ runQuery: tool({ input: schema({ type: "object", properties, ...extra }) }) })
    const invalid = (name: string, pointer: string, reason: string) =>
      new DiagnosticError(
        "HAMUR_E2345",
        `mcp tool "runQuery": x-mcp-header ${JSON.stringify(name)} at ${pointer} is invalid: ${reason}`,
      )
    expect(header({ region: { type: "string", "x-mcp-header": "Re gion" } })).toThrow(
      invalid("Re gion", "/properties/region", "the name must be an HTTP token"),
    )
    expect(header({ region: { type: "string", "x-mcp-header": "" } })).toThrow(
      invalid("", "/properties/region", "the name must be an HTTP token"),
    )
    expect(
      header({ a: { type: "string", "x-mcp-header": "Region" }, b: { type: "string", "x-mcp-header": "region" } }),
    ).toThrow(invalid("region", "/properties/b", "the name is used twice (names compare without case)"))
    for (const type of ["number", "object", "array"])
      expect(header({ region: { type, "x-mcp-header": "Region" } })).toThrow(
        invalid("Region", "/properties/region", "the property must be a string, integer or boolean"),
      )
    expect(header({ list: { type: "array", items: { type: "string", "x-mcp-header": "Region" } } })).toThrow(
      invalid("Region", "/properties/list/items", "it must be reached from the root through properties only"),
    )
    expect(header({ any: { anyOf: [{ type: "string", "x-mcp-header": "Region" }] } })).toThrow(
      invalid("Region", "/properties/any/anyOf/0", "it must be reached from the root through properties only"),
    )
    expect(header({}, { $defs: { region: { type: "string", "x-mcp-header": "Region" } } })).toThrow(
      invalid("Region", "/$defs/region", "it must be reached from the root through properties only"),
    )
  })

  test("a valid x-mcp-header passes, nested through properties, nullable or integer", () => {
    const input = schema({
      type: "object",
      properties: {
        region: { type: "string", "x-mcp-header": "Region" },
        page: { type: ["integer", "null"], "x-mcp-header": "Page" },
        where: { type: "object", properties: { live: { type: "boolean", "x-mcp-header": "Live" } } },
      },
    })
    expect(toolsOf({ runQuery: tool({ input }) })).not.toThrow()
  })

  test("each option of mcp has the type it names", () => {
    const shaped = (mcp: unknown, option: string, kind: string) =>
      expect(define({ route: "/mcp", mcp })).toThrow(new DiagnosticError("HAMUR_E2332", `${option} must be ${kind}`))
    shaped(1, "mcp", "an object of tools, resources, prompts, instructions and resourceMetadata")
    shaped({ instructions: 1 }, "mcp.instructions", "a string")
    shaped({ tools: 1 }, "mcp.tools", "an object of handlers made with defineHandler")
    shaped({ resources: 1 }, "mcp.resources", "an object of { uri | uriTemplate, mimeType?, handler }")
    shaped({ prompts: 1 }, "mcp.prompts", "an object of handlers made with defineHandler")
  })

  test("a schema whose JSON Schema conversion returns no object is refused", () => {
    const broken = {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (value: unknown) => ({ value }),
        jsonSchema: { input: () => null, output: () => null },
      },
    } as unknown as Schema
    expect(toolsOf({ searchPosts: tool({ input: broken }) })).toThrow(
      new DiagnosticError(
        "HAMUR_E2342",
        'mcp tool "searchPosts": its input schema\'s ~standard.jsonSchema.input returned no object',
      ),
    )
  })

  test("annotations that are not an object are refused", () => {
    expect(toolsOf({ deletePost: { handler: tool(), annotations: 1 } })).toThrow(
      new DiagnosticError(
        "HAMUR_E2343",
        'mcp tool "deletePost": annotations must be an object; it takes title, readOnlyHint, destructiveHint, idempotentHint, openWorldHint',
      ),
    )
  })

  test("a resource handler that returns a stream reaches the error hook as HAMUR_E2346", async () => {
    const reports: unknown[] = []
    const endpoint = define({
      route: "/mcp",
      mcp: { resources: { feed: { uri: "feed://all", handler: tool({ handler: () => new Response("x") }) } } },
    })()
    const event = createEvent(
      new Request("http://localhost/mcp", {
        method: "POST",
        headers: { "content-type": "application/json", "mcp-protocol-version": "2025-11-25" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "resources/read", params: { uri: "feed://all" } }),
      }),
    )
    eventInternals(event).settings.telemetry = { report: async (error: unknown) => void reports.push(error) } as never
    const { handler } = functionInternals(endpoint).options as unknown as {
      handler: (input: unknown, context: { event: typeof event }) => Promise<Response>
    }
    await handler(undefined, { event })
    expect(reports[0]).toEqual(
      new DiagnosticError("HAMUR_E2346", 'mcp resource "feed" returned a stream; a resource read answers one result'),
    )
  })

  test("annotations take the keys of ToolAnnotations", () => {
    expect(toolsOf({ deletePost: { handler: tool(), annotations: { destructive: true } } })).toThrow(
      new DiagnosticError(
        "HAMUR_E2344",
        'mcp tool "deletePost": annotations has no key "destructive"; it takes title, readOnlyHint, destructiveHint, idempotentHint, openWorldHint',
      ),
    )
    expect(
      toolsOf({ deletePost: { handler: tool(), annotations: { destructiveHint: true, title: "Delete" } } }),
    ).not.toThrow()
  })

  test("the documented forms are accepted", () => {
    expect(() => defineHandler({ route: "/mcp", mcp: {} })).not.toThrow()
    expect(() =>
      defineHandler({
        route: "/mcp",
        method: "POST",
        mcp: { instructions: "Posts.", tools: { searchPosts: tool({ input: schema({ type: "object" }) }) } },
      }),
    ).not.toThrow()
  })

  test("a resource needs a handler and one of uri or uriTemplate, a level 1 template and a uri no other resource has", () => {
    const resourcesOf = (resources: Record<string, unknown>) => define({ route: "/mcp", mcp: { resources } })
    const read = tool()
    expect(resourcesOf({ post: { uri: "posts://1" } })).toThrow(
      new DiagnosticError("HAMUR_E2330", 'mcp resource "post" must be a handler made with defineHandler'),
    )
    expect(resourcesOf({ post: read })).toThrow(
      new DiagnosticError("HAMUR_E2334", 'mcp resource "post" needs uri or uriTemplate, not both'),
    )
    expect(resourcesOf({ post: { uri: "posts://1", uriTemplate: "posts://{id}", handler: read } })).toThrow(
      new DiagnosticError("HAMUR_E2334", 'mcp resource "post" needs uri or uriTemplate, not both'),
    )
    expect(resourcesOf({ post: { uriTemplate: "posts://{+id}", handler: read } })).toThrow(
      new DiagnosticError(
        "HAMUR_E2336",
        'mcp resource "post": uriTemplate supports {name} expressions only (RFC 6570 level 1)',
      ),
    )
    expect(resourcesOf({ post: { uriTemplate: "posts://{a}-{b}", handler: read } })).toThrow(
      new DiagnosticError(
        "HAMUR_E2336",
        'mcp resource "post": uriTemplate has two {name} expressions between one pair of "/"; give each its own path segment',
      ),
    )
    expect(
      resourcesOf({ post: { uri: "posts://1", handler: defineHandler({ route: "/p", handler: () => 1 }) } }),
    ).toThrow(
      new DiagnosticError(
        "HAMUR_E2331",
        'mcp resource "post" cannot have route, raw, websocket, batch, live, jsonRpc or mcp',
      ),
    )
    expect(resourcesOf({ a: { uri: "posts://1", handler: read }, b: { uri: "posts://1", handler: read } })).toThrow(
      new DiagnosticError("HAMUR_E2337", 'mcp resource "b": uri "posts://1" is already resource "a"'),
    )
    expect(resourcesOf({ post: { uri: "posts://1", mimeType: 1, handler: read } })).toThrow(
      new DiagnosticError("HAMUR_E2335", 'mcp resource "post": mimeType must be a string'),
    )
    expect(
      resourcesOf({
        about: { uri: "posts://about", handler: defineHandler({ handler: () => "x" }) },
        post: { uriTemplate: "posts://{id}", mimeType: "application/json", handler: read },
      }),
    ).not.toThrow()
  })

  test("a prompt is a handler whose input properties are string schemas", () => {
    const promptsOf = (prompts: Record<string, unknown>) => define({ route: "/mcp", mcp: { prompts } })
    expect(promptsOf({ review: () => "x" })).toThrow(
      new DiagnosticError("HAMUR_E2330", 'mcp prompt "review" must be a handler made with defineHandler'),
    )
    expect(promptsOf({ review: tool({ input: plain }) })).toThrow(
      new DiagnosticError(
        "HAMUR_E2338",
        'mcp prompt "review": its input schema has no ~standard.jsonSchema; use a library that implements Standard JSON Schema',
      ),
    )
    expect(
      promptsOf({ review: tool({ input: schema({ type: "object", properties: { count: { type: "number" } } }) }) }),
    ).toThrow(
      new DiagnosticError(
        "HAMUR_E2340",
        'mcp prompt "review": argument "count" must be a string schema (MCP prompt arguments are strings)',
      ),
    )
    expect(
      promptsOf({
        review: tool({ input: schema({ type: "object", properties: { id: { type: "string" } }, required: ["id"] }) }),
      }),
    ).not.toThrow()
    expect(promptsOf({ review: defineHandler({ handler: () => "x" }) })).not.toThrow()
  })

  test("resourceMetadata is checked at definition", () => {
    expect(define({ route: "/mcp", mcp: { resourceMetadata: { authorizationServers: [] } } })).toThrow(
      new DiagnosticError("HAMUR_E2333", "mcp.resourceMetadata.authorizationServers must list at least one https: URL"),
    )
    expect(
      define({
        route: "/mcp",
        mcp: {
          resourceMetadata: { authorizationServers: ["https://auth.example.com"], scopesSupported: ["posts:read"] },
        },
      }),
    ).not.toThrow()
    expect(
      define({
        route: "/mcp/:tenant",
        mcp: { resourceMetadata: { authorizationServers: ["https://auth.example.com"] } },
      }),
    ).toThrow(
      new DiagnosticError(
        "HAMUR_E2333",
        'mcp.resourceMetadata needs a route without parameters or wildcards (got "/mcp/:tenant")',
      ),
    )
    expect(define({ route: "/mcp/:tenant", mcp: {} })).not.toThrow()
  })

  test("a prompt whose input has a field that is not a string fails tsc -b", () => {
    const review = defineHandler({
      meta: { description: "Review" },
      input: typed<{ id: string; tone?: string }>({
        type: "object",
        properties: { id: { type: "string" }, tone: { type: "string" } },
      }),
      handler: ({ id }) => "Review " + id,
    })
    const chat = defineHandler({
      meta: { description: "Chat" },
      handler: (): McpPromptMessage[] => [{ role: "user", content: "Hello" }],
    })
    const counted = defineHandler({
      meta: { description: "Count" },
      input: typed<{ count: number }>({ type: "object", properties: { count: { type: "number" } } }),
      handler: ({ count }) => String(count),
    })
    interface DraftInput {
      id: string
      tone?: string
    }
    const draft = defineHandler({
      meta: { description: "Draft" },
      input: typed<DraftInput>({ type: "object", properties: { id: { type: "string" } } }),
      handler: ({ id }) => "Draft " + id,
    })
    expect(() => defineHandler({ route: "/mcp", mcp: { prompts: { review, chat, draft } } })).not.toThrow()
    // @ts-expect-error a prompt argument is a string
    const refused = () => defineHandler({ route: "/mcp", mcp: { prompts: { counted } } })
    expect(refused).toThrow(
      new DiagnosticError(
        "HAMUR_E2340",
        'mcp prompt "counted": argument "count" must be a string schema (MCP prompt arguments are strings)',
      ),
    )
  })

  test("OpenAPI lists no MCP endpoint", async () => {
    const endpoint = defineHandler({ route: "/mcp", mcp: { tools: {} } })
    const route: LazyServerRoute = {
      name: "/mcp",
      path: "/mcp",
      method: "POST",
      fn: { id: "mcp", name: "mcp", file: "mcp.ts", export: "mcp", raw: true, mcp: true },
      handler: async () => ({ default: endpoint as never }),
    }
    expect((await getOpenAPIDocument({ routes: [route] })).paths).toEqual({})
  })
})

describe("mcp at build", () => {
  const TIMEOUT = 60_000
  const H = `import { defineHandler } from "hamur/server";\n`
  const ENDPOINT = `${H}const searchPosts = defineHandler({ meta: { description: "Search" }, handler: () => [] });
export const mcp = defineHandler({ route: "/mcp", mcp: { tools: { searchPosts } } });\n`
  const DOOR = { "server/index.ts": `export { mcp } from "./mcp.ts";\n`, "server/mcp.ts": ENDPOINT }
  const ON = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", experimental: { mcp: true } }));`
  const apps: FakeApp[] = []

  afterEach(async () => {
    for (const app of apps.splice(0)) await app.cleanup()
  })

  async function appOf(files: Record<string, string>, config = ON): Promise<FakeApp> {
    const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
    apps.push(app)
    await linkPackages(app.root)
    return app
  }

  const refusal = async (options: string, config = ON) => {
    const app = await appOf(
      {
        "server/index.ts": `export { mcp } from "./mcp.ts";\n`,
        "server/mcp.ts": `${H}const searchPosts = defineHandler({ meta: { description: "Search" }, handler: () => [] });\nexport const mcp = defineHandler({ ${options} });\n`,
      },
      config,
    )
    return createContext({ rootDir: app.root }).then(
      () => "",
      (error: Error) => error.message,
    )
  }

  test(
    "without experimental.mcp the key fails the build",
    async () => {
      expect(
        await refusal(
          `route: "/mcp", mcp: { tools: { searchPosts } }`,
          `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
        ),
      ).toBe(`server/mcp.ts#mcp: ${diagnostic("HAMUR_E1171", "the mcp key needs experimental.mcp: true")}`)
    },
    TIMEOUT,
  )

  test(
    "an mcp endpoint is one raw POST record with no stub and no id endpoint",
    async () => {
      const app = await appOf(DOOR)
      const hamur = await createContext({ rootDir: app.root })
      const records = hamur.serverRoutes.filter(({ fn }) => fn?.file.endsWith("mcp.ts"))
      expect(records.map(({ path, method, fn }) => [path, method, fn?.raw, fn?.mcp])).toEqual([
        ["/mcp", "POST", true, true],
      ])
      expect(functionTableModule(doorFiles(hamur))).toBe("export default new Map();\n")
    },
    TIMEOUT,
  )

  test(
    "each misuse of mcp is refused at build, with no module run",
    async () => {
      const refused = (text: string) => `server/mcp.ts: ${diagnostic("HAMUR_E1170", `export "mcp": ${text}`)}`
      const key = "mcp: { tools: { searchPosts } }"
      expect(await refusal(key)).toBe(refused(`mcp needs a route`))
      for (const other of [
        "input: schema",
        "output: schema",
        "raw: true",
        "status: 201",
        "events: schema",
        "cache: {}",
        "prerender: true",
        "batch: true",
        "handler: () => 1",
        "jsonRpc: { methods: {} }",
        "websocket: {}",
      ]) {
        expect(await refusal(`route: "/mcp", ${other}, ${key}`)).toBe(
          refused(
            `mcp cannot be used with handler, input, output, raw, status, events, cache, prerender, batch, live, jsonRpc or websocket: its tools answer`,
          ),
        )
      }
      expect(await refusal(`route: "/mcp", method: "GET", ${key}`)).toBe(refused(`mcp needs method "POST"`))
    },
    TIMEOUT,
  )

  test(
    "mcp and mcp.tools are object literals with literal names the build reads",
    async () => {
      expect(await refusal(`route: "/mcp", mcp: endpoint`)).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", "mcp must be an object literal; the build reads its names")}`,
      )
      expect(await refusal(`route: "/mcp", mcp: { ...endpoint }`)).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", "mcp must be an object literal; the build reads its names")}`,
      )
      expect(await refusal(`route: "/mcp", mcp: { tools }`)).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", "mcp.tools must be an object literal; the build reads its names")}`,
      )
      expect(await refusal(`route: "/mcp", mcp: { tools: { ...tools } }`)).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", "mcp.tools must be an object literal; the build reads its names")}`,
      )
      expect(await refusal(`route: "/mcp", mcp: { tools: { [name]: searchPosts } }`)).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", "mcp.tools must be an object literal; the build reads its names")}`,
      )
      expect(await refusal(`route: "/mcp", mcp: { tools: { "my tool": searchPosts } }`)).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", 'tool name "my tool" must be 1 to 128 characters of A-Z, a-z, 0-9, "_", "-", "."')}`,
      )
      expect(
        await refusal(
          `route: "/mcp", mcp: { instructions: "x", tools: { searchPosts, "search.v2": { handler: searchPosts, annotations: { readOnlyHint: true } } } }`,
        ),
      ).toBe("")
    },
    TIMEOUT,
  )

  test(
    "resources, prompts and resourceMetadata are read from the literal and checked at build",
    async () => {
      const with_ = (mcp: string) => refusal(`route: "/mcp", mcp: { ${mcp} }`)
      expect(await with_("resources")).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", "mcp.resources must be an object literal; the build reads its names")}`,
      )
      expect(await with_("prompts: { ...prompts }")).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", "mcp.prompts must be an object literal; the build reads its names")}`,
      )
      expect(await with_("resources: { post }")).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", 'mcp resource "post": uri and uriTemplate must be string literals; the build reads them')}`,
      )
      expect(await with_("resources: { post: { uri: URI, handler: searchPosts } }")).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", 'mcp resource "post": uri and uriTemplate must be string literals; the build reads them')}`,
      )
      expect(await with_("resources: { post: { handler: searchPosts } }")).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", 'mcp resource "post" needs uri or uriTemplate, not both')}`,
      )
      expect(await with_('resources: { post: { uriTemplate: "posts://{id*}", handler: searchPosts } }')).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", 'mcp resource "post": uriTemplate supports {name} expressions only (RFC 6570 level 1)')}`,
      )
      expect(await with_('resources: { post: { uriTemplate: "posts://{a}{b}", handler: searchPosts } }')).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", 'mcp resource "post": uriTemplate has two {name} expressions between one pair of "/"; give each its own path segment')}`,
      )
      expect(
        await refusal(
          'route: "/mcp/:tenant", mcp: { resourceMetadata: { authorizationServers: ["https://auth.example.com"] } }',
        ),
      ).toBe(
        `server/mcp.ts: ${diagnostic("HAMUR_E1170", 'export "mcp": mcp.resourceMetadata needs a route without parameters or wildcards (got "/mcp/:tenant")')}`,
      )
      expect(
        await with_(
          'resources: { a: { uri: "posts://1", handler: searchPosts }, b: { uri: "posts://1", handler: searchPosts } }',
        ),
      ).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", 'mcp resource "b": uri "posts://1" is already resource "a"')}`,
      )
      expect(await with_("resourceMetadata: metadata")).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", "mcp.resourceMetadata must be an object literal of string array literals; the build reads it")}`,
      )
      expect(await with_("resourceMetadata: { authorizationServers: SERVERS }")).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", "mcp.resourceMetadata must be an object literal of string array literals; the build reads it")}`,
      )
      expect(await with_("resourceMetadata: { authorizationServers: [] }")).toBe(
        `server/mcp.ts#mcp: ${diagnostic("HAMUR_E1172", "mcp.resourceMetadata.authorizationServers must list at least one https: URL")}`,
      )
      expect(
        await with_(
          'resourceMetadata: { authorizationServers: ["https://auth.example.com"], scopesSupported: ["posts:read"] }, resources: { post: { uriTemplate: "posts://{id}", handler: searchPosts } }, prompts: { searchPosts }',
        ),
      ).toBe("")
    },
    TIMEOUT,
  )

  test(
    "the build passes resourceMetadata to the server entry with the endpoint's route",
    async () => {
      const app = await appOf({
        "server/index.ts": `export { mcp } from "./mcp.ts";
`,
        "server/mcp.ts": `${H}const searchPosts = defineHandler({ meta: { description: "Search" }, handler: () => [] });
export const mcp = defineHandler({ route: "/mcp", mcp: { tools: { searchPosts }, resourceMetadata: { authorizationServers: ['https://auth.example.com'] } } });
`,
      })
      const hamur = await createContext({ rootDir: app.root })
      const entry = serverEntryOptions(hamur)
      expect(entry.options).toContain(
        'mcpMetadata: createMcpMetadata([{"route":"/mcp","authorizationServers":["https://auth.example.com"]}])',
      )
      expect(entry.imports.some((line) => line.startsWith("import { createMcpMetadata } from "))).toBe(true)
      const without = await appOf(DOOR)
      expect(
        serverEntryOptions(await createContext({ rootDir: without.root })).options.some((line) =>
          line.startsWith("mcpMetadata"),
        ),
      ).toBe(false)
    },
    TIMEOUT,
  )

  test(
    "a door export with meta and no route warns unless an mcp endpoint lists it as a tool",
    async () => {
      const app = await appOf({
        "server/index.ts": `export { mcp, searchPosts, getPost, renamed, wrapped, resource, prompt } from "./mcp.ts";\n`,
        "server/mcp.ts":
          `${H}const meta = { description: "d" };\n` +
          `export const searchPosts = defineHandler({ meta, handler: () => [] });\n` +
          `export const getPost = defineHandler({ meta, handler: () => null });\n` +
          `export const renamed = defineHandler({ meta, handler: () => null });\n` +
          `export const wrapped = defineHandler({ meta, handler: () => null });\n` +
          `export const resource = defineHandler({ meta, handler: () => null });\n` +
          `export const prompt = defineHandler({ meta, handler: () => "p" });\n` +
          `export const routed = defineHandler({ route: "/v1/routed", meta, handler: () => null });\n` +
          `export const mcp = defineHandler({ route: "/mcp", mcp: { tools: { searchPosts, "rename.v2": renamed, other: { handler: wrapped } }, resources: { r: { uri: "r://1", handler: resource } }, prompts: { prompt } } });\n`,
      })
      expect(metaWithoutRoute(await createContext({ rootDir: app.root }))).toEqual([
        "server/mcp.ts#getPost has meta but no route, so no OpenAPI operation lists it; give it a route, or list it in the tools of an mcp endpoint",
      ])
    },
    TIMEOUT,
  )

  test(
    "a client import of an MCP endpoint fails naming it",
    async () => {
      const app = await appOf({
        ...DOOR,
        "app/pages/index.ts": `import { mcp } from "#server";\nexport default () => mcp.url;`,
      })
      const message = await createContext({ rootDir: app.root })
        .then(buildClient)
        .then(
          () => "",
          (error: AggregateError) => (error.errors ?? [error]).map(String).join("\n"),
        )
      expect(message).toContain(
        `app/pages/index.ts imports mcp from "#server", but it is an MCP endpoint: it answers a URL, not a call`,
      )
    },
    TIMEOUT,
  )
})
