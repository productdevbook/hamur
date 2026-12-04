import { expect, test } from "bun:test"
import {
  addSaved,
  buildRequest,
  cookieWrites,
  fillPattern,
  paramNames,
  prefillBody,
  readSaved,
  REQUESTS_KEY,
  sameOriginURL,
  withQuery,
  type TesterState,
} from "./tester.ts"

const ORIGIN = "http://localhost:3000"

const state = (rest: Partial<TesterState> = {}): TesterState => ({
  method: "POST",
  url: "/api/greet",
  params: {},
  query: [],
  headers: [],
  bodyKind: "json",
  json: '{ "name": "Ada" }',
  form: [],
  cookies: [],
  ...rest,
})

test("a body is prefilled from the handler's JSON Schema", () => {
  expect(
    prefillBody({
      type: "object",
      properties: {
        name: { type: "string" },
        age: { type: "integer", minimum: 18 },
        tags: { type: "array" },
        admin: { type: "boolean" },
        role: { enum: ["user", "owner"] },
        nick: { type: ["null", "string"], default: "ada" },
      },
      required: ["name"],
    }),
  ).toEqual({ name: "", age: 18, tags: [], admin: false, role: "user", nick: "ada" })
  expect(
    prefillBody({
      type: "object",
      properties: { address: { type: "object", properties: { city: { type: "string", examples: ["Oslo"] } } } },
    }),
  ).toEqual({ address: { city: "Oslo" } })
  expect(prefillBody({ oneOf: [{ type: "number" }, { type: "string" }] })).toBe(0)
  expect(
    prefillBody({ allOf: [{ properties: { a: { type: "string" } } }, { properties: { b: { type: "number" } } }] }),
  ).toEqual({ a: "", b: 0 })
  expect(prefillBody(undefined)).toBeNull()
})

test("params are read from a route pattern and filled percent-encoded, a catch-all keeps its slashes", () => {
  expect(paramNames("/api/users/:id/posts/:postId(\\d+)")).toEqual(["id", "postId"])
  expect(paramNames("/api/**:rest")).toEqual(["rest"])
  expect(fillPattern("/api/users/:id", { id: "a b" })).toBe("/api/users/a%20b")
  expect(fillPattern("/api/**:rest", { rest: "x/y z" })).toBe("/api/x/y%20z")
  expect(fillPattern("/api/users/:id", { id: "" })).toBe("/api/users/:id")
})

test("query pairs are appended after the path's own query", () => {
  expect(
    withQuery("/api/search?a=1", [
      ["q", "x y"],
      ["", "skip"],
    ]),
  ).toBe("/api/search?a=1&q=x+y")
  expect(withQuery("/api/search", [])).toBe("/api/search")
})

test("only a path of the panel's own origin is sent", () => {
  expect(sameOriginURL("/api/greet?x=1", ORIGIN).href).toBe(`${ORIGIN}/api/greet?x=1`)
  for (const typed of [
    "http://example.com/api",
    "https://localhost:3000/api",
    "//example.com/api",
    "/\\example.com/api",
    "http://localhost:3001/api",
  ]) {
    expect(() => sameOriginURL(typed, ORIGIN)).toThrow("Only paths of this server can be sent")
  }
  expect(() => buildRequest(state({ url: "http://example.com/x" }), ORIGIN)).toThrow(
    `Only paths of this server can be sent; "http://example.com/x" points at http://example.com`,
  )
})

test("POST /api/greet with a JSON body is built with a JSON content type and never follows a redirect", () => {
  const { url, init } = buildRequest(
    state({
      headers: [
        ["x-test", "1"],
        ["", "skip"],
      ],
    }),
    ORIGIN,
  )
  expect(url.href).toBe(`${ORIGIN}/api/greet`)
  expect(init.method).toBe("POST")
  expect(init.body).toBe('{ "name": "Ada" }')
  expect(init.redirect).toBe("manual")
  const headers = init.headers as Headers
  expect(headers.get("content-type")).toBe("application/json")
  expect(headers.get("x-test")).toBe("1")
  expect([...headers].length).toBe(2)
})

test("a JSON body that does not parse is refused, a form body is urlencoded, a GET carries no body", () => {
  expect(() => buildRequest(state({ json: "{" }), ORIGIN)).toThrow(/^The body must be JSON: /)
  const form = buildRequest(
    state({
      bodyKind: "form",
      form: [
        ["a", "1 2"],
        ["b", "x"],
      ],
    }),
    ORIGIN,
  )
  expect(form.init.body).toBe("a=1+2&b=x")
  expect((form.init.headers as Headers).get("content-type")).toBe("application/x-www-form-urlencoded")
  expect(buildRequest(state({ method: "GET" }), ORIGIN).init.body).toBeUndefined()
  const custom = buildRequest(state({ headers: [["Content-Type", "application/vnd.api+json"]] }), ORIGIN)
  expect((custom.init.headers as Headers).get("content-type")).toBe("application/vnd.api+json")
})

test("cookies are written as encoded name=value pairs for the whole site", () => {
  expect(
    cookieWrites([
      ["session", "a b"],
      [" ", "x"],
    ]),
  ).toEqual(["session=a%20b; path=/; SameSite=Lax"])
})

test("saved requests are kept per route under hamur:devtools:requests, newest first, and a broken store reads as none", () => {
  expect(REQUESTS_KEY).toBe("hamur:devtools:requests")
  const first = { savedAt: "2026-11-26T10:00:00.000Z", state: state() }
  const second = { savedAt: "2026-11-26T11:00:00.000Z", state: state({ json: "{}" }) }
  const saved = addSaved(addSaved({}, "POST /api/greet", first), "POST /api/greet", second)
  expect(saved["POST /api/greet"]).toEqual([second, first])
  expect(readSaved({ getItem: () => JSON.stringify(saved) })).toEqual(saved)
  expect(readSaved({ getItem: () => "not json" })).toEqual({})
  expect(readSaved({ getItem: () => '{"a":1,"b":[]}' })).toEqual({ b: [] })
  expect(readSaved(undefined)).toEqual({})
  let many = {}
  for (let index = 0; index < 25; index++) many = addSaved(many, "k", { savedAt: String(index), state: state() })
  expect((many as Record<string, unknown[]>).k).toHaveLength(20)
})
