import { expect, test } from "bun:test"
import { fetchKey } from "./fetch-key.ts"

test("cookie and authorization are not part of the key, other headers are", () => {
  const key = fetchKey("/api/me", {
    headers: { Cookie: "session=SECRET", Authorization: "Bearer SECRET", "x-tenant": "a" },
  })
  expect(key).not.toContain("SECRET")
  expect(key).toBe('$fetch:GET:/api/me:{"headers":[["x-tenant","a"]]}')
})

test("the server key with the request's cookie equals the browser key without it", () => {
  const server = fetchKey("/api/me", { headers: { cookie: "session=SECRET" } })
  const client = fetchKey("/api/me", { headers: {} })
  expect(server).toBe(client)
  expect(server).toBe("$fetch:GET:/api/me")
})
