import { describe, expect, test } from "bun:test"
import { isHamurError } from "../app/error.ts"
import { REFUSED_PATHNAMES } from "../shared/static-paths.fixture.ts"
import { createEvent, type CreateEventOptions } from "./event.ts"
import { accepts, assertMethod, isSafePath, joinSafe, redirectBack, requireContentType } from "./request-guards.ts"

const event = (headers: Record<string, string> = {}, options?: CreateEventOptions, method = "GET") =>
  createEvent(new Request("http://localhost/x", { method, headers }), options)

type Kind = "type" | "language" | "encoding"
const JSON_HTML = ["application/json", "text/html"]

const ACCEPTS: Array<[string, Kind, string | undefined, string[], string | undefined, string | undefined]> = [
  ["exact type", "type", "text/html", JSON_HTML, undefined, "text/html"],
  ["higher q wins", "type", "text/html, application/json;q=0.9", JSON_HTML, undefined, "text/html"],
  ["lower q listed first", "type", "application/json;q=0.5, text/html", JSON_HTML, undefined, "text/html"],
  ["*/* keeps supported order", "type", "*/*", ["a/b", "c/d"], undefined, "a/b"],
  ["type wildcard", "type", "text/*", ["application/json", "text/plain"], undefined, "text/plain"],
  ["q=0 only, fallback", "type", "text/html;q=0", ["text/html", "application/json"], "none", "none"],
  ["*/* at low q", "type", "*/*;q=0.1, text/html", JSON_HTML, undefined, "text/html"],
  [
    "wildcard beats a lower exact",
    "type",
    "text/*;q=0.5, text/html;q=0.3",
    ["text/plain", "text/html"],
    undefined,
    "text/plain",
  ],
  [
    "tie keeps supported order, parameters ignored",
    "type",
    "text/html;level=1;q=0.4, */*;q=0.4",
    JSON_HTML,
    undefined,
    "application/json",
  ],
  [
    "q=0 beats a wildcard",
    "type",
    "*/*, text/html;q=0",
    ["text/html", "application/json"],
    undefined,
    "application/json",
  ],
  ["case ignored", "type", "TEXT/HTML", ["text/html"], undefined, "text/html"],
  ["absent header accepts all", "type", undefined, ["a", "b"], undefined, "a"],
  ["nothing matches", "type", "image/png", ["text/html"], undefined, undefined],
  ["q above one loses", "type", "text/html;q=2, application/json;q=0.9", JSON_HTML, undefined, "application/json"],
  [
    "q without a leading zero counts",
    "type",
    "text/html, */*;q=.2",
    ["application/json"],
    undefined,
    "application/json",
  ],
  ["malformed q is 0", "type", "text/html;q=abc", ["text/html"], "z", "z"],
  ["language order of q", "language", "en-US,en;q=0.9,tr;q=0.8", ["tr", "en"], undefined, "en"],
  ["language prefix", "language", "tr", ["en", "tr-TR"], undefined, "tr-TR"],
  ["language *", "language", "fr, *;q=0.1", ["en", "de"], undefined, "en"],
  ["language q=0 excluded", "language", "de;q=0, *;q=0.5", ["de", "en"], undefined, "en"],
  ["language case", "language", "EN-us", ["en-US"], undefined, "en-US"],
  ["encoding q", "encoding", "gzip, br;q=0.9", ["br", "gzip"], undefined, "gzip"],
  ["identity refused", "encoding", "identity;q=0, *;q=0", ["identity"], undefined, undefined],
  ["identity allowed unless listed", "encoding", "gzip", ["gzip", "identity"], undefined, "gzip"],
  ["empty encoding is identity only", "encoding", "", ["gzip", "identity"], undefined, "identity"],
  ["empty encoding without identity", "encoding", "", ["gzip"], "none", "none"],
]

describe("accepts", () => {
  test.each(ACCEPTS)("%s", (_name, kind, header, supported, fallback, expected) => {
    const name = kind === "type" ? "accept" : kind === "language" ? "accept-language" : "accept-encoding"
    expect(accepts(event(header === undefined ? {} : { [name]: header }), kind, supported, fallback)).toBe(expected)
  })
})

function thrown(run: () => void) {
  try {
    run()
  } catch (error) {
    if (isHamurError(error)) return error
    throw error
  }
  return undefined
}

