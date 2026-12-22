import { expect, test } from "bun:test"
import { checkServerMethods, toServerRouteRecords } from "./server.ts"

const field = (key: string) => `handler.${key}`

function codeOf(run: () => unknown): string | undefined {
  try {
    run()
  } catch (error) {
    return (error as { code?: string }).code
  }
  return undefined
}

test("an empty method list and a name that is not a method", () => {
  expect(codeOf(() => checkServerMethods([], field))).toBe("HAMUR_E1325")
  expect(codeOf(() => checkServerMethods("FETCH", field))).toBe("HAMUR_E1325")
})

test("a method the Fetch standard forbids says why it cannot be a route's", () => {
  for (const method of ["TRACE", "connect", "Track"])
    expect(() => checkServerMethods(["GET", method], field)).toThrow(
      `handler.method cannot be used: "${method}" cannot be a route's method: the Fetch standard forbids CONNECT, TRACE and TRACK in a Request, and Hamur answers them with 501`,
    )
})

test("a route without a slash, with an unnamed wildcard, or that is no pattern", () => {
  expect(codeOf(() => toServerRouteRecords({ route: "api" }, field))).toBe("HAMUR_E1326")
  expect(codeOf(() => toServerRouteRecords({ route: "/a/*/b" }, field))).toBe("HAMUR_E1326")
  expect(codeOf(() => toServerRouteRecords({ route: "/a-:b?" }, field))).toBe("HAMUR_E1326")
})
