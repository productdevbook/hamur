import { diagnostic } from "../shared/diagnostic-link.ts"
import { describe, expect, test } from "bun:test"
import { createEvent } from "./event.ts"
import { handleCacheHeaders } from "./validators.ts"

const event = (headers: Record<string, string> = {}, method = "GET") =>
  createEvent(new Request("http://localhost/x", { method, headers }))

describe("handleCacheHeaders", () => {
  test("sets etag, last-modified and cache-control, max-age after the controls", () => {
    const e = event()
    expect(
      handleCacheHeaders(e, {
        etag: '"v1"',
        modifiedTime: new Date("2026-01-01T00:00:00Z"),
        maxAge: 30,
        cacheControls: ["private", "must-revalidate"],
      }),
    ).toBe(false)
    expect(e.response.headers.get("etag")).toBe('"v1"')
    expect(e.response.headers.get("last-modified")).toBe("Thu, 01 Jan 2026 00:00:00 GMT")
    expect(e.response.headers.get("cache-control")).toBe("private, must-revalidate, max-age=30")
    expect(e.response.status).toBe(200)
  })

  test("a matching if-none-match returns true with status 304; weak, list and * match", () => {
    for (const header of ['"v1"', 'W/"v1"', '"a", "v1"', "*"]) {
      const e = event({ "if-none-match": header })
      expect(handleCacheHeaders(e, { etag: '"v1"' })).toBe(true)
      expect(e.response.status).toBe(304)
    }
    const other = event({ "if-none-match": '"v2"' })
    expect(handleCacheHeaders(other, { etag: '"v1"' })).toBe(false)
    expect(other.response.status).toBe(200)
  })

  test("an if-modified-since at or after modifiedTime matches; an earlier one does not", () => {
    const modifiedTime = "2026-01-01T00:00:10Z"
    expect(handleCacheHeaders(event({ "if-modified-since": "Thu, 01 Jan 2026 00:00:11 GMT" }), { modifiedTime })).toBe(
      true,
    )
    expect(handleCacheHeaders(event({ "if-modified-since": "Thu, 01 Jan 2026 00:00:10 GMT" }), { modifiedTime })).toBe(
      true,
    )
    expect(handleCacheHeaders(event({ "if-modified-since": "Thu, 01 Jan 2026 00:00:09 GMT" }), { modifiedTime })).toBe(
      false,
    )
  })

  test("if-none-match decides alone when present", () => {
    expect(
      handleCacheHeaders(event({ "if-none-match": '"v2"', "if-modified-since": "Fri, 01 Jan 2027 00:00:00 GMT" }), {
        etag: '"v1"',
        modifiedTime: 0,
      }),
    ).toBe(false)
  })

  test("another method returns false after setting the headers", () => {
    const e = event({ "if-none-match": '"v1"' }, "POST")
    expect(handleCacheHeaders(e, { etag: '"v1"' })).toBe(false)
    expect(e.response.headers.get("etag")).toBe('"v1"')
    expect(e.response.status).toBe(200)
  })

  test("HEAD matches too", () => {
    expect(handleCacheHeaders(event({ "if-none-match": '"v1"' }, "HEAD"), { etag: '"v1"' })).toBe(true)
  })

  test("an unquoted etag throws with the exact message", () => {
    expect(() => handleCacheHeaders(event(), { etag: "v1" })).toThrow(
      diagnostic("HAMUR_E2450", 'handleCacheHeaders etag must be quoted, such as "v1" or W/"v1" (got v1)'),
    )
    expect(() => handleCacheHeaders(event(), { etag: "W/v1" })).toThrow("(got W/v1)")
  })

  test("a modifiedTime that is no date throws with the exact message", () => {
    expect(() => handleCacheHeaders(event(), { modifiedTime: "soon" })).toThrow(
      diagnostic(
        "HAMUR_E2451",
        "handleCacheHeaders modifiedTime must be a Date, a timestamp or a date string (got soon)",
      ),
    )
  })
})
