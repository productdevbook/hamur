import { expect, test } from "bun:test"
import { checkDomain, compileDomain, matchesDomain } from "./domains.ts"

const allows = (pattern: string, url: string): boolean => matchesDomain(compileDomain(pattern), new URL(url))

test("a pattern is a host, a wildcard host or a URL, and a bare wildcard is refused", () => {
  for (const pattern of [
    "cdn.example.com",
    "*.example.com",
    "**.example.com",
    "http://cdn.example.com:8080/img/**",
    "https://*.example.com/a/*/b",
  ])
    expect(checkDomain(pattern)).toBe("ok")
  for (const pattern of ["*", "**", "https://*", "http://**/a"]) expect(checkDomain(pattern)).toBe("every")
  for (const pattern of ["https://x.com/a?b", "x.com/a", "ftp://x.com", "a b.com", "x.com:8080", ""])
    expect(checkDomain(pattern)).toBe("invalid")
})

test("a host pattern allows https, the default port and every path", () => {
  expect(allows("cdn.example.com", "https://cdn.example.com/a/b.jpg?x=1")).toBe(true)
  expect(allows("cdn.example.com", "http://cdn.example.com/a.jpg")).toBe(false)
  expect(allows("cdn.example.com", "https://cdn.example.com:8443/a.jpg")).toBe(false)
  expect(allows("cdn.example.com", "https://evil.com/a.jpg")).toBe(false)
  expect(allows("cdn.example.com", "https://cdn.example.com.evil.com/a.jpg")).toBe(false)
})

test("* is one label and ** any depth, below the host", () => {
  expect(allows("*.example.com", "https://a.example.com/x.png")).toBe(true)
  expect(allows("*.example.com", "https://a.b.example.com/x.png")).toBe(false)
  expect(allows("*.example.com", "https://example.com/x.png")).toBe(false)
  expect(allows("**.example.com", "https://a.b.example.com/x.png")).toBe(true)
  expect(allows("**.example.com", "https://example.com/x.png")).toBe(false)
})

test("a URL pattern fixes the scheme, the port and the path", () => {
  const pattern = "http://cdn.example.com:8080/img/**"
  expect(allows(pattern, "http://cdn.example.com:8080/img/a/b.png")).toBe(true)
  expect(allows(pattern, "http://cdn.example.com:8080/other/a.png")).toBe(false)
  expect(allows(pattern, "http://cdn.example.com/img/a.png")).toBe(false)
  expect(allows(pattern, "https://cdn.example.com:8080/img/a.png")).toBe(false)
  expect(allows("https://cms.example.com/uploads/*", "https://cms.example.com/uploads/a.png")).toBe(true)
  expect(allows("https://cms.example.com/uploads/*", "https://cms.example.com/uploads/a/b.png")).toBe(false)
  expect(allows("https://cms.example.com:443/**", "https://cms.example.com/a.png")).toBe(true)
})
