import { expect, test } from "bun:test"
import { isHamurError } from "../app/error.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import { createEvent } from "./event.ts"
import { originCheck, originCheckPasses } from "./origin.ts"

const FORM = "application/x-www-form-urlencoded"

interface Case {
  name: string
  method?: string
  /** Over `content-type: application/x-www-form-urlencoded`; `null` removes a header. */
  headers?: Record<string, string | null>
  rule?: RouteRule
  allow?: string[]
  trustProxy?: boolean
  origin?: string
  blocked: boolean
}

function outcome({
  method = "POST",
  headers = {},
  rule = {},
  allow = [],
  trustProxy = false,
  origin,
}: Omit<Case, "name" | "blocked">): "403" | "pass" {
  const sent = new Headers({ "content-type": FORM })
  for (const [name, value] of Object.entries(headers)) {
    if (value === null) sent.delete(name)
    else sent.set(name, value)
  }
  const event = createEvent(new Request("https://app.test/api/transfer", { method, headers: sent }), {
    trustProxy,
    origin,
  })
  try {
    originCheck(event, rule, { allow })
    return "pass"
  } catch (error) {
    if (isHamurError(error) && error.status === 403 && error.message === "Cross-origin request blocked") return "403"
    throw error
  }
}

const cases: Case[] = [
  {
    name: "Sec-Fetch-Site: cross-site",
    headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" },
    blocked: true,
  },
  {
    name: "Sec-Fetch-Site: same-site (a sibling subdomain)",
    headers: { "sec-fetch-site": "same-site", origin: "https://evil.app.test" },
    blocked: true,
  },
  {
    name: "Sec-Fetch-Site: same-origin",
    headers: { "sec-fetch-site": "same-origin", origin: "https://app.test" },
    blocked: false,
  },
  { name: "Sec-Fetch-Site: none (typed in the address bar)", headers: { "sec-fetch-site": "none" }, blocked: false },
  {
    name: "Sec-Fetch-Site: cross-site wins over a same-host Origin",
    headers: { "sec-fetch-site": "cross-site", origin: "https://app.test" },
    blocked: true,
  },
  {
    name: "no Sec-Fetch-Site, Origin: https://evil.example",
    headers: { origin: "https://evil.example" },
    blocked: true,
  },
  {
    name: "no Sec-Fetch-Site, Origin: http://app.test (scheme ignored)",
    headers: { origin: "http://app.test" },
    blocked: false,
  },
  { name: "no Sec-Fetch-Site, Origin of another port", headers: { origin: "https://app.test:8443" }, blocked: true },
  { name: "neither header (curl, a server)", blocked: false },
  { name: "Origin: null", headers: { origin: "null" }, blocked: true },
  {
    name: "application/json",
    headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
    blocked: false,
  },
  {
    name: "application/json; charset=utf-8",
    headers: { "content-type": "Application/JSON; charset=utf-8", origin: "https://evil.example" },
    blocked: false,
  },
  { name: "no Content-Type", headers: { "content-type": null, "sec-fetch-site": "cross-site" }, blocked: true },
  { name: "text/plain", headers: { "content-type": "text/plain", "sec-fetch-site": "cross-site" }, blocked: true },
  {
    name: "multipart/form-data; boundary=x",
    headers: { "content-type": "multipart/form-data; boundary=x", "sec-fetch-site": "cross-site" },
    blocked: true,
  },
  {
    name: " TEXT/Plain ;charset=utf-8",
    headers: { "content-type": " TEXT/Plain ;charset=utf-8", origin: "https://evil.example" },
    blocked: true,
  },
  ...["PUT", "PATCH", "DELETE"].flatMap((method): Case[] => [
    { name: `${method} cross-site`, method, headers: { "sec-fetch-site": "cross-site" }, blocked: true },
    { name: `${method} same-origin`, method, headers: { "sec-fetch-site": "same-origin" }, blocked: false },
  ]),
  ...["GET", "HEAD", "OPTIONS"].map((method): Case => ({
    name: `${method} cross-site`,
    method,
    headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" },
    blocked: false,
  })),
  {
    name: "a matched rule with cors",
    rule: { cors: true },
    headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" },
    blocked: false,
  },
  {
    name: "allow lists the origin",
    allow: ["https://idp.example"],
    headers: { "sec-fetch-site": "cross-site", origin: "https://idp.example" },
    blocked: false,
  },
  {
    name: "allow lists another origin",
    allow: ["https://idp.example"],
    headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" },
    blocked: true,
  },
  {
    name: "allow compares the whole origin",
    allow: ["https://idp.example"],
    headers: { origin: "http://idp.example" },
    blocked: true,
  },
  {
    name: "the route rule's originCheck.allow lists the origin",
    rule: { originCheck: { allow: ["https://idp.example"] } },
    headers: { "sec-fetch-site": "cross-site", origin: "https://idp.example" },
    blocked: false,
  },
  {
    name: "the route rule's originCheck.allow lists another origin",
    rule: { originCheck: { allow: ["https://idp.example"] } },
    headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" },
    blocked: true,
  },
  {
    name: "the route rule's originCheck.allow compares the whole origin",
    rule: { originCheck: { allow: ["https://idp.example"] } },
    headers: { origin: "http://idp.example" },
    blocked: true,
  },
  {
    name: "trustProxy compares with x-forwarded-host",
    trustProxy: true,
    headers: { origin: "https://shop.example", "x-forwarded-host": "shop.example" },
    blocked: false,
  },
  {
    name: "trustProxy: the request's own host is not the forwarded one",
    trustProxy: true,
    headers: { origin: "https://app.test", "x-forwarded-host": "shop.example" },
    blocked: true,
  },
  {
    name: "trustProxy takes an x-forwarded-host with an underscore",
    trustProxy: true,
    headers: { origin: "https://my_shop:3000", "x-forwarded-host": "my_shop:3000" },
    blocked: false,
  },
  {
    name: "without trustProxy x-forwarded-host is ignored",
    headers: { origin: "https://shop.example", "x-forwarded-host": "shop.example" },
    blocked: true,
  },
  {
    name: "a public origin passes its own Origin",
    origin: "https://example.com",
    headers: { origin: "https://example.com" },
    blocked: false,
  },
  {
    name: "a public origin refuses the same host on another scheme",
    origin: "https://example.com",
    headers: { origin: "http://example.com" },
    blocked: true,
  },
  {
    name: "a public origin refuses the same host on another port",
    origin: "https://example.com",
    headers: { origin: "https://example.com:8443" },
    blocked: true,
  },
  {
    name: "a public origin refuses the request's own host",
    origin: "https://example.com",
    headers: { origin: "https://app.test" },
    blocked: true,
  },
  {
    name: "a public origin wins over a trusted x-forwarded-host",
    origin: "https://example.com",
    trustProxy: true,
    headers: { origin: "https://shop.example", "x-forwarded-host": "shop.example" },
    blocked: true,
  },
]

