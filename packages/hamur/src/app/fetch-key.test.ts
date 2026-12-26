import { expect, test } from "bun:test"
import { fetchKey } from "./fetch-key.ts"

test("cookie and authorization are not part of the key, other headers are", () => {
  const key = fetchKey("/api/me", {
    headers: { Cookie: "session=SECRET", Authorization: "Bearer SECRET", "x-tenant": "a" },
  })
  expect(key).not.toContain("SECRET")
  expect(key).toBe('$fetch:GET:/api/me:{"headers":[["x-tenant","a"]]}')
})

test("URLSearchParams and FormData bodies are part of the key in the order of their pairs", () => {
  const of = (body: unknown) => fetchKey("/api/search", { method: "POST", body })
  const form = (q: string, file?: File) => {
    const data = new FormData()
    data.append("q", q)
    if (file) data.append("file", file)
    return data
  }
  const file = (name: string) => new File(["x"], name, { type: "text/plain", lastModified: 1 })

  expect(of(new URLSearchParams({ q: "a" }))).not.toBe(of(new URLSearchParams({ q: "b" })))
  expect(of(new URLSearchParams("q=a&p=1"))).not.toBe(of(new URLSearchParams("p=1&q=a")))
  expect(of(form("a"))).not.toBe(of(form("b")))
  expect(of(form("a", file("one.txt")))).not.toBe(of(form("a", file("two.txt"))))
  expect(of(form("a", file("one.txt")))).toBe(of(form("a", file("one.txt"))))
  expect(of(form("a"))).not.toBe(of(new URLSearchParams({ q: "a" })))
  expect(of(new URLSearchParams({ q: "a" }))).not.toBe(of({ urlencoded: [["q", "a"]] }))
})

test("a body whose content cannot be read at once needs a key", () => {
  for (const body of [new Blob(["a"]), new ReadableStream(), new ArrayBuffer(1), new Uint8Array(1)])
    expect(() => fetchKey("/api/upload", { method: "POST", body })).toThrow("HAMUR_E3087")
})

test("the server key with the request's cookie equals the browser key without it", () => {
  const server = fetchKey("/api/me", { headers: { cookie: "session=SECRET" } })
  const client = fetchKey("/api/me", { headers: {} })
  expect(server).toBe(client)
  expect(server).toBe("$fetch:GET:/api/me")
})