describe("assertMethod", () => {
  test("passes a listed method, `*` and HEAD beside GET", () => {
    expect(thrown(() => assertMethod(event({}, undefined, "POST"), "POST"))).toBeUndefined()
    expect(thrown(() => assertMethod(event({}, undefined, "PUT"), ["GET", "*"]))).toBeUndefined()
    expect(thrown(() => assertMethod(event({}, undefined, "HEAD"), ["GET"]))).toBeUndefined()
  })

  test("answers 405 with Allow, HEAD listed beside GET unless allowHead is false", () => {
    const first = event({}, undefined, "DELETE")
    expect(thrown(() => assertMethod(first, ["GET", "POST"]))?.status).toBe(405)
    expect(first.response.headers.get("allow")).toBe("GET, POST, HEAD")
    const second = event({}, undefined, "HEAD")
    expect(thrown(() => assertMethod(second, "GET", { allowHead: false }))?.status).toBe(405)
    expect(second.response.headers.get("allow")).toBe("GET")
  })
})

describe("requireContentType", () => {
  test("passes a listed media type, parameters and case ignored", () => {
    expect(
      thrown(() =>
        requireContentType(event({ "content-type": "Application/JSON; charset=utf-8" }), ["application/json"]),
      ),
    ).toBeUndefined()
  })

  test("answers 415 naming the accepted types, also without a Content-Type", () => {
    const error = thrown(() =>
      requireContentType(event({ "content-type": "text/xml" }), ["application/json", "text/plain"]),
    )
    expect(error?.status).toBe(415)
    expect(error?.message).toBe("Content-Type must be one of application/json, text/plain")
    expect(thrown(() => requireContentType(event(), ["application/json"]))?.status).toBe(415)
  })
})

describe("redirectBack", () => {
  const back = (
    referer: string | undefined,
    options?: Parameters<typeof redirectBack>[1],
    eventOptions?: CreateEventOptions,
  ) => {
    const response = redirectBack(event(referer === undefined ? {} : { referer }, eventOptions), options)
    return [response.status, response.headers.get("location")]
  }

  test("follows a same-origin Referer without its query, with 303", () => {
    expect(back("http://localhost/a/b?c=1")).toEqual([303, "/a/b"])
    expect(back("http://localhost/a/b?c=1", { allowQuery: true, status: 302 })).toEqual([302, "/a/b?c=1"])
  })

  test.each([
    [undefined],
    ["not a url"],
    ["http://evil.test/a"],
    ["http://localhost:81/a"],
    ["https://localhost/a"],
    ["http://localhost//evil.test/a"],
    ["http://localhost/\\evil.test"],
    ["http://localhost\\@evil.test/"],
  ])("sends %j to the fallback", (referer) => {
    expect(back(referer, { fallback: "/home" })).toEqual([303, "/home"])
    expect(back(referer)).toEqual([303, "/"])
  })

  test("compares with the public origin, not the request's host", () => {
    const origin = "https://example.com"
    expect(back("https://example.com/p", undefined, { origin })).toEqual([303, "/p"])
    expect(back("http://localhost/p", undefined, { origin })).toEqual([303, "/"])
  })
})

describe("isSafePath and joinSafe", () => {
  // "etc/passwd" is refused by static serving only for lacking the leading slash; as a relative path it is safe.
  test.each(REFUSED_PATHNAMES.filter(([pathname]) => pathname!.startsWith("/") || pathname === ""))(
    "isSafePath(%j) is false",
    (pathname) => {
      expect(isSafePath(pathname)).toBe(false)
      if (pathname.startsWith("/")) expect(isSafePath(pathname.slice(1))).toBe(false)
    },
  )

  test.each([["a"], ["a/b.txt"], ["café.txt"], ["a b/c"], [".env"], ["%252e%252e/x"]])(
    "isSafePath(%j) is true",
    (path) => {
      expect(isSafePath(path)).toBe(true)
    },
  )

  test("joinSafe joins below the base", () => {
    expect(joinSafe("/srv/files/", "u1", "a.txt")).toBe("/srv/files/u1/a.txt")
    expect(joinSafe("data")).toBe("data")
    expect(joinSafe("", "etc", "passwd")).toBe("etc/passwd")
    expect(joinSafe("/", "a")).toBe("/a")
  })

  test("joinSafe throws 400 for an unsafe part", () => {
    for (const part of ["..", "%2e%2e", "/etc/passwd", "a\0b", "a\\b", "a/../b"]) {
      const error = thrown(() => joinSafe("/srv", "ok", part))
      expect([error?.status, error?.message]).toEqual([400, "Unsafe path segment"])
    }
  })
})