for (const { name, blocked, ...input } of cases) {
  test(`origin check: ${name} ${blocked ? "403" : "passes"}`, () => {
    expect(outcome(input)).toBe(blocked ? "403" : "pass")
  })
}

test("originCheckPasses: a cross-site form post from the provider passes when the check is off, the rule has cors, or an allow list names it", () => {
  const passes = (originAllow: string[] | undefined, rule: RouteRule) =>
    originCheckPasses(
      createEvent(new Request("https://app.test/auth/sso"), { originAllow }),
      rule,
      "https://idp.example",
    )
  expect(passes([], {})).toBe(false)
  expect(passes(["https://other.example"], { originCheck: { allow: ["https://other.example"] } })).toBe(false)
  expect(passes(undefined, {})).toBe(true)
  expect(passes([], { cors: true })).toBe(true)
  expect(passes(["https://idp.example"], {})).toBe(true)
  expect(passes([], { originCheck: { allow: ["https://idp.example"] } })).toBe(true)
})

test("the cross-site POST guard classifies the entire media type before the first semicolon", () => {
  const post = (type: string | null) => outcome({ headers: { "content-type": type, "sec-fetch-site": "cross-site" } })
  expect(post(null)).toBe("403")
  expect(post("")).toBe("pass")
  for (const type of [FORM, "multipart/form-data", "text/plain", "application/json"]) {
    const expected = type === "application/json" ? "pass" : "403"
    for (const value of [type, type.toUpperCase(), "  " + type + "  ", type + " ; charset=utf-8"]) {
      expect(post(value)).toBe(expected)
    }
  }
  for (const form of [FORM, "multipart/form-data", "text/plain"]) {
    expect(post("application/json, " + form)).toBe("pass")
    expect(post(form + ", application/json")).toBe("pass")
    expect(post(form + "; charset=utf-8, application/json")).toBe("403")
  }
})
