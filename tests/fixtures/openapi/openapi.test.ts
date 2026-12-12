import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture
let nodeFixture: Fixture

beforeAll(async () => {
  ;[fixture, nodeFixture] = await Promise.all([
    buildFixture("openapi", { serve: "bun" }),
    buildFixture("openapi", { preset: "node", serve: "node" }),
  ])
})

afterAll(() => Promise.all([fixture?.close(), nodeFixture?.close()]))

test("the built bun server answers /_hamur/openapi.json with the document of its server routes", async () => {
  const response = await fixture.fetch("/_hamur/openapi.json")
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8")
  const document = await response.json()
  expect(document.openapi).toBe("3.2.0")
  expect(document.info).toEqual({ title: "Fixture API", version: "1.0.0" })
  expect(Object.keys(document.paths).sort()).toEqual([
    "/api/health",
    "/api/notes",
    "/api/search",
    "/api/ticks",
    "/api/users",
    "/api/users/{id}",
  ])
  expect(document.paths["/api/health"].get.operationId).toBe("getApiHealth")

  const read = document.paths["/api/users/{id}"].get
  expect(read.summary).toBe("Read a user")
  expect(read.parameters).toEqual([{ name: "id", in: "path", required: true, schema: { type: "integer" } }])
  expect(read.responses["200"].content["application/json"].schema.required).toEqual(["id", "name"])
  expect(read.responses["400"].content["application/json"].schema).toEqual({
    $ref: "#/components/schemas/HamurValidationError",
  })

  const create = document.paths["/api/users"].post
  expect(create.requestBody).toEqual({
    required: true,
    content: {
      "application/json": {
        schema: { type: "object", properties: { name: { type: "string", minLength: 1 } }, required: ["name"] },
      },
    },
  })
  expect(document.components.schemas.HamurValidationError).toBeDefined()

  const note = document.paths["/api/notes"].post
  expect(note.requestBody.content["application/json"].schema).toEqual({
    type: "object",
    properties: {
      title: { type: "string", minLength: 1, maxLength: 80 },
      priority: { type: "integer", minimum: 1, maximum: 5 },
      tags: { type: "array", items: { type: "string", pattern: "^[a-z]+$" }, maxItems: 3 },
      kind: { enum: ["memo", "todo"] },
      parent: { anyOf: [{ type: "string" }, { type: "null" }] },
    },
    required: ["title", "kind", "parent"],
  })

  const query = document.paths["/api/search"].query
  expect(query.summary).toBe("Search users")
  expect(query.requestBody.content["application/json"].schema.required).toEqual(["term"])

  const item = document.paths["/api/ticks"].get.responses["200"].content["text/event-stream"].itemSchema
  expect(item.required).toEqual(["data"])
  expect(item.properties.data).toEqual({
    type: "string",
    contentMediaType: "application/json",
    contentSchema: { type: "object", properties: { n: { type: "integer" } }, required: ["n"] },
  })
})

test.each([
  ["bun", () => fixture],
  ["node (preset node)", () => nodeFixture],
])("a .query.ts route answers a QUERY request with a body under %s", async (_runtime, current) => {
  const request = (body: string) =>
    current().fetch("/api/search", { method: "QUERY", headers: { "content-type": "application/json" }, body })
  const response = await request(JSON.stringify({ term: "ada" }))
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ method: "QUERY", term: "ada" })
  const invalid = await request("{}")
  expect(invalid.status).toBe(400)
  expect((await invalid.json()).data.issues).toEqual([{ in: "body", path: ["term"], message: "Expected a term" }])
})

test("the events route streams its events", async () => {
  const response = await fixture.fetch("/api/ticks")
  expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8")
  expect(await response.text()).toBe('data: {"n":1}\n\ndata: {"n":2}\n\n')
})

test("HEAD has no body; the routes still validate their input", async () => {
  const head = await fixture.fetch("/_hamur/openapi.json", { method: "HEAD" })
  expect(head.status).toBe(200)
  expect(await head.text()).toBe("")

  expect(await fixture.json("/api/users/7")).toEqual({ id: 7, name: "User 7" })
  const invalid = await fixture.fetch("/api/users/abc")
  expect(invalid.status).toBe(400)
  expect(await invalid.json()).toEqual({
    status: 400,
    message: "Validation failed",
    data: { issues: [{ in: "params", path: ["id"], message: "Expected an integer" }] },
  })
})

test("a refused std body answers with every issue, message and path", async () => {
  const post = (body: unknown) =>
    fixture.fetch("/api/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  const accepted = await post({ title: "Hi", kind: "memo", parent: null, extra: 1 })
  expect(accepted.status).toBe(201)
  expect(await accepted.json()).toEqual({ id: 1, title: "Hi" })

  const refused = await post({ title: "", priority: 9, tags: ["ok", "No"], kind: "x" })
  expect(refused.status).toBe(400)
  expect(await refused.json()).toEqual({
    status: 400,
    message: "Validation failed",
    data: {
      issues: [
        { in: "body", path: ["title"], message: "Must be at least 1 characters" },
        { in: "body", path: ["priority"], message: "Must be at most 5" },
        { in: "body", path: ["tags", 1], message: "Must match /^[a-z]+$/" },
        { in: "body", path: ["kind"], message: 'Expected one of "memo", "todo"' },
        { in: "body", path: ["parent"], message: "Required" },
      ],
    },
  })
})
