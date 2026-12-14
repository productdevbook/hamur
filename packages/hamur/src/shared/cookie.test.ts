import { expect, test } from "bun:test"
import { parseCookies, serializeCookie } from "./cookie.ts"

test("a value with a lone surrogate is written as U+FFFD instead of throwing", () => {
  const line = serializeCookie("c", "a\ud800b\udc00")
  expect(line).toBe("c=a%EF%BF%BDb%EF%BF%BD; Path=/")
  expect(parseCookies(line.split(";")[0]!).c).toBe("a�b�")
})

test("a cookie that breaks a prefix rule, or has an invalid name or option, throws a coded error", () => {
  expect(() => serializeCookie("__Host-a", "v", { secure: true, domain: "example.com" })).toThrow(
    /^HAMUR_E2604 cookie "__Host-a" needs secure, path "\/" and no domain/,
  )
  expect(() => serializeCookie("__Secure-a", "v")).toThrow(/^HAMUR_E2604 cookie "__Secure-a" needs secure;/)
  expect(() => serializeCookie("bad name", "v")).toThrow(/^HAMUR_E2605 Invalid cookie name "bad name"/)
  expect(() => serializeCookie("a", "v", { maxAge: Number.NaN })).toThrow(/^HAMUR_E2606 Invalid cookie maxAge NaN/)
  expect(() => serializeCookie("a", "v", { domain: "a b" })).toThrow(/^HAMUR_E2606 Invalid cookie domain "a b"/)
  expect(() => serializeCookie("a", "v", { path: "/a;b" })).toThrow(/^HAMUR_E2606 Invalid cookie path "\/a;b"/)
  expect(() => serializeCookie("a", "v", { sameSite: "bogus" as "lax" })).toThrow(
    /^HAMUR_E2606 Invalid cookie sameSite "bogus"/,
  )
  expect(() => serializeCookie("a", "v", { expires: new Date(Number.NaN) })).toThrow(
    /^HAMUR_E2607 Invalid cookie expires date;/,
  )
})
