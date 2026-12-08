import { expect, test } from "bun:test"
import { resolveGraphQL } from "./graphql.ts"

const build = { dev: false, maxBodySize: 1048576 }

function codeOf(value: unknown, options: Parameters<typeof resolveGraphQL>[1] = build): string | undefined {
  try {
    resolveGraphQL(value, options)
  } catch (error) {
    return (error as { code?: string }).code
  }
  return undefined
}

test("a server.graphql option of the wrong type", () => {
  for (const value of ["yes", { introspection: "yes" }, { limits: 3 }, { cost: [] }, { cache: 1 }])
    expect(codeOf(value)).toBe("HAMUR_E0252")
})

test("a path that is not a path, and one shared with OpenAPI", () => {
  expect(codeOf({ path: "graphql" })).toBe("HAMUR_E0253")
  expect(codeOf({ path: "/a?b" })).toBe("HAMUR_E0253")
  expect(codeOf({ path: "/api/docs" }, { ...build, openapiPath: "/api/docs" })).toBe("HAMUR_E0254")
})

test("a value out of range", () => {
  for (const value of [
    { documents: "some" },
    { limits: { depth: 0 } },
    { limits: { listSize: 1.5 } },
    { cost: { Query: -1 } },
    { cache: { documents: -1 } },
    { heartbeat: 2147483648 },
  ])
    expect(codeOf(value)).toBe("HAMUR_E0255")
})

test("a document limit above the body limit, and a cost key that is not a schema coordinate", () => {
  expect(codeOf({ limits: { documentBytes: 2097152 } })).toBe("HAMUR_E0256")
  expect(codeOf({ cost: { "not a coordinate": 1 } })).toBe("HAMUR_E0257")
})
