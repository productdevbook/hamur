import { expect, test } from "bun:test"
import { parseCookies, serializeCookie } from "./cookie.ts"

test("a value with a lone surrogate is written as U+FFFD instead of throwing", () => {
  const line = serializeCookie("c", "a\ud800b\udc00")
  expect(line).toBe("c=a%EF%BF%BDb%EF%BF%BD; Path=/")
  expect(parseCookies(line.split(";")[0]!).c).toBe("a�b�")
})
